/**
 * Keeps the public tool reference (docs/public/tools) equal to what the server
 * sends to MCP clients, and its hand-written facts (scripts/docs/tool-metadata.ts)
 * consistent with the code. Regenerate the pages with `npm run docs:tools`.
 */
import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { createServer } from '../src/server.js';
import type { AccountManager } from '../src/account-manager.js';
import { TOOL_META } from '../scripts/docs/tool-metadata.js';
import { listTools, renderToolReference, TOOLS_DIR } from '../scripts/docs/tool-reference.js';

const ROOT = path.join(__dirname, '..');
const README = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');

function readmeDenyList(): string[] {
  const section = README.split('### Start read-only')[1];
  const json = section.match(/```json\n([\s\S]*?)```/)![1];
  return (JSON.parse(json) as { permissions: { deny: string[] } }).permissions.deny.map((d) => d.replace('mcp__email__', ''));
}

/** A provider with every required method and none of the optional ones. */
function coreProvider(extra: string[] = []): Record<string, unknown> {
  const p: Record<string, unknown> = { providerType: 'imap' };
  for (const m of ['connect', 'disconnect', 'testConnection', 'listFolders', 'createFolder', 'search', 'getEmail', 'getThread',
    'getAttachment', 'sendEmail', 'createDraft', 'updateDraft', 'listDrafts', 'moveEmail', 'deleteEmail', 'markEmail', ...extra]) {
    p[m] = vi.fn().mockResolvedValue({ id: 'x', data: Buffer.from('x'), meta: {}, succeeded: [], failed: [] });
  }
  return p;
}

const SAMPLE_ARGS = {
  accountId: 'a', sourceAccountId: 'a', targetAccountId: 'b', emailId: 'e', emailIds: ['e'], ruleId: 'r',
  matchType: 'senderDomain', value: 'example.com', action: 'delete', forwardTo: 'jane@example.com', addLabels: ['L'],
};

async function callWith(provider: Record<string, unknown>, tool: string): Promise<string> {
  const manager = { getProvider: async () => provider, listAccounts: async () => [] } as unknown as AccountManager;
  const { server } = await createServer(manager);
  const handler = (server as any)._registeredTools[tool].handler;
  const result = await handler(SAMPLE_ARGS, {});
  return result.content[0].text as string;
}

describe('tool reference', () => {
  it('has metadata for exactly the registered tools', async () => {
    const names = (await listTools()).map((t) => t.name).sort();
    expect(Object.keys(TOOL_META).sort()).toEqual(names);
  });

  it('marks as read-only exactly the tools the README leaves in read-only mode', async () => {
    const deny = new Set(readmeDenyList());
    const names = (await listTools()).map((t) => t.name);
    const readOnly = names.filter((n) => TOOL_META[n].readOnly).sort();
    expect(readOnly).toEqual(names.filter((n) => !deny.has(n)).sort());
  });

  it("declares provider requirements that match each tool's own support check", async () => {
    process.env.EMAIL_MCP_FORWARD_ALLOWLIST = 'jane@example.com';
    try {
      for (const [name, meta] of Object.entries(TOOL_META)) {
        if (!meta.requires) continue;
        const without = await callWith(coreProvider(), name);
        expect(without, `${name} without ${meta.requires.join(', ')}`).toMatch(/not supported|only supported|does not support/);
        const withThem = await callWith(coreProvider(meta.requires), name);
        expect(withThem, `${name} with ${meta.requires.join(', ')}`).not.toMatch(/not supported|only supported|does not support/);
      }
    } finally {
      delete process.env.EMAIL_MCP_FORWARD_ALLOWLIST;
    }
  });

  it('declares no requirement for a tool that has a support check', async () => {
    for (const [name, meta] of Object.entries(TOOL_META)) {
      if (meta.requires || meta.only) continue;
      expect(await callWith(coreProvider(), name), name).not.toMatch(/not supported|only supported|does not support/);
    }
  });

  it('is current: the committed pages equal the generated ones (npm run docs:tools)', async () => {
    const pages = await renderToolReference();
    const write = process.env.EMAIL_MCP_WRITE_DOCS === '1';
    const committed = fs.existsSync(path.join(ROOT, TOOLS_DIR)) ? fs.readdirSync(path.join(ROOT, TOOLS_DIR)).sort() : [];
    if (write) {
      fs.mkdirSync(path.join(ROOT, TOOLS_DIR), { recursive: true });
      for (const file of committed) if (!pages.has(path.join(TOOLS_DIR, file))) fs.rmSync(path.join(ROOT, TOOLS_DIR, file));
      for (const [file, content] of pages) fs.writeFileSync(path.join(ROOT, file), content);
      return;
    }
    expect(committed, 'the files in docs/public/tools').toEqual([...pages.keys()].map((f) => path.basename(f)).sort());
    for (const [file, content] of pages) {
      expect(fs.readFileSync(path.join(ROOT, file), 'utf8'), `${file} is out of date: run npm run docs:tools`).toBe(content);
    }
  });

  it('gives the same read-only deny list on the permissions page as in the README', () => {
    const page = fs.readFileSync(path.join(ROOT, 'docs/public/guides/permissions.md'), 'utf8');
    const json = page.split('## Start read-only')[1].match(/```json\n([\s\S]*?)```/)![1];
    const deny = (JSON.parse(json) as { permissions: { deny: string[] } }).permissions.deny.map((d) => d.replace('mcp__email__', ''));
    expect(deny).toEqual(readmeDenyList());
  });

  it('keeps every public page free of long dashes, with relative links that resolve', () => {
    const publicDir = path.join(ROOT, 'docs/public');
    const pages: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.name.endsWith('.md')) pages.push(full);
      }
    };
    walk(publicDir);
    const slug = (heading: string) => heading.toLowerCase().replace(/`/g, '').replace(/[^a-z0-9 _-]/g, '').trim().replace(/ /g, '-');
    const anchorsOf = (file: string) => new Set(
      fs.readFileSync(file, 'utf8').split('\n').filter((l) => /^#{1,6} /.test(l)).map((l) => slug(l.replace(/^#+ /, ''))),
    );
    for (const page of pages) {
      const text = fs.readFileSync(page, 'utf8');
      expect(text, page).not.toMatch(/[\u2013\u2014]/);
      for (const [, target] of text.matchAll(/\]\((\.{1,2}\/[^)\s]*)\)/g)) {
        const [file, anchor] = target.split('#');
        const base = path.resolve(path.dirname(page), file);
        const resolved = [`${base}.md`, path.join(base, 'index.md'), base].find((f) => fs.existsSync(f) && fs.statSync(f).isFile());
        expect(resolved, `${path.relative(ROOT, page)} links to ${target}`).toBeDefined();
        if (anchor) expect(anchorsOf(resolved!).has(anchor), `${path.relative(ROOT, page)} links to ${target}`).toBe(true);
      }
    }
  });

  it('contains no long dashes and no machine-specific paths', async () => {
    for (const [file, content] of await renderToolReference()) {
      expect(content, file).not.toMatch(/[\u2013\u2014]/);
      expect(content, file).not.toContain('/Users/');
      expect(content, file).not.toContain('/home/');
    }
  });
});
