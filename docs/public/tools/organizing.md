---
title: "Organizing"
description: "Move, copy between accounts, delete, mark, label and create folders: email_move, email_delete, email_mark, email_transfer, email_label, email_folder_create, email_get_labels, email_get_categories"
order: 4
type: documentation
---

# Organizing

Move, copy between accounts, delete, mark, label and create folders. This page is generated from the tool schemas the server sends to MCP clients (`npm run docs:tools`), so the parameters are exactly the ones the server declares. The [tool reference overview](./index) explains ids, errors and provider support.

## email_move

Move an email to a different folder

**Changes:** Moves one message to another folder.

**Providers:** Gmail, Outlook, iCloud and IMAP.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `accountId` | string | Yes | Account id from `email_list_accounts` |
| `emailId` | string | Yes | Message id from `email_search`, `email_get` or a list result |
| `targetFolder` | string | Yes | Destination folder name or id |
| `sourceFolder` | string | No | Source folder (required for IMAP/iCloud when email is not in INBOX) |

**Returns:** `{ success: true }`.

## email_delete

Delete an email (moves to trash by default, or permanently deletes)

**Changes:** Moves one message to the trash, or deletes it permanently.

**Providers:** Gmail, Outlook, iCloud and IMAP.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `accountId` | string | Yes | Account id from `email_list_accounts` |
| `emailId` | string | Yes | Message id from `email_search`, `email_get` or a list result |
| `permanent` | boolean | No | Delete permanently instead of moving to the trash |
| `sourceFolder` | string | No | Source folder (required for IMAP/iCloud when email is not in INBOX) |

**Returns:** `{ success: true }`.

- **Gmail:** `permanent: true` deletes at once, bypassing the trash. It fails when the account was set up with the Restricted scope.
- **Outlook:** Moves to Deleted Items; `permanent: true` deletes at once.
- **iCloud:** Moves to Trash. A message that is already in Trash is deleted permanently, even without `permanent`.
- **IMAP:** Moves to Trash. A message that is already in Trash is deleted permanently, even without `permanent`.

## email_mark

Mark an email as read/unread, starred, or flagged

**Changes:** Sets or clears the read, starred and flagged marks on one message.

**Providers:** Gmail, Outlook, iCloud and IMAP.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `accountId` | string | Yes | Account id from `email_list_accounts` |
| `emailId` | string | Yes | Message id from `email_search`, `email_get` or a list result |
| `read` | boolean | No | true marks read, false unread |
| `starred` | boolean | No | true stars, false unstars |
| `flagged` | boolean | No | true flags, false unflags |
| `sourceFolder` | string | No | Source folder (required for IMAP/iCloud when email is not in INBOX) |

**Returns:** `{ success: true }`.

## email_transfer

Move or copy emails BETWEEN accounts, preserving the original message intact (sender, date, threading) by transferring the raw MIME. Fetches each message from the source account and imports it into the target account. With deleteAfter=true the source copy is sent to trash only after a confirmed import, making this a safe cross-account move.

**Changes:** Copies messages into another account; with `deleteAfter`, moves the originals to the source account's trash.

**Providers:** Gmail, Outlook, iCloud and IMAP.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `sourceAccountId` | string | Yes | Account to read messages from |
| `targetAccountId` | string | Yes | Account to import messages into |
| `emailIds` | array of string (at least 1, at most 1,000) | Yes | Source email IDs to transfer |
| `targetFolder` | string | No | Destination folder/label in the target account (Gmail label id or name; IMAP/Outlook folder name). Defaults to INBOX. |
| `sourceFolder` | string | No | Source folder (required for IMAP/iCloud when emails are not in INBOX) |
| `deleteAfter` | boolean | No | Send the source copy to trash after a successful import. Default false (copy, leaving the original in place). |
| `markRead` | boolean | No | Mark imported messages as read in the target. Default: provider default (usually unread). |

**Returns:** `{ success: true, transferred, deleted, failedCount?, deleteFailedCount?, details: { transferred: [{ sourceId, targetId }], failed, deleted, deleteFailed } }`. A source message is only trashed after its import was confirmed.

- **Every provider:** The raw message is copied, so sender, date and threading headers stay intact. The target folder defaults to INBOX.

## email_label

Add or remove labels on an email (Gmail only)

**Changes:** Adds or removes labels on one message.

**Providers:** Gmail only. On Outlook and iCloud and IMAP the tool answers that it is not supported, and changes nothing.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `accountId` | string | Yes | Account id from `email_list_accounts` |
| `emailId` | string | Yes | Message id from `email_search`, `email_get` or a list result |
| `addLabels` | array of string (at most 100) | No | Label names or ids to add |
| `removeLabels` | array of string (at most 100) | No | Label names or ids to remove |

**Returns:** `{ success: true }`.

## email_folder_create

Create a new email folder

**Changes:** Creates a folder (a label on Gmail).

**Providers:** Gmail, Outlook, iCloud and IMAP.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `accountId` | string | Yes | Account id from `email_list_accounts` |
| `name` | string | Yes | Name |
| `parentPath` | string | No | Create the folder inside this folder |

**Returns:** `{ success: true, data: folder }`.

## email_get_labels

List all labels for an email account (Gmail only)

**Changes:** Nothing.

**Providers:** Gmail only. On Outlook and iCloud and IMAP the tool answers that it is not supported, and changes nothing.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `accountId` | string | Yes | Account id from `email_list_accounts` |

**Returns:** `{ success: true, data: [{ id, name, messageCount }] }`.

## email_get_categories

List all categories for an email account (Outlook only)

**Changes:** Nothing.

**Providers:** Outlook only. On Gmail and iCloud and IMAP the tool answers that it is not supported, and changes nothing.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `accountId` | string | Yes | Account id from `email_list_accounts` |

**Returns:** `{ success: true, data: [names] }`.
