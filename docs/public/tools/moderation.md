---
title: "Spam and block rules"
description: "Report spam and manage standing rules that stop future mail: email_report_spam, email_batch_report_spam, email_create_block_rule, email_list_block_rules, email_delete_block_rule"
order: 6
type: documentation
---

# Spam and block rules

Report spam and manage standing rules that stop future mail. This page is generated from the tool schemas the server sends to MCP clients (`npm run docs:tools`), so the parameters are exactly the ones the server declares. The [tool reference overview](./index) explains ids, errors and provider support.

## email_report_spam

Report an email as spam/junk. Gmail: applies the SPAM label and removes it from the inbox, the change Gmail's own "Report spam" button makes, which Gmail's filter learns from. Outlook: moves it to the Junk Email folder. iCloud and IMAP: moves it to the account's Junk folder. Unlike email_delete the message is kept, in the junk folder. Not an abuse report to the provider's security team.

**Changes:** Moves one message to spam or junk.

**Providers:** Gmail, Outlook, iCloud and IMAP.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `accountId` | string | Yes | Account id from `email_list_accounts` |
| `emailId` | string | Yes | Message id from `email_search`, `email_get` or a list result |
| `sourceFolder` | string | No | Source folder (required for IMAP/iCloud when email is not in INBOX) |

**Returns:** `{ success: true }`.

- **Gmail:** Applies the SPAM label and removes INBOX, the change Gmail's own "Report spam" button makes.
- **Outlook:** Moves the message to the Junk Email folder.
- **iCloud:** Moves the message to the Junk folder.
- **IMAP:** Moves the message to the folder the server marks as junk.

## email_batch_report_spam

Report multiple emails as spam/junk at once. Much faster than individual calls.

**Changes:** Moves up to 1,000 messages to spam or junk.

**Providers:** Gmail, Outlook, iCloud and IMAP.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `accountId` | string | Yes | Account id from `email_list_accounts` |
| `emailIds` | array of string (at least 1, at most 1,000) | Yes | Array of email IDs to report as spam |
| `sourceFolder` | string | No | Source folder (required for IMAP/iCloud when emails are not in INBOX) |

**Returns:** `{ success: true, succeeded: [ids], failed: [{ id, error }] }`. One message failing does not stop the others.

- **Every provider:** Each message is handled as by `email_report_spam`, one after the other.

## email_create_block_rule

Create a standing rule that intercepts future mail matching a pattern, before it reaches the inbox. Use headerContains (e.g. matching a Reply-To domain) to block a spam template family whose visible "From" domain rotates, because matching the rotating domain directly stops working within days. Not supported on iCloud/generic IMAP (no standard server-side rule mechanism exists across IMAP servers). Outlook requires the MailboxSettings.ReadWrite scope: accounts authenticated before this tool existed need to re-run the setup wizard once to re-consent.

**Changes:** Creates a standing rule in the mailbox that moves future matching mail to Trash (Deleted Items on Outlook) or files it away; nothing is deleted permanently.

**Providers:** Gmail and Outlook only. On iCloud and IMAP the tool answers that it is not supported, and changes nothing.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `accountId` | string | Yes | Account id from `email_list_accounts` |
| `matchType` | one of `senderDomain`, `senderAddress`, `subjectContains`, `headerContains` | Yes | senderDomain/senderAddress: match the From address. subjectContains: match the subject. headerContains: match any header's raw content, the right choice for a stable element (e.g. a Reply-To domain) when the From domain rotates. |
| `value` | string | Yes | The domain, address, or text to match |
| `action` | one of `delete`, `moveToJunk` | Yes | delete: moves matching mail to Trash on arrival (Deleted Items on Outlook), from where it can be restored. moveToJunk: on Outlook, files straight to the Junk Email folder; on Gmail, skips the inbox (archives), because Gmail's filter API cannot proactively apply the SPAM label, only its own classifier can, so this is the closest a standing rule can actually do there. |

**Returns:** `{ success: true, data: { id } }`.

- **Gmail:** A Gmail filter. `moveToJunk` archives (skips the inbox): Gmail's filter API cannot apply the SPAM label.
- **Outlook:** An inbox rule. `moveToJunk` files to Junk Email. Needs the MailboxSettings.ReadWrite permission: accounts set up before it was requested re-run the setup wizard once.

## email_list_block_rules

List the standing block rules on an account, for auditing or before deleting one.

**Changes:** Nothing.

**Providers:** Gmail and Outlook only. On iCloud and IMAP the tool answers that it is not supported, and changes nothing.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `accountId` | string | Yes | Account id from `email_list_accounts` |

**Returns:** `{ success: true, data: [{ id, matchType, value, action, createdAt }] }`.

## email_delete_block_rule

Delete a standing block rule. Use this to undo a rule that turned out to be too broad (e.g. it blocked a domain a real correspondent also uses).

**Changes:** Deletes a standing rule.

**Providers:** Gmail and Outlook only. On iCloud and IMAP the tool answers that it is not supported, and changes nothing.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `accountId` | string | Yes | Account id from `email_list_accounts` |
| `ruleId` | string | Yes | Rule id from the matching list tool |

**Returns:** `{ success: true }`.
