import type { AccountManager } from '../account-manager.js';

/**
 * `email-mcp-setup --remove <id>`: the same removal as the email_remove_account
 * tool (local credentials, the Google grant for Gmail, the Outlook tokens in
 * the local token cache), after a confirmation. Returns the lines to print and
 * whether the command failed.
 */
export async function removeAccountCommand(
  manager: AccountManager,
  id: string,
  confirm: (question: string) => Promise<boolean>,
): Promise<{ ok: boolean; lines: string[] }> {
  const account = (await manager.listAccounts()).find((a) => a.id === id);
  if (!account) return { ok: false, lines: [`Account not found: ${id}`] };

  if (!(await confirm(`Remove account "${account.name}" (${account.email})?`))) {
    return { ok: true, lines: ['Cancelled.'] };
  }

  const result = await manager.removeAccount(id);
  const lines = [`Account "${account.name}" removed from this computer.`];
  if (result.revocation.detail) lines.push(result.revocation.detail);
  if (result.tokenCache) lines.push(result.tokenCache.detail);
  return { ok: result.revocation.status !== 'failed' && result.tokenCache?.status !== 'failed', lines };
}
