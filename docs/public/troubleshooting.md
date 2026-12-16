---
title: Troubleshooting
description: The problems people meet most often with email-mcp, and what to do about each
order: 7
type: documentation
---

# Troubleshooting

## Setup

**The setup command prints nothing and seems to hang.** Run as
`npx -y @marlinjai/email-mcp@latest email-mcp-setup` (without `-p`), npx starts
the server instead of the wizard, and the server waits silently for an MCP
client. Press Ctrl-C and use `npx -y @marlinjai/email-mcp@latest setup`, or
`npx -y -p @marlinjai/email-mcp@latest email-mcp-setup`. A bare
`npx email-mcp-setup` fails with a not-found error: no npm package has that
name.

**"Setup failed: The input ended before every question was answered."** The
wizard's input ended early, for example when answers are piped in and one is
missing. Run it again and answer every question.

**"OAuth callback timeout" during a Gmail or Outlook sign-in.** The wizard waits
2 minutes for the browser sign-in to come back. Run it again and finish the
sign-in in time; if the browser did not open, copy the address the wizard
printed.

**Gmail: "has not completed the Google verification process".** The shared
Google sign-in only admits accounts on its test list until Google's verification
is finished. Use your own Google Cloud project; see
[Gmail](./guides/accounts#your-own-google-cloud-project-needed-for-most-gmail-users-today).

**Outlook: a work or school account cannot sign in.** email-mcp signs in through
Microsoft's endpoint for personal accounts (Outlook.com, Hotmail, Live). Microsoft
365 work or school mailboxes are not supported.

**iCloud: the connection test fails with an authentication error.** iCloud needs
an app-specific password, not your Apple Account password; see
[iCloud](./guides/accounts#icloud). Run the wizard again for the same address to
replace the password; the account keeps its id.

**"Connection test failed" for an IMAP account.** Check the host, the port and
whether the server expects TLS (port 993 usually does, port 143 usually does
not). The wizard has saved the account anyway; run it again for the same address
to correct it. The `email_add_account` tool, by contrast, saves nothing when the
connection fails.

## The client does not show the tools

**The server is not connected in the client.** email-mcp needs Node.js 22 or
later: run `node --version`. Then check the configuration against
[Connect your MCP client](./guides/clients) and restart the client. In Claude
Code, `/mcp` shows the server's state.

**`email_list_accounts` returns an empty list.** No account was added for the
user the client runs as, or `HOME` differs. Run the wizard as that user
([Add your accounts](./guides/accounts)).

## The credentials cannot be decrypted

**"The email-mcp credentials file ... could not be decrypted".** The file was
written with a different `EMAIL_MCP_KEY`, on another computer, or was changed.
Set `EMAIL_MCP_KEY` to the passphrase it was written with. If that is not
possible, move `~/.email-mcp/credentials.enc` away and add the accounts again.
See [The encryption key](./concepts/credentials#the-encryption-key).

**"The Outlook token cache ... could not be decrypted".** The same for the
Outlook token cache: delete `~/.email-mcp/msal-cache.enc` and run the wizard for
your Outlook account again.

## Sign-ins that stopped working

**Gmail or Outlook answers with a sign-in error.** For example Google's
`invalid_grant`, an error from Microsoft's sign-in, or a message ending in
"re-authenticate via setup wizard". The provider no longer accepts the stored
sign-in: it was revoked, expired after a long time unused, or the password was
changed. Run the wizard again for that address; the
account keeps its id. For Gmail with your own Google Cloud project, a project
still in testing mode lets sign-ins expire after seven days.

**A forwarding-rule tool answers that the sign-in "does not include the
permission to manage mail rules", or a block-rule tool fails with an access
denied error.** The account was added before email-mcp asked for the permission
to manage mail settings. Run the wizard for that account once more and allow
access again.

## Reading and organizing

**A message id is not found on iCloud or IMAP.** There, ids are only unique
within one folder. Pass the folder the message is in as `sourceFolder` (for
`email_draft_create` replies, `inReplyToSourceFolder`).

**An old draft id stopped working on iCloud or IMAP.** These servers cannot
change a stored message, so `email_draft_update` replaces the draft and returns a
new id. Always use the id the last call returned.

**A tool answers "not supported on this provider".** Labels are Gmail only,
categories Outlook only, and block and forwarding rules need Gmail or Outlook.
The [provider support table](./tools/index#provider-support) lists every tool.

**A delete on iCloud or IMAP was permanent.** Deleting a message that is already
in Trash removes it for good on these providers, even without `permanent`.

## Sending

**"Attaching files by path is switched off".** Set `EMAIL_MCP_ATTACHMENTS_DIR`
to the folder files may be attached from and put the file there; see
[Attachments](./guides/permissions#attachments).

**"Outlook accepts attachments up to 3.0 MB through email-mcp".** Each file must
be under 3 MB and the whole message under 4 MB once encoded. Send larger files
as a link, or from another account.

**No signature on Outlook, iCloud or IMAP mail.** Those providers keep no
signature a program can read; the result's `signature.status` is `unsupported`.
Put the signature in the body.

**Gmail: the From line shows only the address.** Gmail often keeps no display
name for an account's own address. Set one in Gmail under Settings, Accounts,
"Send mail as", edit info.

## Forwarding rules

**"Forwarding is switched off" or "is not an allowed forwarding target".** Add
the address to `EMAIL_MCP_FORWARD_ALLOWLIST` in your client configuration and
restart the client; see [Forwarding](./guides/permissions#forwarding).

**Gmail: "is not a forwarding address of this Gmail account yet".** Add the
address once in Gmail under Settings, "Forwarding and POP/IMAP", "Add a
forwarding address", and confirm the email Google sends to it.

## Report a problem

Open an issue on [GitHub](https://github.com/marlinjai/email-mcp/issues) with the
tool name, the provider, the error text and the email-mcp version. Leave out
addresses, message content and anything from `~/.email-mcp`.
