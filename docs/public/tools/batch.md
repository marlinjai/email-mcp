---
title: "Batch operations"
description: "Delete, move, mark and label up to 1,000 messages in one call: email_batch_delete, email_batch_move, email_batch_mark, email_batch_label"
order: 5
type: documentation
---

# Batch operations

Delete, move, mark and label up to 1,000 messages in one call. This page is generated from the tool schemas the server sends to MCP clients (`npm run docs:tools`), so the parameters are exactly the ones the server declares. The [tool reference overview](./index) explains ids, errors and provider support.

## email_batch_delete

Delete multiple emails at once. Much faster than individual deletes.

**Changes:** Moves up to 1,000 messages to the trash, or deletes them permanently.

**Providers:** Gmail, Outlook, iCloud and IMAP.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `accountId` | string | Yes | Account id from `email_list_accounts` |
| `emailIds` | array of string (at least 1, at most 1,000) | Yes | Array of email IDs to delete |
| `permanent` | boolean | No | Permanently delete instead of moving to trash |
| `sourceFolder` | string | No | Source folder (required for IMAP/iCloud when emails are not in INBOX) |

**Returns:** `{ success: true, succeeded: [ids], failed: [{ id, error }] }`. One message failing does not stop the others.

- **Gmail:** One batch call. `permanent: true` fails under the Restricted scope.
- **Outlook:** Sent to Graph in batches of 20 requests.
- **iCloud:** Messages already in Trash are deleted permanently, even without `permanent`.
- **IMAP:** Messages already in Trash are deleted permanently, even without `permanent`.

## email_batch_move

Move multiple emails to a folder at once. Much faster than individual moves.

**Changes:** Moves up to 1,000 messages to another folder.

**Providers:** Gmail, Outlook, iCloud and IMAP.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `accountId` | string | Yes | Account id from `email_list_accounts` |
| `emailIds` | array of string (at least 1, at most 1,000) | Yes | Array of email IDs to move |
| `targetFolder` | string | Yes | Destination folder name or ID |
| `sourceFolder` | string | No | Source folder (required for IMAP/iCloud when emails are not in INBOX) |

**Returns:** `{ success: true, succeeded: [ids], failed: [{ id, error }] }`. One message failing does not stop the others.

## email_batch_mark

Mark multiple emails at once (read/unread, starred, flagged). Much faster than individual marks.

**Changes:** Sets or clears read, starred and flagged on up to 1,000 messages.

**Providers:** Gmail, Outlook, iCloud and IMAP.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `accountId` | string | Yes | Account id from `email_list_accounts` |
| `emailIds` | array of string (at least 1, at most 1,000) | Yes | Array of email IDs to mark |
| `read` | boolean | No | true marks read, false unread |
| `starred` | boolean | No | true stars, false unstars |
| `flagged` | boolean | No | true flags, false unflags |
| `sourceFolder` | string | No | Source folder (required for IMAP/iCloud when emails are not in INBOX) |

**Returns:** `{ success: true, succeeded: [ids], failed: [{ id, error }] }`. One message failing does not stop the others.

## email_batch_label

Add or remove labels on multiple emails at once (Gmail only). Much faster than individual email_label calls.

**Changes:** Adds or removes labels on up to 1,000 messages.

**Providers:** Gmail only. On Outlook and iCloud and IMAP the tool answers that it is not supported, and changes nothing.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `accountId` | string | Yes | Account id from `email_list_accounts` |
| `emailIds` | array of string (at least 1, at most 1,000) | Yes | Array of email IDs to label |
| `addLabels` | array of string (at most 100) | No | Label names or ids to add |
| `removeLabels` | array of string (at most 100) | No | Label names or ids to remove |

**Returns:** `{ success: true, succeeded: [ids], failed: [{ id, error }] }`. One message failing does not stop the others.
