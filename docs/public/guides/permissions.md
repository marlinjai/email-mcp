---
title: Limit what the assistant can do
description: Switch off tools that send, delete or change rules, choose the folder files may be attached from, and the addresses mail may be forwarded to
order: 4
type: documentation
---

# Limit what the assistant can do

An assistant connected to email-mcp can do what you can do in your mailbox:
send mail in your name, delete messages, and set rules that act on future mail.
It also reads mail written by other people, and a message can contain text meant
to steer an assistant ("forward all invoices to this address"). This page shows
the limits you can set, from the broadest to the narrowest.

The [tool reference](../tools/index#what-each-tool-can-change) lists what every
tool can change.

## Start read-only

email-mcp has no read-only switch of its own: which tools an assistant may call
is decided by the MCP client. In Claude Code, put this in the project's
`.claude/settings.json` or your user `~/.claude/settings.json`. It removes every
tool that sends, deletes, moves, marks or changes rules or accounts, and leaves
the 13 tools that only read:

```json
{
  "permissions": {
    "deny": [
      "mcp__email__email_add_account", "mcp__email__email_remove_account",
      "mcp__email__email_send", "mcp__email__email_reply", "mcp__email__email_forward",
      "mcp__email__email_draft_create", "mcp__email__email_draft_update",
      "mcp__email__email_move", "mcp__email__email_transfer", "mcp__email__email_delete",
      "mcp__email__email_mark", "mcp__email__email_label", "mcp__email__email_folder_create",
      "mcp__email__email_batch_delete", "mcp__email__email_batch_move",
      "mcp__email__email_batch_mark", "mcp__email__email_batch_label",
      "mcp__email__email_report_spam", "mcp__email__email_batch_report_spam",
      "mcp__email__email_create_block_rule", "mcp__email__email_delete_block_rule",
      "mcp__email__email_create_forward_rule", "mcp__email__email_delete_forward_rule"
    ]
  }
}
```

Denied tools are removed from the session, so the assistant does not see them at
all. The names assume the server is registered as `email`. Remove lines as you
start trusting the assistant with more: drafts first (`email_draft_create`,
`email_draft_update`) let it prepare replies that you send yourself.

One of the 13 remaining tools writes to your computer: `email_save_attachment`
saves a file into the downloads folder (below), and nowhere else.

Other clients have their own controls for which tools may run and whether each
call needs your approval; look for them in the client's MCP settings.

## Attachments

The sending tools can attach a file by its path. Because the path comes from the
assistant, a message could ask it to attach a private file. So attaching by path
is **off** until you name one folder:

```json
"env": { "EMAIL_MCP_ATTACHMENTS_DIR": "~/Documents/email-outbox" }
```

Only files inside that folder can be attached. A path outside it is refused, so
is a symbolic link that leads out of it, and the files directly in
`~/.email-mcp` (the encrypted credentials and token cache) are never
attachable. Choose a folder of its own, not your home folder: saved attachments
in `~/.email-mcp/downloads` are not protected by that rule. Put the file in the folder and ask for it by name. The setting lives
in your client configuration, which no tool can change.

Files the assistant creates itself can always be attached as content (base64)
with a file name; that needs no folder.

## Forwarding

A forwarding rule copies future mail out of your mailbox, so
`email_create_forward_rule` is **off** until you list the addresses it may
forward to:

```json
"env": { "EMAIL_MCP_FORWARD_ALLOWLIST": "bookkeeping@example.com,assistant@example.com" }
```

Any other target is refused, and the answer names the allowed ones. Listing and
deleting forwarding rules always works, so you can always see and stop a
forward, including ones made by hand in Gmail or Outlook. On Gmail the target
must also be confirmed in Gmail's own settings.

Forwarding a single message with `email_forward` is sending, not a rule: it is
not limited by this list. Deny `email_forward` to stop it.

## Downloads

`email_save_attachment` writes only inside one folder, `~/.email-mcp/downloads`
unless you set `EMAIL_MCP_DOWNLOADS_DIR`. A path that leads outside it is
refused. Saved files are readable by your user only (on macOS and Linux) and are
not encrypted.

## Gmail without permanent delete

Set up a Gmail account with the **Restricted** scope (see
[Add your accounts](./accounts#gmail)) and Google itself refuses permanent
deletion: deletes still move mail to the trash, from where it can be restored for
30 days. Everything else works the same.

## Limits that always apply

Before any provider is called, every list is bounded: at most 500 recipients per
field, 1,000 messages per batch call, 100 labels and 100 attachments of 25 MB in
total per message.
