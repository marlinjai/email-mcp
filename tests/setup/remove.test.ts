import { describe, it, expect, vi } from 'vitest';
import type { AccountManager, AccountRemovalResult } from '../../src/account-manager.js';
import { removeAccountCommand } from '../../src/setup/remove.js';

function managerWith(result: Partial<AccountRemovalResult>): AccountManager {
  return {
    listAccounts: vi.fn().mockResolvedValue([
      { id: 'acc-1', name: 'Work', provider: 'gmail', email: 'jane@example.com', connected: false },
    ]),
    removeAccount: vi.fn().mockResolvedValue({
      success: true, accountId: 'acc-1', provider: 'gmail', email: 'jane@example.com',
      revocation: { status: 'revoked', detail: 'Google revoked the grant.' },
      ...result,
    }),
  } as unknown as AccountManager;
}

describe('email-mcp-setup --remove', () => {
  it('removes through AccountManager.removeAccount, so the Google grant is revoked too', async () => {
    const manager = managerWith({});
    const { ok, lines } = await removeAccountCommand(manager, 'acc-1', async () => true);
    expect(manager.removeAccount).toHaveBeenCalledWith('acc-1');
    expect(ok).toBe(true);
    expect(lines).toEqual(['Account "Work" removed from this computer.', 'Google revoked the grant.']);
  });

  it('reports the Outlook token cache outcome', async () => {
    const manager = managerWith({
      provider: 'outlook',
      revocation: { status: 'local_only', detail: 'Microsoft offers no endpoint.' },
      tokenCache: { status: 'removed', detail: 'Tokens removed from the local cache.' },
    });
    const { ok, lines } = await removeAccountCommand(manager, 'acc-1', async () => true);
    expect(ok).toBe(true);
    expect(lines).toContain('Tokens removed from the local cache.');
  });

  it('fails when the revocation failed, after the local removal', async () => {
    const manager = managerWith({ revocation: { status: 'failed', detail: 'Network down.' } });
    const { ok, lines } = await removeAccountCommand(manager, 'acc-1', async () => true);
    expect(manager.removeAccount).toHaveBeenCalled();
    expect(ok).toBe(false);
    expect(lines).toContain('Network down.');
  });

  it('changes nothing when the confirmation is declined', async () => {
    const manager = managerWith({});
    const { ok, lines } = await removeAccountCommand(manager, 'acc-1', async () => false);
    expect(manager.removeAccount).not.toHaveBeenCalled();
    expect(ok).toBe(true);
    expect(lines).toEqual(['Cancelled.']);
  });

  it('fails for an unknown account id', async () => {
    const manager = managerWith({});
    const { ok, lines } = await removeAccountCommand(manager, 'nope', async () => true);
    expect(ok).toBe(false);
    expect(lines).toEqual(['Account not found: nope']);
    expect(manager.removeAccount).not.toHaveBeenCalled();
  });
});
