/**
 * Checks the examples the README opening makes claims about, against an isolated
 * fixture only: an empty credential store in a temporary folder and a fake account
 * manager. Nothing here can reach a real mailbox or a provider.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer } from '../src/server.js';
import { AccountManager } from '../src/account-manager.js';
import { CredentialStore } from '../src/auth/credential-store.js';

const README = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8');

/** The 13 tools that only read, which the README's deny list must leave. */
const READING_TOOLS = [
  'email_list_accounts',
  'email_test_account',
  'email_list_folders',
  'email_search',
  'email_get',
  'email_get_thread',
  'email_get_attachment',
  'email_save_attachment',
  'email_draft_list',
  'email_get_labels',
  'email_get_categories',
  'email_list_block_rules',
  'email_list_forward_rules',
].sort();

function registeredToolNames(server: unknown): string[] {
  return Object.keys((server as { _registeredTools: Record<string, unknown> })._registeredTools).sort();
}

function fakeAccountManager(): AccountManager {
  return {
    listAccounts: vi.fn(),
    getProvider: vi.fn(() => {
      throw new Error('fake account manager: no provider in this test');
    }),
  } as unknown as AccountManager;
}

function readOnlyDenyList(): string[] {
  const section = README.split('### Start read-only')[1];
  expect(section, 'README has a "Start read-only" section').toBeDefined();
  const json = section.match(/```json\n([\s\S]*?)```/);
  expect(json, 'the read-only section has a JSON block').not.toBeNull();
  return (JSON.parse(json![1]) as { permissions: { deny: string[] } }).permissions.deny;
}

const tempDirs: string[] = [];
afterEach(() => {
  vi.restoreAllMocks();
  for (const dir of tempDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

describe('README examples', () => {
  it('the tool count in the README matches the registered tools', async () => {
    const { server } = await createServer(fakeAccountManager());
    const count = registeredToolNames(server).length;
    expect(README).toContain(`## Available Tools (${count})`);
    expect(README).toContain(`${count} tools`);
  });

  it('the read-only deny list leaves exactly the reading tools', async () => {
    const { server } = await createServer(fakeAccountManager());
    const all = registeredToolNames(server);
    const denied = readOnlyDenyList().map((name) => name.replace(/^mcp__email__/, ''));

    for (const name of denied) expect(all, `${name} is a real tool`).toContain(name);
    expect(new Set(denied).size).toBe(denied.length);
    const remaining = all.filter((name) => !denied.includes(name)).sort();
    expect(remaining).toEqual(READING_TOOLS);
    expect(README).toContain(`only the ${READING_TOOLS.length} reading tools are left`);
  });

  it('the first example (list accounts) returns an empty list on an empty fixture, without network', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'email-mcp-fixture-'));
    tempDirs.push(dir);
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const manager = new AccountManager(new CredentialStore(dir));
    const { server } = await createServer(manager);
    const tools = (server as unknown as { _registeredTools: Record<string, { handler: Function }> })
      ._registeredTools;

    const listed = await tools.email_list_accounts.handler({}, {});
    expect(JSON.parse(listed.content[0].text)).toEqual([]);

    // A send to an account id that does not exist stops at the local credential
    // lookup: no token refresh, no provider, no network call.
    const sent = await tools.email_send.handler(
      { accountId: 'x', to: [{ email: 'a@example.com' }], subject: 'test', body: { text: 'test' } },
      {},
    );
    expect(JSON.parse(sent.content[0].text)).toEqual({ error: 'Account x not found' });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(fs.readdirSync(dir)).toEqual([]);
  });
});
