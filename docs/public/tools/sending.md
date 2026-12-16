---
title: "Sending and drafts"
description: "Send, reply, forward, and create, update and list drafts: email_send, email_reply, email_forward, email_draft_create, email_draft_update, email_draft_list"
order: 3
type: documentation
---

# Sending and drafts

Send, reply, forward, and create, update and list drafts. This page is generated from the tool schemas the server sends to MCP clients (`npm run docs:tools`), so the parameters are exactly the ones the server declares. The [tool reference overview](./index) explains ids, errors and provider support.

## email_send

Send a new email

**Changes:** Sends mail to the recipients.

**Providers:** Gmail, Outlook, iCloud and IMAP.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `accountId` | string | Yes | Account id from `email_list_accounts` |
| `to` | array of object `{ email, name? }` (at most 500) | Yes | Recipients |
| `cc` | array of object `{ email, name? }` (at most 500) | No | Cc recipients |
| `bcc` | array of object `{ email, name? }` (at most 500) | No | Bcc recipients |
| `subject` | string | Yes | Subject |
| `body` | object `{ text?, html? }` | Yes | Message body: `text`, `html` or both |
| `attachments` | array of object `{ path?, content?, filename?, contentType? }` (at most 100) | No | Files to attach, at most 100. Total size is capped at 25 MB |
| `attachments[].path` | string | No | A file inside the folder the user set in EMAIL_MCP_ATTACHMENTS_DIR: its name, a path relative to that folder, or an absolute path inside it. Files anywhere else are refused, and path attachments are off when that variable is not set. |
| `attachments[].content` | string | No | Base64-encoded file content, used instead of path |
| `attachments[].filename` | string | No | File name shown to the recipient. Required with content; defaults to the file name of path |
| `attachments[].contentType` | string | No | MIME type. Inferred from the file extension when omitted |
| `signature` | boolean | No | Add the account's signature (default true). Gmail: the signature of the send-as address the mail goes out from, read from Gmail's settings, in Gmail's own markup above any quoted history; a body that already holds one is left alone. Outlook.com, iCloud and IMAP have no signature a client can read, so nothing is added there. The result's `signature` field says what happened |

**Returns:** `{ id, threadId?, signature }`. `signature` says what happened to the account signature: `added`, `already_present`, `disabled`, `none_configured`, `unsupported` or `skipped` (with a `reason`).

- **Gmail:** Adds the signature of the send-as address from Gmail's settings, above any quoted history, unless `signature: false` or the body already holds one.
- **Outlook:** No signature is added (Microsoft Graph has no signature API for Outlook.com); `signature.status` is `unsupported`. Each attachment must be under 3 MB and the whole request under 4 MB once base64-encoded.
- **iCloud:** No signature is added (the server keeps none); `signature.status` is `unsupported`.
- **IMAP:** No signature is added (the server keeps none); `signature.status` is `unsupported`.

## email_reply

Reply to an existing email, in its thread. With replyAll the reply goes to the original sender and all To and Cc recipients, except the account's own address

**Changes:** Sends mail: to the original sender (with `replyAll`, everyone on the original), plus any address given in `to`, `cc`, `bcc` or `additionalRecipients`, so a reply can reach anyone `email_send` can.

**Providers:** Gmail, Outlook, iCloud and IMAP.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `accountId` | string | Yes | Account id from `email_list_accounts` |
| `emailId` | string | Yes | Message id from `email_search`, `email_get` or a list result |
| `sourceFolder` | string | No | Source folder (required for IMAP/iCloud when email is not in INBOX) |
| `body` | object `{ text?, html? }` | Yes | Message body: `text`, `html` or both |
| `replyAll` | boolean | No | Reply to the sender and every To and Cc recipient except yourself |
| `to` | array of object `{ email, name? }` (at most 500) | No | Replace the default To (the original sender). Use it when the original was sent by you, so the reply goes to the real correspondents instead of back to yourself |
| `cc` | array of object `{ email, name? }` (at most 500) | No | Cc recipients. Replaces any Cc carried over by replyAll |
| `bcc` | array of object `{ email, name? }` (at most 500) | No | Bcc recipients |
| `additionalRecipients` | array of object `{ email, name? }` (at most 500) | No | Extra To recipients added to the default or given To (deduplicated by address) |
| `attachments` | array of object `{ path?, content?, filename?, contentType? }` (at most 100) | No | Files to attach, at most 100. Total size is capped at 25 MB |
| `attachments[].path` | string | No | A file inside the folder the user set in EMAIL_MCP_ATTACHMENTS_DIR: its name, a path relative to that folder, or an absolute path inside it. Files anywhere else are refused, and path attachments are off when that variable is not set. |
| `attachments[].content` | string | No | Base64-encoded file content, used instead of path |
| `attachments[].filename` | string | No | File name shown to the recipient. Required with content; defaults to the file name of path |
| `attachments[].contentType` | string | No | MIME type. Inferred from the file extension when omitted |
| `signature` | boolean | No | Add the account's signature (default true). Gmail: the signature of the send-as address the mail goes out from, read from Gmail's settings, in Gmail's own markup above any quoted history; a body that already holds one is left alone. Outlook.com, iCloud and IMAP have no signature a client can read, so nothing is added there. The result's `signature` field says what happened |

**Returns:** `{ id, threadId?, signature }`. `signature` says what happened to the account signature: `added`, `already_present`, `disabled`, `none_configured`, `unsupported` or `skipped` (with a `reason`).

- **Every provider:** The reply stays in the original thread: `In-Reply-To` and `References` are set on every provider; Gmail also gets the thread id, Outlook replies through Graph's reply call. The subject gains `Re: ` once.
- **Gmail:** Adds the signature of the send-as address from Gmail's settings, above any quoted history, unless `signature: false` or the body already holds one.
- **Outlook:** No signature is added (Microsoft Graph has no signature API for Outlook.com); `signature.status` is `unsupported`.
- **iCloud:** No signature is added (the server keeps none); `signature.status` is `unsupported`.
- **IMAP:** No signature is added (the server keeps none); `signature.status` is `unsupported`.

## email_forward

Forward an email to new recipients. The original message's attachments are left out unless includeOriginalAttachments is true

**Changes:** Sends a copy of a message to new recipients.

**Providers:** Gmail, Outlook, iCloud and IMAP.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `accountId` | string | Yes | Account id from `email_list_accounts` |
| `emailId` | string | Yes | Message id from `email_search`, `email_get` or a list result |
| `to` | array of object `{ email, name? }` (at most 500) | Yes | Recipients |
| `cc` | array of object `{ email, name? }` (at most 500) | No | Cc recipients |
| `bcc` | array of object `{ email, name? }` (at most 500) | No | Bcc recipients |
| `body` | object `{ text?, html? }` | No | Message body: `text`, `html` or both |
| `attachments` | array of object `{ path?, content?, filename?, contentType? }` (at most 100) | No | Files to attach to the forward. Total size, together with forwarded original attachments, is capped at 25 MB |
| `attachments[].path` | string | No | A file inside the folder the user set in EMAIL_MCP_ATTACHMENTS_DIR: its name, a path relative to that folder, or an absolute path inside it. Files anywhere else are refused, and path attachments are off when that variable is not set. |
| `attachments[].content` | string | No | Base64-encoded file content, used instead of path |
| `attachments[].filename` | string | No | File name shown to the recipient. Required with content; defaults to the file name of path |
| `attachments[].contentType` | string | No | MIME type. Inferred from the file extension when omitted |
| `includeOriginalAttachments` | boolean | No | Also forward the original message's attachments (default false). Leave it off unless the user asked for the files to go along |
| `sourceFolder` | string | No | Source folder (required for IMAP/iCloud when email is not in INBOX) |
| `signature` | boolean | No | Add the account's signature (default true). Gmail: the signature of the send-as address the mail goes out from, read from Gmail's settings, in Gmail's own markup above any quoted history; a body that already holds one is left alone. Outlook.com, iCloud and IMAP have no signature a client can read, so nothing is added there. The result's `signature` field says what happened |

**Returns:** `{ id, threadId?, signature }`. `signature` says what happened to the account signature: `added`, `already_present`, `disabled`, `none_configured`, `unsupported` or `skipped` (with a `reason`).

- **Every provider:** The original's attachments go along only with `includeOriginalAttachments: true`; they count toward the 25 MB total with any added files.
- **Gmail:** Adds the signature of the send-as address from Gmail's settings, above any quoted history, unless `signature: false` or the body already holds one.
- **Outlook:** No signature is added (Microsoft Graph has no signature API for Outlook.com); `signature.status` is `unsupported`.
- **iCloud:** No signature is added (the server keeps none); `signature.status` is `unsupported`.
- **IMAP:** No signature is added (the server keeps none); `signature.status` is `unsupported`.

## email_draft_create

Create a new email draft. Pass inReplyToEmailId to save it as a reply in that message's thread

**Changes:** Creates a draft in the mailbox; sends nothing.

**Providers:** Gmail, Outlook, iCloud and IMAP.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `accountId` | string | Yes | Account id from `email_list_accounts` |
| `to` | array of object `{ email, name? }` (at most 500) | Yes | Recipients |
| `subject` | string | Yes | Subject |
| `body` | object `{ text?, html? }` | Yes | Message body: `text`, `html` or both |
| `attachments` | array of object `{ path?, content?, filename?, contentType? }` (at most 100) | No | Files to attach, at most 100. Total size is capped at 25 MB |
| `attachments[].path` | string | No | A file inside the folder the user set in EMAIL_MCP_ATTACHMENTS_DIR: its name, a path relative to that folder, or an absolute path inside it. Files anywhere else are refused, and path attachments are off when that variable is not set. |
| `attachments[].content` | string | No | Base64-encoded file content, used instead of path |
| `attachments[].filename` | string | No | File name shown to the recipient. Required with content; defaults to the file name of path |
| `attachments[].contentType` | string | No | MIME type. Inferred from the file extension when omitted |
| `inReplyToEmailId` | string | No | Id of the email this draft replies to. The draft joins that thread (Gmail threadId, Outlook createReply, In-Reply-To/References headers elsewhere) |
| `inReplyToSourceFolder` | string | No | Folder of the email named in inReplyToEmailId (required for IMAP/iCloud when that email is not in INBOX). The draft itself is saved to Drafts |
| `signature` | boolean | No | Add the account's signature (default true). Gmail: the signature of the send-as address the mail goes out from, read from Gmail's settings, in Gmail's own markup above any quoted history; a body that already holds one is left alone. Outlook.com, iCloud and IMAP have no signature a client can read, so nothing is added there. The result's `signature` field says what happened |

**Returns:** `{ id, signature }`. `signature` says what happened to the account signature: `added`, `already_present`, `disabled`, `none_configured`, `unsupported` or `skipped` (with a `reason`).

- **Gmail:** Adds the signature of the send-as address from Gmail's settings, above any quoted history, unless `signature: false` or the body already holds one.
- **Outlook:** No signature is added (Microsoft Graph has no signature API for Outlook.com); `signature.status` is `unsupported`.
- **iCloud:** No signature is added (the server keeps none); `signature.status` is `unsupported`.
- **IMAP:** No signature is added (the server keeps none); `signature.status` is `unsupported`.

## email_draft_update

Update an existing email draft in place (to/subject/body). A reply draft stays in its thread. On Gmail and Outlook the draft id is unchanged. On iCloud/generic IMAP there is no in-place update (the old draft is deleted and a new one appended), so the returned id is a NEW id and the old one no longer resolves; always use the id this call returns, not the one you passed in.

**Changes:** Replaces a draft's recipients, subject and body; sends nothing.

**Providers:** Gmail, Outlook, iCloud and IMAP.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `accountId` | string | Yes | Account id from `email_list_accounts` |
| `draftId` | string | Yes | Draft id from `email_draft_create`, `email_draft_update` or `email_draft_list` |
| `to` | array of object `{ email, name? }` (at most 500) | Yes | Recipients |
| `subject` | string | Yes | Subject |
| `body` | object `{ text?, html? }` | Yes | Message body: `text`, `html` or both |
| `attachments` | array of object `{ path?, content?, filename?, contentType? }` (at most 100) | No | Files to attach. When given, they replace the draft's current attachments; an empty list removes them all. When omitted, the draft keeps the files it has. |
| `attachments[].path` | string | No | A file inside the folder the user set in EMAIL_MCP_ATTACHMENTS_DIR: its name, a path relative to that folder, or an absolute path inside it. Files anywhere else are refused, and path attachments are off when that variable is not set. |
| `attachments[].content` | string | No | Base64-encoded file content, used instead of path |
| `attachments[].filename` | string | No | File name shown to the recipient. Required with content; defaults to the file name of path |
| `attachments[].contentType` | string | No | MIME type. Inferred from the file extension when omitted |
| `sourceFolder` | string | No | Source folder (required for IMAP/iCloud when the draft is not in the default Drafts folder) |
| `signature` | boolean | No | Add the account's signature (default true), as on email_draft_create. The body given here replaces the draft's body, so the signature is added to it once; a body that already holds one (passed back from the draft) is left alone, so repeated updates never stack a second one |

**Returns:** `{ id, signature }`. Always use the returned `id` from then on. `signature` says what happened to the account signature: `added`, `already_present`, `disabled`, `none_configured`, `unsupported` or `skipped` (with a `reason`).

- **Gmail:** Updated in place; the id stays the same.
- **Outlook:** Updated in place; the id stays the same.
- **iCloud:** There is no in-place update: the old draft is deleted and a new one saved, so the returned id is new and the old one no longer works.
- **IMAP:** There is no in-place update: the old draft is deleted and a new one saved, so the returned id is new and the old one no longer works.

## email_draft_list

List email drafts

**Changes:** Nothing.

**Providers:** Gmail, Outlook, iCloud and IMAP.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `accountId` | string | Yes | Account id from `email_list_accounts` |
| `limit` | number | No | Maximum number of drafts (default 20) |
| `offset` | number | No | Number of drafts to skip, for paging (default 0) |

**Returns:** An array of draft messages (see [the message object](./index#the-message-object)).
