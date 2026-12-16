---
title: Where your credentials are stored
description: What email-mcp keeps on your computer, how it is encrypted, what that protects against, and how to remove it
order: 5
type: documentation
---

# Where your credentials are stored

email-mcp keeps everything on your own computer, in the folder `.email-mcp` in
your home folder. Nothing is sent anywhere except to your mail providers: Google,
Microsoft, Apple's iCloud servers and the IMAP and SMTP servers you entered.
There is no email-mcp server and no usage reporting.

## The files

| File | What it holds | Protection |
|---|---|---|
| `~/.email-mcp/` | The folder itself | Created readable by your user only (mode 0700) |
| `~/.email-mcp/credentials.enc` | Every account: its id, name, provider and address, plus the Gmail access and refresh tokens, the Outlook access token and account reference, or the iCloud or IMAP password and server settings | Encrypted (AES-256-GCM, the Advanced Encryption Standard in an authenticated mode), mode 0600 |
| `~/.email-mcp/msal-cache.enc` | Outlook only: the token cache of Microsoft's sign-in library (MSAL), which holds the refresh token | Encrypted the same way, mode 0600 |
| `~/.email-mcp/downloads/` | Attachments saved by `email_save_attachment` | Readable by your user only (0700 folders, 0600 files); **not** encrypted |

The modes apply on macOS and Linux; on Windows the files get the permissions of
your user folder. Versions before 1.8.0 kept the Outlook cache as plain JSON in
`msal-cache.json`; a current version encrypts it and deletes the plain file the
first time it reads it.

A token or password never appears in a tool result: `email_list_accounts`
returns id, name, provider, address and whether the account is connected.

## The encryption key

Both encrypted files use a key derived (PBKDF2 with SHA-512, 100,000 rounds,
a fresh random salt per write) from one of these, the first that is available:

1. **`EMAIL_MCP_KEY`**, a passphrase you set in the environment.
2. Otherwise a **stable identifier of this computer** plus your user name: the
   hardware UUID on macOS, `/etc/machine-id` on Linux, `MachineGuid` on Windows.
3. Otherwise the computer's host name plus your user name (older files, and
   systems without an identifier).

**What this protects against.** Without `EMAIL_MCP_KEY`, the key is made from
values any program running as your user can read. The encryption therefore
protects a copy of the file that leaves this computer (a backup, a synced folder,
a stolen disk image), not against other programs running under your account.
Anyone who can run programs as you can also simply start email-mcp.

**`EMAIL_MCP_KEY` makes the file portable and independent of the computer.**
Set it in the MCP client configuration and in the shell where you run the
wizard. A file written with the computer's key is re-encrypted with your
passphrase the next time it is read, so you can switch at any time. Keep the
passphrase somewhere safe: without it the file cannot be read, and the accounts
have to be added again. The passphrase itself is stored in plain text in your
client configuration, so it adds protection for the credential file, not for
that configuration file.

If the files cannot be decrypted (a different computer, a changed passphrase),
email-mcp reports it instead of silently starting empty; see
[Troubleshooting](../troubleshooting#the-credentials-cannot-be-decrypted).

## What the sign-ins allow

| Provider | What email-mcp is allowed | Granted by |
|---|---|---|
| Gmail, Full scope | Read, send, label, move, trash and permanently delete mail; read and change mail settings such as filters and the signature (`mail.google.com`, `gmail.modify`, `gmail.settings.basic`) | Google's consent screen in the wizard |
| Gmail, Restricted scope | The same without permanent deletion (`gmail.modify`, `gmail.settings.basic`) | Google's consent screen in the wizard |
| Outlook | Read and write mail, send mail, read and change mailbox settings such as inbox rules, and stay signed in (`Mail.ReadWrite`, `Mail.Send`, `MailboxSettings.ReadWrite`, `offline_access`) | Microsoft's consent screen in the wizard |
| iCloud, IMAP | Everything the password allows on the IMAP and SMTP servers | The app-specific password or the password you entered |

Neither sign-in lets email-mcp add forwarding addresses in Gmail or change your
account itself.

## Remove everything

1. Remove each account (`email-mcp-setup --remove <id>`, see
   [Add your accounts](../guides/accounts#list-update-and-remove-accounts)). This
   revokes the Google grant and deletes the Outlook tokens.
2. For Outlook, also remove email-mcp at
   [account.live.com/consent/Manage](https://account.live.com/consent/Manage);
   for iCloud, delete the app-specific password at Apple.
3. Delete the folder `~/.email-mcp`, including any saved attachments.
4. Remove the server from your MCP client configuration.
