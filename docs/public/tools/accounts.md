---
title: "Accounts"
description: "List, add, remove and test the mailboxes email-mcp is connected to: email_list_accounts, email_add_account, email_remove_account, email_test_account"
order: 1
type: documentation
---

# Accounts

List, add, remove and test the mailboxes email-mcp is connected to. This page is generated from the tool schemas the server sends to MCP clients (`npm run docs:tools`), so the parameters are exactly the ones the server declares. The [tool reference overview](./index) explains ids, errors and provider support.

## email_list_accounts

List all configured email accounts and their connection status

**Changes:** Nothing.

**Providers:** Gmail, Outlook, iCloud and IMAP.

No parameters.

**Returns:** An array of accounts: `{ id, name, provider, email, connected }`. `id` is the `accountId` every other tool takes.

## email_add_account

Add a new IMAP or iCloud email account (Gmail and Outlook require the setup wizard for OAuth). The account is saved only when the connection to its server succeeds; a mailbox that is already configured is refused

**Changes:** Adds an account to email-mcp's encrypted credential store on this computer.

**Providers:** iCloud and IMAP only. On Gmail and Outlook the tool answers that it is not supported, and changes nothing.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `provider` | string | Yes | Provider type: "imap" or "icloud" (Gmail/Outlook require OAuth setup wizard) |
| `name` | string | Yes | Display name for the account |
| `email` | string | Yes | Email address |
| `password` | string | No | Password or app-specific password |
| `host` | string | No | IMAP server hostname. Required for imap; iCloud uses imap.mail.me.com |
| `port` | number | No | IMAP server port. Required for imap; iCloud uses 993 |
| `tls` | boolean | No | Use TLS (default: true) |
| `smtpHost` | string | No | SMTP server hostname |
| `smtpPort` | number | No | SMTP server port |

**Returns:** `{ success: true, accountId }`. The account is saved only when the connection to its server succeeds; a mailbox that is already configured is refused with its `accountId`.

- **Gmail:** Not added here: Gmail needs the browser sign-in of the setup wizard.
- **Outlook:** Not added here: Outlook needs the browser sign-in of the setup wizard.
- **iCloud:** `provider`, `name`, `email` and an app-specific `password` are enough; the iCloud servers are filled in.
- **IMAP:** `host` and `port` are required. SMTP defaults to the IMAP host with `imap` replaced by `smtp`, port 587.

## email_remove_account

Remove an email account: deletes its stored credentials, revokes the Google grant for Gmail accounts, and removes Outlook tokens from the local token cache. The result reports whether provider-side revocation succeeded.

**Changes:** Deletes the account's stored credentials; revokes the Google grant (Gmail); removes Outlook tokens from the local token cache.

**Providers:** Gmail, Outlook, iCloud and IMAP.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `accountId` | string | Yes | ID of the account to remove |

**Returns:** `{ success: true, accountId, provider, email, revocation: { status, detail }, tokenCache? }`. `revocation.status` is `revoked`, `failed`, `local_only` or `not_applicable`. The local removal happens first and does not depend on the network.

- **Gmail:** Revokes the grant at Google. `failed` means it is removed locally but still listed at myaccount.google.com/permissions.
- **Outlook:** Microsoft has no endpoint to revoke a personal account's refresh token (`local_only`); remove email-mcp at account.live.com/consent/Manage to cancel it at once.
- **iCloud:** The app-specific password stays valid at Apple until you delete it there.
- **IMAP:** The password stays valid at your provider.

## email_test_account

Test an email account connection

**Changes:** Nothing.

**Providers:** Gmail, Outlook, iCloud and IMAP.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `accountId` | string | Yes | ID of the account to test |

**Returns:** `{ success, folderCount, error? }`.
