import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { AccountManager } from '../account-manager.js';
import type { SearchQuery, Email } from '../models/types.js';
import { DEFAULT_RESULT_LIMIT } from './limits.js';

function jsonResult(data: unknown) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }] };
}

// email_save_attachment writes to disk on the host running this MCP server.
// The output path comes from the tool caller (an LLM), which may be acting on
// untrusted content (a prompt-injected email body, a manipulated instruction).
// Restricting writes to one base directory and rejecting any path that
// resolves outside it turns "arbitrary file write anywhere on the host" into
// "write anywhere under this one directory" — the downloads dir is still
// yours to manage, but a malicious outputPath can't reach ~/.ssh or /etc.
function getDownloadsBaseDir(): string {
  const raw = (process.env.EMAIL_MCP_DOWNLOADS_DIR || '').trim();
  if (!raw) return path.join(os.homedir(), '.email-mcp', 'downloads');
  // MCP clients start the server without a shell, so a leading ~ in the
  // configured value is expanded here (as EMAIL_MCP_ATTACHMENTS_DIR is),
  // instead of becoming a folder named "~" in the client's working directory.
  const expanded = raw === '~' || raw.startsWith('~/') ? path.join(os.homedir(), raw.slice(1)) : raw;
  return path.resolve(expanded);
}

function resolveDownloadPath(outputPath: string): string {
  const baseDir = getDownloadsBaseDir();
  const resolved = path.resolve(baseDir, outputPath);
  const relative = path.relative(baseDir, resolved);
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error(
      `outputPath must resolve inside ${baseDir} (set EMAIL_MCP_DOWNLOADS_DIR to change the base directory)`,
    );
  }
  return resolved;
}

function stripBodies(emails: Email[]): Email[] {
  return emails.map((email) => ({
    ...email,
    body: { text: undefined, html: undefined },
  }));
}

export function registerReadingTools(server: McpServer, accountManager: AccountManager): void {
  // --- email_list_folders ---
  server.tool(
    'email_list_folders',
    'List all email folders for an account',
    {
      accountId: z.string(),
    },
    async (args) => {
      try {
        const provider = await accountManager.getProvider(args.accountId);
        const folders = await provider.listFolders();
        return jsonResult(folders);
      } catch (error: any) {
        return jsonResult({ error: error.message });
      }
    },
  );

  // --- email_search ---
  server.tool(
    'email_search',
    'Search emails with filters. By default returns compact results without full body content to save context. Set returnBody=true to include full email bodies.',
    {
      accountId: z.string(),
      folder: z.string().optional(),
      from: z.string().optional(),
      to: z.string().optional(),
      subject: z.string().optional(),
      body: z.string().optional(),
      since: z.string().optional().describe('Only mail from this date on, as an ISO date such as 2026-12-01'),
      before: z.string().optional().describe('Only mail before this date, as an ISO date such as 2026-12-31'),
      unreadOnly: z.boolean().optional(),
      starredOnly: z.boolean().optional(),
      hasAttachment: z.boolean().optional(),
      limit: z.number().optional().describe(`Maximum number of results (default ${DEFAULT_RESULT_LIMIT})`),
      offset: z.number().optional().describe('Number of results to skip, for paging (default 0)'),
      returnBody: z.boolean().optional().describe('Include full email body in results (default: false). Set to true only when you need the full content.'),
    },
    async (args) => {
      try {
        const provider = await accountManager.getProvider(args.accountId);

        const query: SearchQuery = {};
        if (args.folder !== undefined) query.folder = args.folder;
        if (args.from !== undefined) query.from = args.from;
        if (args.to !== undefined) query.to = args.to;
        if (args.subject !== undefined) query.subject = args.subject;
        if (args.body !== undefined) query.body = args.body;
        if (args.since !== undefined) query.since = args.since;
        if (args.before !== undefined) query.before = args.before;
        if (args.unreadOnly !== undefined) query.unreadOnly = args.unreadOnly;
        if (args.starredOnly !== undefined) query.starredOnly = args.starredOnly;
        if (args.hasAttachment !== undefined) query.hasAttachment = args.hasAttachment;
        query.limit = args.limit ?? DEFAULT_RESULT_LIMIT;
        if (args.offset !== undefined) query.offset = args.offset;
        if (args.returnBody !== undefined) query.returnBody = args.returnBody;

        let emails = await provider.search(query);

        // Strip bodies by default to reduce payload size
        if (!args.returnBody) {
          emails = stripBodies(emails);
        }

        return jsonResult(emails);
      } catch (error: any) {
        return jsonResult({ error: error.message });
      }
    },
  );

  // --- email_get ---
  server.tool(
    'email_get',
    'Get a single email by ID',
    {
      accountId: z.string(),
      emailId: z.string(),
      sourceFolder: z.string().optional().describe('Source folder (required for IMAP/iCloud when email is not in INBOX)'),
    },
    async (args) => {
      try {
        const provider = await accountManager.getProvider(args.accountId);
        const email = await provider.getEmail(args.emailId, args.sourceFolder);
        return jsonResult(email);
      } catch (error: any) {
        return jsonResult({ error: error.message });
      }
    },
  );

  // --- email_get_thread ---
  server.tool(
    'email_get_thread',
    'Get an email thread by thread ID',
    {
      accountId: z.string(),
      threadId: z.string(),
      sourceFolder: z.string().optional().describe('Folder to look for the thread in on IMAP/iCloud, where a thread is searched in one folder (default INBOX). Gmail and Outlook ignore it'),
    },
    async (args) => {
      try {
        const provider = await accountManager.getProvider(args.accountId);
        const thread = await provider.getThread(args.threadId, args.sourceFolder);
        return jsonResult(thread);
      } catch (error: any) {
        return jsonResult({ error: error.message });
      }
    },
  );

  // --- email_get_attachment ---
  server.tool(
    'email_get_attachment',
    'Get an email attachment by ID, returns base64 encoded data',
    {
      accountId: z.string(),
      emailId: z.string(),
      attachmentId: z.string(),
      sourceFolder: z.string().optional().describe('Source folder (required for IMAP/iCloud when email is not in INBOX)'),
    },
    async (args) => {
      try {
        const provider = await accountManager.getProvider(args.accountId);
        const { data, meta } = await provider.getAttachment(args.emailId, args.attachmentId, args.sourceFolder);
        return jsonResult({
          data: Buffer.from(data).toString('base64'),
          meta,
        });
      } catch (error: any) {
        return jsonResult({ error: error.message });
      }
    },
  );

  // --- email_save_attachment ---
  server.tool(
    'email_save_attachment',
    `Download an email attachment and save it directly to disk, returning metadata only (no base64 in the response), which avoids paying the token cost of round-tripping large attachments through the calling model. outputPath is relative to a fixed downloads directory (${getDownloadsBaseDir()}, override with EMAIL_MCP_DOWNLOADS_DIR) and cannot escape it.`,
    {
      accountId: z.string(),
      emailId: z.string(),
      attachmentId: z.string(),
      outputPath: z.string().describe('Relative file path (within the downloads directory) to save the attachment as'),
      sourceFolder: z.string().optional().describe('Source folder (required for IMAP/iCloud when email is not in INBOX)'),
    },
    async (args) => {
      try {
        const absPath = resolveDownloadPath(args.outputPath);
        const provider = await accountManager.getProvider(args.accountId);
        const { data, meta } = await provider.getAttachment(args.emailId, args.attachmentId, args.sourceFolder);

        // Attachments are private mail content: directories email-mcp creates
        // are owner-only (0700), and the file is owner-only (0600) like the
        // credential files. chmod after writing because the mode option only
        // applies when a file is created, not when an existing one is replaced.
        // An existing directory (e.g. a user-chosen EMAIL_MCP_DOWNLOADS_DIR)
        // keeps the permissions its owner gave it.
        fs.mkdirSync(path.dirname(absPath), { recursive: true, mode: 0o700 });
        fs.writeFileSync(absPath, Buffer.from(data), { mode: 0o600 });
        fs.chmodSync(absPath, 0o600);

        return jsonResult({
          path: absPath,
          bytes: data.length,
          filename: meta.filename,
          mimeType: meta.contentType,
        });
      } catch (error: any) {
        return jsonResult({ error: error.message });
      }
    },
  );
}
