/**
 * Renders the public tool reference (docs/public/tools/*.md) from what an MCP
 * client actually receives: tools/list over an in-memory transport, plus the
 * hand-written facts in tool-metadata.ts. Provider support is derived from the
 * adapter classes: a tool that needs optional provider methods is supported
 * where the adapter implements them.
 *
 * Regenerate with `npm run docs:tools`; tests/docs-reference.test.ts fails when
 * the committed pages differ from this output.
 */
import os from 'node:os';
import path from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createServer } from '../../src/server.js';
import type { AccountManager } from '../../src/account-manager.js';
import { GmailAdapter } from '../../src/providers/gmail/adapter.js';
import { OutlookAdapter } from '../../src/providers/outlook/adapter.js';
import { ICloudAdapter } from '../../src/providers/icloud/adapter.js';
import { ImapAdapter } from '../../src/providers/imap/adapter.js';
import { GROUPS, PARAM_FALLBACKS, PROVIDERS, PROVIDER_NAMES, TOOL_META, type Provider } from './tool-metadata.js';

export const TOOLS_DIR = path.join('docs', 'public', 'tools');

const ADAPTERS: Record<Provider, { prototype: object }> = {
  gmail: GmailAdapter,
  outlook: OutlookAdapter,
  icloud: ICloudAdapter,
  imap: ImapAdapter,
};

interface ListedTool {
  name: string;
  description?: string;
  inputSchema: JsonSchema;
}

interface JsonSchema {
  type?: string;
  description?: string;
  properties?: Record<string, JsonSchema>;
  required?: string[];
  items?: JsonSchema;
  enum?: string[];
  format?: string;
  minItems?: number;
  maxItems?: number;
  minLength?: number;
}

/** The tools as a client lists them, with machine-specific paths replaced. */
export async function listTools(): Promise<ListedTool[]> {
  const savedDownloads = process.env.EMAIL_MCP_DOWNLOADS_DIR;
  delete process.env.EMAIL_MCP_DOWNLOADS_DIR;
  try {
    const manager = { listAccounts: async () => [], getProvider: async () => { throw new Error('no accounts in the docs fixture'); } };
    const { server } = await createServer(manager as unknown as AccountManager);
    const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
    await server.connect(serverSide);
    const client = new Client({ name: 'docs', version: '1' });
    await client.connect(clientSide);
    const { tools } = await client.listTools();
    await client.close();
    const home = path.join(os.homedir(), '.email-mcp');
    const portable = (text?: string) => text?.split(home).join('~/.email-mcp');
    return tools.map((t) => ({
      name: t.name,
      description: portable(t.description),
      inputSchema: JSON.parse(portable(JSON.stringify(t.inputSchema))!) as JsonSchema,
    }));
  } finally {
    if (savedDownloads !== undefined) process.env.EMAIL_MCP_DOWNLOADS_DIR = savedDownloads;
  }
}

/** Which providers support a tool, from the adapter classes and tool-metadata. */
export function supportedProviders(name: string): Provider[] {
  const meta = TOOL_META[name];
  if (meta.only) return meta.only;
  return PROVIDERS.filter((p) =>
    (meta.requires ?? []).every((m) => typeof (ADAPTERS[p].prototype as Record<string, unknown>)[m] === 'function'),
  );
}

function cell(text: string): string {
  return text.replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ');
}

function typeOf(schema: JsonSchema): string {
  if (schema.enum) return `one of ${schema.enum.map((v) => `\`${v}\``).join(', ')}`;
  if (schema.type === 'array') {
    const item = schema.items ? typeOf(schema.items) : 'value';
    const bounds = [schema.minItems ? `at least ${schema.minItems}` : '', schema.maxItems ? `at most ${schema.maxItems.toLocaleString('en-US')}` : '']
      .filter(Boolean)
      .join(', ');
    return `array of ${item}${bounds ? ` (${bounds})` : ''}`;
  }
  if (schema.type === 'object') {
    const props = Object.keys(schema.properties ?? {});
    const required = new Set(schema.required ?? []);
    return `object \`{ ${props.map((p) => (required.has(p) ? p : `${p}?`)).join(', ')} }\``;
  }
  if (schema.format === 'email') return 'string (email address)';
  return schema.type ?? 'any';
}

function paramRows(schema: JsonSchema, prefix = ''): string[] {
  const rows: string[] = [];
  const required = new Set(schema.required ?? []);
  for (const [name, prop] of Object.entries(schema.properties ?? {})) {
    const full = `${prefix}${name}`;
    const description = prop.description ?? (prefix ? '' : PARAM_FALLBACKS[name] ?? '');
    rows.push(`| \`${full}\` | ${cell(typeOf(prop))} | ${required.has(name) ? 'Yes' : 'No'} | ${cell(description)} |`);
    const nested = prop.type === 'array' ? prop.items : prop.type === 'object' ? prop : undefined;
    if (nested?.type === 'object' && Object.values(nested.properties ?? {}).some((p) => p.description)) {
      rows.push(...paramRows(nested, `${full}${prop.type === 'array' ? '[]' : ''}.`));
    }
  }
  return rows;
}

function supportLine(name: string): string {
  const supported = supportedProviders(name);
  if (supported.length === PROVIDERS.length) return 'Gmail, Outlook, iCloud and IMAP.';
  const names = supported.map((p) => PROVIDER_NAMES[p]);
  const others = PROVIDERS.filter((p) => !supported.includes(p)).map((p) => PROVIDER_NAMES[p]);
  return `${names.join(' and ')} only. On ${others.join(' and ')} the tool answers that it is not supported, and changes nothing.`;
}

function renderTool(tool: ListedTool): string {
  const meta = TOOL_META[tool.name];
  const lines = [`## ${tool.name}`, '', tool.description ?? '', ''];
  lines.push(`**Changes:** ${meta.changes}.`, '');
  lines.push(`**Providers:** ${supportLine(tool.name)}`, '');
  const rows = paramRows(tool.inputSchema);
  if (rows.length) {
    lines.push('| Parameter | Type | Required | Description |', '|---|---|---|---|', ...rows, '');
  } else {
    lines.push('No parameters.', '');
  }
  lines.push(`**Returns:** ${meta.returns}`, '');
  const notes = Object.entries(meta.notes ?? {});
  if (notes.length) {
    for (const [who, note] of notes) {
      const label = who === 'all' ? 'Every provider' : PROVIDER_NAMES[who as Provider];
      lines.push(`- **${label}:** ${note}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

function frontmatter(title: string, description: string, order: number): string {
  return ['---', `title: ${JSON.stringify(title)}`, `description: ${JSON.stringify(description)}`, `order: ${order}`, 'type: documentation', '---', ''].join('\n');
}

const GENERATED_NOTE =
  'This page is generated from the tool schemas the server sends to MCP clients (`npm run docs:tools`), so the parameters are exactly the ones the server declares.';

function renderIndex(tools: ListedTool[]): string {
  const ordered = GROUPS.flatMap((g) => tools.filter((t) => TOOL_META[t.name].group === g.slug));
  const yes = (t: ListedTool, p: Provider) => (supportedProviders(t.name).includes(p) ? 'Yes' : 'No');
  const lines = [
    frontmatter('Tool reference', `All ${tools.length} tools email-mcp gives an assistant, what each can change, and which providers support it`, 0),
    '# Tool reference',
    '',
    `email-mcp gives an MCP client ${tools.length} tools. ${GENERATED_NOTE}`,
    '',
    ...GROUPS.map((g) => {
      const names = tools.filter((t) => TOOL_META[t.name].group === g.slug).map((t) => `\`${t.name}\``);
      return `- [${g.title}](./${g.slug}): ${g.description}. ${names.join(', ')}.`;
    }),
    '',
    '## How the tools behave',
    '',
    '- **Every tool that works on a mailbox takes an `accountId`** (`sourceAccountId` and `targetAccountId` for `email_transfer`); only `email_list_accounts` and `email_add_account` do not. Get the ids from `email_list_accounts`.',
    '- **Results are JSON in one text block.** A failure is a result too, never a protocol error: `{ "error": "..." }` from the account, reading and sending tools, `{ "success": false, "error": "..." }` from the others. A tool a provider cannot do answers with `success: false` and, for most, `supportedProviders`.',
    '- **Message ids depend on the provider.** Gmail and Outlook ids are unique in the whole mailbox. iCloud and IMAP ids are only unique inside one folder, so every tool that takes an `emailId` also takes `sourceFolder`: pass the folder the message is in whenever it is not INBOX.',
    '- **Lists are bounded** before any provider call: at most 500 recipients per field, 1,000 ids per batch call, 100 labels, 100 attachments with 25 MB in total.',
    '- **Search and draft lists return 20 results** unless `limit` says otherwise, newest first.',
    '',
    '## Provider support',
    '',
    '| Tool | Gmail | Outlook | iCloud | IMAP |',
    '|---|---|---|---|---|',
    ...ordered.map((t) => `| [\`${t.name}\`](./${TOOL_META[t.name].group}#${t.name}) | ${PROVIDERS.map((p) => yes(t, p)).join(' | ')} |`),
    '',
    'Where a tool works on every provider it can still behave differently on one; each tool\'s section lists those differences.',
    '',
    '## What each tool can change',
    '',
    `${ordered.filter((t) => TOOL_META[t.name].readOnly).length} tools only read. The others change a mailbox, send mail or change email-mcp's own account list, and each of them can be switched off in the MCP client: see [Limit what the assistant can do](../guides/permissions).`,
    '',
    '| Tool | Reads only | What it can change |',
    '|---|---|---|',
    ...ordered.map((t) => `| \`${t.name}\` | ${TOOL_META[t.name].readOnly ? 'Yes' : 'No'} | ${cell(TOOL_META[t.name].changes)} |`),
    '',
    '## The message object',
    '',
    '`email_search`, `email_get`, `email_get_thread` and `email_draft_list` return messages in one shape:',
    '',
    '| Field | Type | Description |',
    '|---|---|---|',
    '| `id` | string | Message id (see above for iCloud and IMAP) |',
    '| `accountId` | string | The account it was read from |',
    '| `threadId` | string, optional | Thread or conversation id |',
    '| `folder` | string | Folder it was found in |',
    '| `from` | object `{ email, name? }` | Sender |',
    '| `to`, `cc`, `bcc` | array of `{ email, name? }` | Recipients (`cc` and `bcc` optional) |',
    '| `subject` | string | Subject |',
    '| `date` | string | Date as ISO 8601 |',
    '| `body` | object `{ text?, html? }` | Body; empty in search results unless `returnBody` is `true` |',
    '| `snippet` | string, optional | Short preview |',
    '| `attachments` | array of `{ id, filename, contentType, size }` | Attachments, without their content |',
    '| `labels` | array of strings, optional | Gmail labels |',
    '| `categories` | array of strings, optional | Outlook categories |',
    '| `flags` | object `{ read, starred, flagged, draft }` | Marks on the message |',
    '| `headers` | object, optional | Raw headers, by lowercase name |',
    '',
  ];
  return lines.join('\n');
}

function renderGroup(tools: ListedTool[], slug: string, order: number): string {
  const group = GROUPS.find((g) => g.slug === slug)!;
  const inGroup = tools.filter((t) => TOOL_META[t.name].group === slug);
  return [
    frontmatter(group.title, `${group.description}: ${inGroup.map((t) => t.name).join(', ')}`, order),
    `# ${group.title}`,
    '',
    `${group.description}. ${GENERATED_NOTE} The [tool reference overview](./index) explains ids, errors and provider support.`,
    '',
    ...inGroup.map(renderTool),
  ].join('\n');
}

/** Every generated page, keyed by path relative to the repository root. */
export async function renderToolReference(): Promise<Map<string, string>> {
  const tools = await listTools();
  const pages = new Map<string, string>();
  pages.set(path.join(TOOLS_DIR, 'index.md'), renderIndex(tools));
  GROUPS.forEach((g, i) => pages.set(path.join(TOOLS_DIR, `${g.slug}.md`), renderGroup(tools, g.slug, i + 1)));
  return pages;
}
