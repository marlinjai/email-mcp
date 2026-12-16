---
title: "Reading and searching"
description: "Folders, search, single messages, threads and attachments: email_list_folders, email_search, email_get, email_get_thread, email_get_attachment, email_save_attachment"
order: 2
type: documentation
---

# Reading and searching

Folders, search, single messages, threads and attachments. This page is generated from the tool schemas the server sends to MCP clients (`npm run docs:tools`), so the parameters are exactly the ones the server declares. The [tool reference overview](./index) explains ids, errors and provider support.

## email_list_folders

List all email folders for an account

**Changes:** Nothing.

**Providers:** Gmail, Outlook, iCloud and IMAP.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `accountId` | string | Yes | Account id from `email_list_accounts` |

**Returns:** An array of folders: `{ id, name, path, type?, unreadCount?, totalCount?, children? }`. `type` is one of `inbox`, `sent`, `drafts`, `trash`, `spam`, `archive`, `other`.

- **Gmail:** Gmail labels are listed as folders.

## email_search

Search emails with filters. By default returns compact results without full body content to save context. Set returnBody=true to include full email bodies.

**Changes:** Nothing.

**Providers:** Gmail, Outlook, iCloud and IMAP.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `accountId` | string | Yes | Account id from `email_list_accounts` |
| `folder` | string | No | Folder to search (default INBOX on iCloud and IMAP) |
| `from` | string | No | Sender address or part of it |
| `to` | string | No | Recipients |
| `subject` | string | No | Subject |
| `body` | string | No | Message body: `text`, `html` or both |
| `since` | string | No | Only mail from this date on, as an ISO date such as 2026-12-01 |
| `before` | string | No | Only mail before this date, as an ISO date such as 2026-12-31 |
| `unreadOnly` | boolean | No | Only unread messages |
| `starredOnly` | boolean | No | Only starred or flagged messages |
| `hasAttachment` | boolean | No | Only messages with attachments |
| `limit` | number | No | Maximum number of results (default 20) |
| `offset` | number | No | Number of results to skip, for paging (default 0) |
| `returnBody` | boolean | No | Include full email body in results (default: false). Set to true only when you need the full content. |

**Returns:** An array of messages (see [the message object](./index#the-message-object)), newest first. Bodies are left out unless `returnBody` is `true`.

- **iCloud:** Searches one folder: `folder`, or INBOX when omitted.
- **IMAP:** Searches one folder: `folder`, or INBOX when omitted.

## email_get

Get a single email by ID

**Changes:** Nothing.

**Providers:** Gmail, Outlook, iCloud and IMAP.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `accountId` | string | Yes | Account id from `email_list_accounts` |
| `emailId` | string | Yes | Message id from `email_search`, `email_get` or a list result |
| `sourceFolder` | string | No | Source folder (required for IMAP/iCloud when email is not in INBOX) |

**Returns:** One message with its body, headers and attachment list (see [the message object](./index#the-message-object)).

- **iCloud:** Pass `sourceFolder` for a message outside INBOX: message ids are only unique within one folder.
- **IMAP:** Pass `sourceFolder` for a message outside INBOX: message ids are only unique within one folder.

## email_get_thread

Get an email thread by thread ID

**Changes:** Nothing.

**Providers:** Gmail, Outlook, iCloud and IMAP.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `accountId` | string | Yes | Account id from `email_list_accounts` |
| `threadId` | string | Yes | Thread id from a message's `threadId` |
| `sourceFolder` | string | No | Folder to look for the thread in on IMAP/iCloud, where a thread is searched in one folder (default INBOX). Gmail and Outlook ignore it |

**Returns:** `{ id, subject, participants, messageCount, messages, lastMessageDate }`.

- **iCloud:** The thread is searched in one folder: `sourceFolder`, or INBOX.
- **IMAP:** The thread is searched in one folder: `sourceFolder`, or INBOX.

## email_get_attachment

Get an email attachment by ID, returns base64 encoded data

**Changes:** Nothing.

**Providers:** Gmail, Outlook, iCloud and IMAP.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `accountId` | string | Yes | Account id from `email_list_accounts` |
| `emailId` | string | Yes | Message id from `email_search`, `email_get` or a list result |
| `attachmentId` | string | Yes | Attachment id from a message's `attachments` list |
| `sourceFolder` | string | No | Source folder (required for IMAP/iCloud when email is not in INBOX) |

**Returns:** `{ data, meta: { id, filename, contentType, size } }`, `data` base64-encoded. For large files prefer `email_save_attachment`, which keeps the bytes out of the conversation.

## email_save_attachment

Download an email attachment and save it directly to disk, returning metadata only (no base64 in the response), which avoids paying the token cost of round-tripping large attachments through the calling model. outputPath is relative to a fixed downloads directory (~/.email-mcp/downloads, override with EMAIL_MCP_DOWNLOADS_DIR) and cannot escape it.

**Changes:** Writes one file on this computer, inside the downloads folder (`~/.email-mcp/downloads` or `EMAIL_MCP_DOWNLOADS_DIR`); nothing in the mailbox.

**Providers:** Gmail, Outlook, iCloud and IMAP.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `accountId` | string | Yes | Account id from `email_list_accounts` |
| `emailId` | string | Yes | Message id from `email_search`, `email_get` or a list result |
| `attachmentId` | string | Yes | Attachment id from a message's `attachments` list |
| `outputPath` | string | Yes | Relative file path (within the downloads directory) to save the attachment as |
| `sourceFolder` | string | No | Source folder (required for IMAP/iCloud when email is not in INBOX) |

**Returns:** `{ path, bytes, filename, mimeType }`. A path that resolves outside the downloads folder is refused. The file is written owner-only (mode 0600).
