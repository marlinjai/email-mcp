/**
 * What the tool reference says about each tool beyond its schema: the group it
 * is listed under, what it can change, which provider methods it needs, what it
 * returns, and provider-specific notes. Read by scripts/docs/tool-reference.ts;
 * tests/docs-reference.test.ts fails when a registered tool has no entry here,
 * when `readOnly` disagrees with the README's read-only deny list, or when
 * `requires` disagrees with the tool's own "not supported" check.
 */

export type Provider = 'gmail' | 'outlook' | 'icloud' | 'imap';

export const PROVIDERS: Provider[] = ['gmail', 'outlook', 'icloud', 'imap'];

export const PROVIDER_NAMES: Record<Provider, string> = {
  gmail: 'Gmail',
  outlook: 'Outlook',
  icloud: 'iCloud',
  imap: 'IMAP',
};

export interface ToolGroup {
  slug: string;
  title: string;
  description: string;
}

export const GROUPS: ToolGroup[] = [
  { slug: 'accounts', title: 'Accounts', description: 'List, add, remove and test the mailboxes email-mcp is connected to' },
  { slug: 'reading', title: 'Reading and searching', description: 'Folders, search, single messages, threads and attachments' },
  { slug: 'sending', title: 'Sending and drafts', description: 'Send, reply, forward, and create, update and list drafts' },
  { slug: 'organizing', title: 'Organizing', description: 'Move, copy between accounts, delete, mark, label and create folders' },
  { slug: 'batch', title: 'Batch operations', description: 'Delete, move, mark and label up to 1,000 messages in one call' },
  { slug: 'moderation', title: 'Spam and block rules', description: 'Report spam and manage standing rules that stop future mail' },
  { slug: 'forwarding', title: 'Forwarding rules', description: 'Standing rules that forward future mail to an address you allow' },
];

export interface ToolMeta {
  group: string;
  /** True when the tool changes nothing in a mailbox or in email-mcp's account list. */
  readOnly: boolean;
  /** What the tool can change, in a few words. */
  changes: string;
  /** Optional provider methods the tool needs; a provider without them answers "not supported". */
  requires?: string[];
  /** Restricts support to these providers regardless of methods (email_add_account). */
  only?: Provider[];
  /** What a successful call returns. */
  returns: string;
  /** Provider-specific behaviour worth knowing. */
  notes?: Partial<Record<Provider | 'all', string>>;
}

const BATCH_RESULT =
  '`{ success: true, succeeded: [ids], failed: [{ id, error }] }`. One message failing does not stop the others.';

const SIGNATURE_RESULT =
  '`signature` says what happened to the account signature: `added`, `already_present`, `disabled`, `none_configured`, `unsupported` or `skipped` (with a `reason`).';

const SIGNATURE_NOTES = {
  gmail: 'Adds the signature of the send-as address from Gmail\'s settings, above any quoted history, unless `signature: false` or the body already holds one.',
  outlook: 'No signature is added (Microsoft Graph has no signature API for Outlook.com); `signature.status` is `unsupported`.',
  icloud: 'No signature is added (the server keeps none); `signature.status` is `unsupported`.',
  imap: 'No signature is added (the server keeps none); `signature.status` is `unsupported`.',
};

export const TOOL_META: Record<string, ToolMeta> = {
  // --- accounts ---
  email_list_accounts: {
    group: 'accounts',
    readOnly: true,
    changes: 'Nothing',
    returns: 'An array of accounts: `{ id, name, provider, email, connected }`. `id` is the `accountId` every other tool takes.',
  },
  email_add_account: {
    group: 'accounts',
    readOnly: false,
    changes: 'Adds an account to email-mcp\'s encrypted credential store on this computer',
    only: ['icloud', 'imap'],
    returns: '`{ success: true, accountId }`. The account is saved only when the connection to its server succeeds; a mailbox that is already configured is refused with its `accountId`.',
    notes: {
      gmail: 'Not added here: Gmail needs the browser sign-in of the setup wizard.',
      outlook: 'Not added here: Outlook needs the browser sign-in of the setup wizard.',
      icloud: '`provider`, `name`, `email` and an app-specific `password` are enough; the iCloud servers are filled in.',
      imap: '`host` and `port` are required. SMTP defaults to the IMAP host with `imap` replaced by `smtp`, port 587.',
    },
  },
  email_remove_account: {
    group: 'accounts',
    readOnly: false,
    changes: 'Deletes the account\'s stored credentials; revokes the Google grant (Gmail); removes Outlook tokens from the local token cache',
    returns: '`{ success: true, accountId, provider, email, revocation: { status, detail }, tokenCache? }`. `revocation.status` is `revoked`, `failed`, `local_only` or `not_applicable`. The local removal happens first and does not depend on the network.',
    notes: {
      gmail: 'Revokes the grant at Google. `failed` means it is removed locally but still listed at myaccount.google.com/permissions.',
      outlook: 'Microsoft has no endpoint to revoke a personal account\'s refresh token (`local_only`); remove email-mcp at account.live.com/consent/Manage to cancel it at once.',
      icloud: 'The app-specific password stays valid at Apple until you delete it there.',
      imap: 'The password stays valid at your provider.',
    },
  },
  email_test_account: {
    group: 'accounts',
    readOnly: true,
    changes: 'Nothing',
    returns: '`{ success, folderCount, error? }`.',
  },

  // --- reading ---
  email_list_folders: {
    group: 'reading',
    readOnly: true,
    changes: 'Nothing',
    returns: 'An array of folders: `{ id, name, path, type?, unreadCount?, totalCount?, children? }`. `type` is one of `inbox`, `sent`, `drafts`, `trash`, `spam`, `archive`, `other`.',
    notes: { gmail: 'Gmail labels are listed as folders.' },
  },
  email_search: {
    group: 'reading',
    readOnly: true,
    changes: 'Nothing',
    returns: 'An array of messages (see [the message object](./index#the-message-object)), newest first. Bodies are left out unless `returnBody` is `true`.',
    notes: {
      icloud: 'Searches one folder: `folder`, or INBOX when omitted.',
      imap: 'Searches one folder: `folder`, or INBOX when omitted.',
    },
  },
  email_get: {
    group: 'reading',
    readOnly: true,
    changes: 'Nothing',
    returns: 'One message with its body, headers and attachment list (see [the message object](./index#the-message-object)).',
    notes: {
      icloud: 'Pass `sourceFolder` for a message outside INBOX: message ids are only unique within one folder.',
      imap: 'Pass `sourceFolder` for a message outside INBOX: message ids are only unique within one folder.',
    },
  },
  email_get_thread: {
    group: 'reading',
    readOnly: true,
    changes: 'Nothing',
    returns: '`{ id, subject, participants, messageCount, messages, lastMessageDate }`.',
    notes: {
      icloud: 'The thread is searched in one folder: `sourceFolder`, or INBOX.',
      imap: 'The thread is searched in one folder: `sourceFolder`, or INBOX.',
    },
  },
  email_get_attachment: {
    group: 'reading',
    readOnly: true,
    changes: 'Nothing',
    returns: '`{ data, meta: { id, filename, contentType, size } }`, `data` base64-encoded. For large files prefer `email_save_attachment`, which keeps the bytes out of the conversation.',
  },
  email_save_attachment: {
    group: 'reading',
    readOnly: true,
    changes: 'Writes one file on this computer, inside the downloads folder (`~/.email-mcp/downloads` or `EMAIL_MCP_DOWNLOADS_DIR`); nothing in the mailbox',
    returns: '`{ path, bytes, filename, mimeType }`. A path that resolves outside the downloads folder is refused. The file is written owner-only (mode 0600).',
  },

  // --- sending ---
  email_send: {
    group: 'sending',
    readOnly: false,
    changes: 'Sends mail to the recipients',
    returns: `\`{ id, threadId?, signature }\`. ${SIGNATURE_RESULT}`,
    notes: { ...SIGNATURE_NOTES, outlook: `${SIGNATURE_NOTES.outlook} Each attachment must be under 3 MB and the whole request under 4 MB once base64-encoded.` },
  },
  email_reply: {
    group: 'sending',
    readOnly: false,
    changes: 'Sends mail: to the original sender (with `replyAll`, everyone on the original), plus any address given in `to`, `cc`, `bcc` or `additionalRecipients`, so a reply can reach anyone `email_send` can',
    returns: `\`{ id, threadId?, signature }\`. ${SIGNATURE_RESULT}`,
    notes: {
      all: 'The reply stays in the original thread: `In-Reply-To` and `References` are set on every provider; Gmail also gets the thread id, Outlook replies through Graph\'s reply call. The subject gains `Re: ` once.',
      ...SIGNATURE_NOTES,
    },
  },
  email_forward: {
    group: 'sending',
    readOnly: false,
    changes: 'Sends a copy of a message to new recipients',
    returns: `\`{ id, threadId?, signature }\`. ${SIGNATURE_RESULT}`,
    notes: {
      all: 'The original\'s attachments go along only with `includeOriginalAttachments: true`; they count toward the 25 MB total with any added files.',
      ...SIGNATURE_NOTES,
    },
  },
  email_draft_create: {
    group: 'sending',
    readOnly: false,
    changes: 'Creates a draft in the mailbox; sends nothing',
    returns: `\`{ id, signature }\`. ${SIGNATURE_RESULT}`,
    notes: SIGNATURE_NOTES,
  },
  email_draft_update: {
    group: 'sending',
    readOnly: false,
    changes: 'Replaces a draft\'s recipients, subject and body; sends nothing',
    returns: `\`{ id, signature }\`. Always use the returned \`id\` from then on. ${SIGNATURE_RESULT}`,
    notes: {
      gmail: 'Updated in place; the id stays the same.',
      outlook: 'Updated in place; the id stays the same.',
      icloud: 'There is no in-place update: the old draft is deleted and a new one saved, so the returned id is new and the old one no longer works.',
      imap: 'There is no in-place update: the old draft is deleted and a new one saved, so the returned id is new and the old one no longer works.',
    },
  },
  email_draft_list: {
    group: 'sending',
    readOnly: true,
    changes: 'Nothing',
    returns: 'An array of draft messages (see [the message object](./index#the-message-object)).',
  },

  // --- organizing ---
  email_move: {
    group: 'organizing',
    readOnly: false,
    changes: 'Moves one message to another folder',
    returns: '`{ success: true }`.',
  },
  email_transfer: {
    group: 'organizing',
    readOnly: false,
    changes: 'Copies messages into another account; with `deleteAfter`, moves the originals to the source account\'s trash',
    requires: ['getRawMessage', 'appendRawMessage'],
    returns: '`{ success: true, transferred, deleted, failedCount?, deleteFailedCount?, details: { transferred: [{ sourceId, targetId }], failed, deleted, deleteFailed } }`. A source message is only trashed after its import was confirmed.',
    notes: { all: 'The raw message is copied, so sender, date and threading headers stay intact. The target folder defaults to INBOX.' },
  },
  email_delete: {
    group: 'organizing',
    readOnly: false,
    changes: 'Moves one message to the trash, or deletes it permanently',
    returns: '`{ success: true }`.',
    notes: {
      gmail: '`permanent: true` deletes at once, bypassing the trash. It fails when the account was set up with the Restricted scope.',
      outlook: 'Moves to Deleted Items; `permanent: true` deletes at once.',
      icloud: 'Moves to Trash. A message that is already in Trash is deleted permanently, even without `permanent`.',
      imap: 'Moves to Trash. A message that is already in Trash is deleted permanently, even without `permanent`.',
    },
  },
  email_mark: {
    group: 'organizing',
    readOnly: false,
    changes: 'Sets or clears the read, starred and flagged marks on one message',
    returns: '`{ success: true }`.',
  },
  email_label: {
    group: 'organizing',
    readOnly: false,
    changes: 'Adds or removes labels on one message',
    requires: ['addLabels', 'removeLabels'],
    returns: '`{ success: true }`.',
  },
  email_folder_create: {
    group: 'organizing',
    readOnly: false,
    changes: 'Creates a folder (a label on Gmail)',
    returns: '`{ success: true, data: folder }`.',
  },
  email_get_labels: {
    group: 'organizing',
    readOnly: true,
    changes: 'Nothing',
    requires: ['listLabels'],
    returns: '`{ success: true, data: [{ id, name, messageCount }] }`.',
  },
  email_get_categories: {
    group: 'organizing',
    readOnly: true,
    changes: 'Nothing',
    requires: ['getCategories'],
    returns: '`{ success: true, data: [names] }`.',
  },

  // --- batch ---
  email_batch_delete: {
    group: 'batch',
    readOnly: false,
    changes: 'Moves up to 1,000 messages to the trash, or deletes them permanently',
    returns: BATCH_RESULT,
    notes: {
      gmail: 'One batch call. `permanent: true` fails under the Restricted scope.',
      outlook: 'Sent to Graph in batches of 20 requests.',
      icloud: 'Messages already in Trash are deleted permanently, even without `permanent`.',
      imap: 'Messages already in Trash are deleted permanently, even without `permanent`.',
    },
  },
  email_batch_move: {
    group: 'batch',
    readOnly: false,
    changes: 'Moves up to 1,000 messages to another folder',
    returns: BATCH_RESULT,
  },
  email_batch_mark: {
    group: 'batch',
    readOnly: false,
    changes: 'Sets or clears read, starred and flagged on up to 1,000 messages',
    returns: BATCH_RESULT,
  },
  email_batch_label: {
    group: 'batch',
    readOnly: false,
    changes: 'Adds or removes labels on up to 1,000 messages',
    requires: ['addLabels', 'removeLabels'],
    returns: BATCH_RESULT,
  },

  // --- moderation ---
  email_report_spam: {
    group: 'moderation',
    readOnly: false,
    changes: 'Moves one message to spam or junk',
    requires: ['reportSpam'],
    returns: '`{ success: true }`.',
    notes: {
      gmail: 'Applies the SPAM label and removes INBOX, the change Gmail\'s own "Report spam" button makes.',
      outlook: 'Moves the message to the Junk Email folder.',
      icloud: 'Moves the message to the Junk folder.',
      imap: 'Moves the message to the folder the server marks as junk.',
    },
  },
  email_batch_report_spam: {
    group: 'moderation',
    readOnly: false,
    changes: 'Moves up to 1,000 messages to spam or junk',
    requires: ['reportSpam'],
    returns: BATCH_RESULT,
    notes: { all: 'Each message is handled as by `email_report_spam`, one after the other.' },
  },
  email_create_block_rule: {
    group: 'moderation',
    readOnly: false,
    changes: 'Creates a standing rule in the mailbox that moves future matching mail to Trash (Deleted Items on Outlook) or files it away; nothing is deleted permanently',
    requires: ['createBlockRule'],
    returns: '`{ success: true, data: { id } }`.',
    notes: {
      gmail: 'A Gmail filter. `moveToJunk` archives (skips the inbox): Gmail\'s filter API cannot apply the SPAM label.',
      outlook: 'An inbox rule. `moveToJunk` files to Junk Email. Needs the MailboxSettings.ReadWrite permission: accounts set up before it was requested re-run the setup wizard once.',
    },
  },
  email_list_block_rules: {
    group: 'moderation',
    readOnly: true,
    changes: 'Nothing',
    requires: ['listBlockRules'],
    returns: '`{ success: true, data: [{ id, matchType, value, action, createdAt }] }`.',
  },
  email_delete_block_rule: {
    group: 'moderation',
    readOnly: false,
    changes: 'Deletes a standing rule',
    requires: ['deleteBlockRule'],
    returns: '`{ success: true }`.',
  },

  // --- forwarding ---
  email_create_forward_rule: {
    group: 'forwarding',
    readOnly: false,
    changes: 'Creates a standing rule that sends copies of future matching mail to another address',
    requires: ['createForwardRule'],
    returns: '`{ success: true, data: { id, alreadyExisted } }`. The same rule created twice returns the existing one with `alreadyExisted: true`.',
    notes: {
      all: 'Refused unless `forwardTo` is listed in `EMAIL_MCP_FORWARD_ALLOWLIST`, which only you can set (see [Limit what the assistant can do](../guides/permissions)). With the variable unset, forwarding is off.',
      gmail: 'The target must also be a forwarding address you added and confirmed in Gmail\'s settings ("Forwarding and POP/IMAP").',
      outlook: 'Needs the MailboxSettings.ReadWrite permission: accounts set up before it was requested re-run the setup wizard once.',
    },
  },
  email_list_forward_rules: {
    group: 'forwarding',
    readOnly: true,
    changes: 'Nothing',
    requires: ['listForwardRules'],
    returns: '`{ success: true, data: [{ id, matchType, value, forwardTo, keepInInbox, createdAt }], allowedTargets }`. Includes rules made by hand in Gmail or Outlook.',
  },
  email_delete_forward_rule: {
    group: 'forwarding',
    readOnly: false,
    changes: 'Deletes a standing forwarding rule',
    requires: ['deleteForwardRule'],
    returns: '`{ success: true }`. Needs no allowlist entry: stopping a forward is always allowed.',
  },
};

/** Descriptions for parameters whose schema carries none. */
export const PARAM_FALLBACKS: Record<string, string> = {
  accountId: 'Account id from `email_list_accounts`',
  emailId: 'Message id from `email_search`, `email_get` or a list result',
  threadId: 'Thread id from a message\'s `threadId`',
  attachmentId: 'Attachment id from a message\'s `attachments` list',
  draftId: 'Draft id from `email_draft_create`, `email_draft_update` or `email_draft_list`',
  ruleId: 'Rule id from the matching list tool',
  folder: 'Folder to search (default INBOX on iCloud and IMAP)',
  from: 'Sender address or part of it',
  to: 'Recipients',
  cc: 'Cc recipients',
  bcc: 'Bcc recipients',
  subject: 'Subject',
  body: 'Message body: `text`, `html` or both',
  unreadOnly: 'Only unread messages',
  starredOnly: 'Only starred or flagged messages',
  hasAttachment: 'Only messages with attachments',
  read: 'true marks read, false unread',
  starred: 'true stars, false unstars',
  flagged: 'true flags, false unflags',
  permanent: 'Delete permanently instead of moving to the trash',
  targetFolder: 'Destination folder name or id',
  name: 'Name',
  parentPath: 'Create the folder inside this folder',
  replyAll: 'Reply to the sender and every To and Cc recipient except yourself',
  addLabels: 'Label names or ids to add',
  removeLabels: 'Label names or ids to remove',
  provider: '"imap" or "icloud"',
};
