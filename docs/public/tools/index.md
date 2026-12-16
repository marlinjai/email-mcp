---
title: "Tool reference"
description: "All 36 tools email-mcp gives an assistant, what each can change, and which providers support it"
order: 0
type: documentation
---

# Tool reference

email-mcp gives an MCP client 36 tools. This page is generated from the tool schemas the server sends to MCP clients (`npm run docs:tools`), so the parameters are exactly the ones the server declares.

- [Accounts](./accounts): List, add, remove and test the mailboxes email-mcp is connected to. `email_list_accounts`, `email_add_account`, `email_remove_account`, `email_test_account`.
- [Reading and searching](./reading): Folders, search, single messages, threads and attachments. `email_list_folders`, `email_search`, `email_get`, `email_get_thread`, `email_get_attachment`, `email_save_attachment`.
- [Sending and drafts](./sending): Send, reply, forward, and create, update and list drafts. `email_send`, `email_reply`, `email_forward`, `email_draft_create`, `email_draft_update`, `email_draft_list`.
- [Organizing](./organizing): Move, copy between accounts, delete, mark, label and create folders. `email_move`, `email_delete`, `email_mark`, `email_transfer`, `email_label`, `email_folder_create`, `email_get_labels`, `email_get_categories`.
- [Batch operations](./batch): Delete, move, mark and label up to 1,000 messages in one call. `email_batch_delete`, `email_batch_move`, `email_batch_mark`, `email_batch_label`.
- [Spam and block rules](./moderation): Report spam and manage standing rules that stop future mail. `email_report_spam`, `email_batch_report_spam`, `email_create_block_rule`, `email_list_block_rules`, `email_delete_block_rule`.
- [Forwarding rules](./forwarding): Standing rules that forward future mail to an address you allow. `email_create_forward_rule`, `email_list_forward_rules`, `email_delete_forward_rule`.

## How the tools behave

- **Every tool that works on a mailbox takes an `accountId`** (`sourceAccountId` and `targetAccountId` for `email_transfer`); only `email_list_accounts` and `email_add_account` do not. Get the ids from `email_list_accounts`.
- **Results are JSON in one text block.** A failure is a result too, never a protocol error: `{ "error": "..." }` from the account, reading and sending tools, `{ "success": false, "error": "..." }` from the others. A tool a provider cannot do answers with `success: false` and, for most, `supportedProviders`.
- **Message ids depend on the provider.** Gmail and Outlook ids are unique in the whole mailbox. iCloud and IMAP ids are only unique inside one folder, so every tool that takes an `emailId` also takes `sourceFolder`: pass the folder the message is in whenever it is not INBOX.
- **Lists are bounded** before any provider call: at most 500 recipients per field, 1,000 ids per batch call, 100 labels, 100 attachments with 25 MB in total.
- **Search and draft lists return 20 results** unless `limit` says otherwise, newest first.

## Provider support

| Tool | Gmail | Outlook | iCloud | IMAP |
|---|---|---|---|---|
| [`email_list_accounts`](./accounts#email_list_accounts) | Yes | Yes | Yes | Yes |
| [`email_add_account`](./accounts#email_add_account) | No | No | Yes | Yes |
| [`email_remove_account`](./accounts#email_remove_account) | Yes | Yes | Yes | Yes |
| [`email_test_account`](./accounts#email_test_account) | Yes | Yes | Yes | Yes |
| [`email_list_folders`](./reading#email_list_folders) | Yes | Yes | Yes | Yes |
| [`email_search`](./reading#email_search) | Yes | Yes | Yes | Yes |
| [`email_get`](./reading#email_get) | Yes | Yes | Yes | Yes |
| [`email_get_thread`](./reading#email_get_thread) | Yes | Yes | Yes | Yes |
| [`email_get_attachment`](./reading#email_get_attachment) | Yes | Yes | Yes | Yes |
| [`email_save_attachment`](./reading#email_save_attachment) | Yes | Yes | Yes | Yes |
| [`email_send`](./sending#email_send) | Yes | Yes | Yes | Yes |
| [`email_reply`](./sending#email_reply) | Yes | Yes | Yes | Yes |
| [`email_forward`](./sending#email_forward) | Yes | Yes | Yes | Yes |
| [`email_draft_create`](./sending#email_draft_create) | Yes | Yes | Yes | Yes |
| [`email_draft_update`](./sending#email_draft_update) | Yes | Yes | Yes | Yes |
| [`email_draft_list`](./sending#email_draft_list) | Yes | Yes | Yes | Yes |
| [`email_move`](./organizing#email_move) | Yes | Yes | Yes | Yes |
| [`email_delete`](./organizing#email_delete) | Yes | Yes | Yes | Yes |
| [`email_mark`](./organizing#email_mark) | Yes | Yes | Yes | Yes |
| [`email_transfer`](./organizing#email_transfer) | Yes | Yes | Yes | Yes |
| [`email_label`](./organizing#email_label) | Yes | No | No | No |
| [`email_folder_create`](./organizing#email_folder_create) | Yes | Yes | Yes | Yes |
| [`email_get_labels`](./organizing#email_get_labels) | Yes | No | No | No |
| [`email_get_categories`](./organizing#email_get_categories) | No | Yes | No | No |
| [`email_batch_delete`](./batch#email_batch_delete) | Yes | Yes | Yes | Yes |
| [`email_batch_move`](./batch#email_batch_move) | Yes | Yes | Yes | Yes |
| [`email_batch_mark`](./batch#email_batch_mark) | Yes | Yes | Yes | Yes |
| [`email_batch_label`](./batch#email_batch_label) | Yes | No | No | No |
| [`email_report_spam`](./moderation#email_report_spam) | Yes | Yes | Yes | Yes |
| [`email_batch_report_spam`](./moderation#email_batch_report_spam) | Yes | Yes | Yes | Yes |
| [`email_create_block_rule`](./moderation#email_create_block_rule) | Yes | Yes | No | No |
| [`email_list_block_rules`](./moderation#email_list_block_rules) | Yes | Yes | No | No |
| [`email_delete_block_rule`](./moderation#email_delete_block_rule) | Yes | Yes | No | No |
| [`email_create_forward_rule`](./forwarding#email_create_forward_rule) | Yes | Yes | No | No |
| [`email_list_forward_rules`](./forwarding#email_list_forward_rules) | Yes | Yes | No | No |
| [`email_delete_forward_rule`](./forwarding#email_delete_forward_rule) | Yes | Yes | No | No |

Where a tool works on every provider it can still behave differently on one; each tool's section lists those differences.

## What each tool can change

13 tools only read. The others change a mailbox, send mail or change email-mcp's own account list, and each of them can be switched off in the MCP client: see [Limit what the assistant can do](../guides/permissions).

| Tool | Reads only | What it can change |
|---|---|---|
| `email_list_accounts` | Yes | Nothing |
| `email_add_account` | No | Adds an account to email-mcp's encrypted credential store on this computer |
| `email_remove_account` | No | Deletes the account's stored credentials; revokes the Google grant (Gmail); removes Outlook tokens from the local token cache |
| `email_test_account` | Yes | Nothing |
| `email_list_folders` | Yes | Nothing |
| `email_search` | Yes | Nothing |
| `email_get` | Yes | Nothing |
| `email_get_thread` | Yes | Nothing |
| `email_get_attachment` | Yes | Nothing |
| `email_save_attachment` | Yes | Writes one file on this computer, inside the downloads folder (`~/.email-mcp/downloads` or `EMAIL_MCP_DOWNLOADS_DIR`); nothing in the mailbox |
| `email_send` | No | Sends mail to the recipients |
| `email_reply` | No | Sends mail: to the original sender (with `replyAll`, everyone on the original), plus any address given in `to`, `cc`, `bcc` or `additionalRecipients`, so a reply can reach anyone `email_send` can |
| `email_forward` | No | Sends a copy of a message to new recipients |
| `email_draft_create` | No | Creates a draft in the mailbox; sends nothing |
| `email_draft_update` | No | Replaces a draft's recipients, subject and body; sends nothing |
| `email_draft_list` | Yes | Nothing |
| `email_move` | No | Moves one message to another folder |
| `email_delete` | No | Moves one message to the trash, or deletes it permanently |
| `email_mark` | No | Sets or clears the read, starred and flagged marks on one message |
| `email_transfer` | No | Copies messages into another account; with `deleteAfter`, moves the originals to the source account's trash |
| `email_label` | No | Adds or removes labels on one message |
| `email_folder_create` | No | Creates a folder (a label on Gmail) |
| `email_get_labels` | Yes | Nothing |
| `email_get_categories` | Yes | Nothing |
| `email_batch_delete` | No | Moves up to 1,000 messages to the trash, or deletes them permanently |
| `email_batch_move` | No | Moves up to 1,000 messages to another folder |
| `email_batch_mark` | No | Sets or clears read, starred and flagged on up to 1,000 messages |
| `email_batch_label` | No | Adds or removes labels on up to 1,000 messages |
| `email_report_spam` | No | Moves one message to spam or junk |
| `email_batch_report_spam` | No | Moves up to 1,000 messages to spam or junk |
| `email_create_block_rule` | No | Creates a standing rule in the mailbox that moves future matching mail to Trash (Deleted Items on Outlook) or files it away; nothing is deleted permanently |
| `email_list_block_rules` | Yes | Nothing |
| `email_delete_block_rule` | No | Deletes a standing rule |
| `email_create_forward_rule` | No | Creates a standing rule that sends copies of future matching mail to another address |
| `email_list_forward_rules` | Yes | Nothing |
| `email_delete_forward_rule` | No | Deletes a standing forwarding rule |

## The message object

`email_search`, `email_get`, `email_get_thread` and `email_draft_list` return messages in one shape:

| Field | Type | Description |
|---|---|---|
| `id` | string | Message id (see above for iCloud and IMAP) |
| `accountId` | string | The account it was read from |
| `threadId` | string, optional | Thread or conversation id |
| `folder` | string | Folder it was found in |
| `from` | object `{ email, name? }` | Sender |
| `to`, `cc`, `bcc` | array of `{ email, name? }` | Recipients (`cc` and `bcc` optional) |
| `subject` | string | Subject |
| `date` | string | Date as ISO 8601 |
| `body` | object `{ text?, html? }` | Body; empty in search results unless `returnBody` is `true` |
| `snippet` | string, optional | Short preview |
| `attachments` | array of `{ id, filename, contentType, size }` | Attachments, without their content |
| `labels` | array of strings, optional | Gmail labels |
| `categories` | array of strings, optional | Outlook categories |
| `flags` | object `{ read, starred, flagged, draft }` | Marks on the message |
| `headers` | object, optional | Raw headers, by lowercase name |
