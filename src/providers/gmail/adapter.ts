import { Readable } from 'node:stream';
import { google } from 'googleapis';
import { OAuth2Client } from 'google-auth-library';
import type { gmail_v1 } from 'googleapis';
import type { EmailProvider, SendEmailParams } from '../provider.js';
import type {
  Email,
  Folder,
  Thread,
  SearchQuery,
  AttachmentMeta,
  AccountCredentials,
  ProviderTypeValue,
  BatchResult,
  BlockRuleInput,
  BlockRule,
  ForwardRuleInput,
  ForwardRule,
} from '../../models/types.js';
import { ProviderType } from '../../models/types.js';
import { mapGmailLabel, mapGmailMessage, buildGmailQuery, extractBody } from './mapper.js';
import { buildMimeMessage, fromAddress } from '../mime.js';

export class GmailAdapter implements EmailProvider {
  readonly providerType: ProviderTypeValue = ProviderType.Gmail;
  private gmail: gmail_v1.Gmail | null = null;
  private accountId: string = '';
  private email: string = '';
  private accountName: string = '';

  async connect(credentials: AccountCredentials): Promise<void> {
    if (!credentials.oauth) {
      throw new Error('Gmail adapter requires OAuth credentials');
    }
    this.accountId = credentials.id;
    this.email = credentials.email;
    this.accountName = credentials.name;

    const auth = new OAuth2Client();
    auth.setCredentials({
      access_token: credentials.oauth.access_token,
      refresh_token: credentials.oauth.refresh_token,
      expiry_date: credentials.oauth.expiry
        ? new Date(credentials.oauth.expiry).getTime()
        : undefined,
    });

    this.gmail = google.gmail({ version: 'v1', auth });
  }

  async disconnect(): Promise<void> {
    this.gmail = null;
  }

  async testConnection(): Promise<{ success: boolean; folderCount: number; error?: string }> {
    try {
      const folders = await this.listFolders();
      return { success: true, folderCount: folders.length };
    } catch (error: any) {
      return { success: false, folderCount: 0, error: error.message };
    }
  }

  private ensureConnected(): gmail_v1.Gmail {
    if (!this.gmail) throw new Error('Not connected');
    return this.gmail;
  }

  async listFolders(): Promise<Folder[]> {
    const gmail = this.ensureConnected();
    const res = await gmail.users.labels.list({ userId: 'me' });
    const labels = res.data.labels || [];
    return labels.map(mapGmailLabel);
  }

  async createFolder(name: string, parentPath?: string): Promise<Folder> {
    const gmail = this.ensureConnected();
    // Gmail has no real folder hierarchy — nesting is purely a `/`-delimited
    // label name (e.g. "Tech/Anthropic") that the UI renders as a tree.
    const fullName = parentPath ? `${parentPath}/${name}` : name;
    const res = await gmail.users.labels.create({
      userId: 'me',
      requestBody: { name: fullName },
    });
    return mapGmailLabel(res.data);
  }

  async search(query: SearchQuery): Promise<Email[]> {
    const gmail = this.ensureConnected();
    const q = buildGmailQuery(query);

    const limit = query.limit || 20;
    const offset = query.offset || 0;
    const needed = offset + limit;

    // Gmail's API has no numeric offset — only an opaque pageToken cursor.
    // To honor `offset`, page forward through the lightweight message-id list
    // until we have collected `offset + limit` ids, then take the window.
    // Only the final window incurs the expensive per-message `get`.
    const ids: string[] = [];
    let pageToken: string | undefined;
    do {
      const params: any = {
        userId: 'me',
        maxResults: Math.min(500, needed - ids.length),
      };
      if (q) params.q = q;
      if (query.folder) params.labelIds = [query.folder];
      if (pageToken) params.pageToken = pageToken;

      const res = await gmail.users.messages.list(params);
      for (const msg of res.data.messages || []) {
        if (msg.id) ids.push(msg.id);
      }
      pageToken = res.data.nextPageToken || undefined;
    } while (pageToken && ids.length < needed);

    const windowIds = ids.slice(offset, offset + limit);
    if (windowIds.length === 0) return [];

    // Fetch full message details for each result in the window
    const emails: Email[] = [];
    for (const id of windowIds) {
      const full = await gmail.users.messages.get({
        userId: 'me',
        id,
        format: 'full',
      });
      emails.push(mapGmailMessage(full.data, this.accountId));
    }

    return emails;
  }

  async getEmail(id: string): Promise<Email> {
    const gmail = this.ensureConnected();
    const res = await gmail.users.messages.get({
      userId: 'me',
      id,
      format: 'full',
    });
    return mapGmailMessage(res.data, this.accountId);
  }

  async getThread(threadId: string): Promise<Thread> {
    const gmail = this.ensureConnected();
    const res = await gmail.users.threads.get({
      userId: 'me',
      id: threadId,
      format: 'full',
    });

    const gmailMessages = res.data.messages || [];
    const messages = gmailMessages.map((msg: any) =>
      mapGmailMessage(msg, this.accountId),
    );

    // Collect unique participants
    const participantMap = new Map<string, { name?: string; email: string }>();
    for (const msg of messages) {
      participantMap.set(msg.from.email, msg.from);
      for (const to of msg.to) {
        participantMap.set(to.email, to);
      }
    }

    return {
      id: threadId,
      subject: messages[0]?.subject || '(no subject)',
      participants: Array.from(participantMap.values()),
      messageCount: messages.length,
      messages,
      lastMessageDate: messages[messages.length - 1]?.date || new Date().toISOString(),
    };
  }

  async getAttachment(
    emailId: string,
    attachmentId: string,
  ): Promise<{ data: Buffer; meta: AttachmentMeta }> {
    const gmail = this.ensureConnected();

    // Get the attachment data
    const res = await gmail.users.messages.attachments.get({
      userId: 'me',
      messageId: emailId,
      id: attachmentId,
    });

    // Get the email to find attachment metadata
    const email = await this.getEmail(emailId);
    const attachment = email.attachments.find((a) => a.id === attachmentId);

    return {
      data: Buffer.from(res.data.data || '', 'base64url'),
      meta: attachment || {
        id: attachmentId,
        filename: 'unknown',
        contentType: 'application/octet-stream',
        size: res.data.size || 0,
      },
    };
  }

  async sendEmail(params: SendEmailParams): Promise<{ id: string; threadId?: string }> {
    const gmail = this.ensureConnected();
    const raw = await this.buildRaw(params);

    const res = await gmail.users.messages.send({
      userId: 'me',
      requestBody: { raw, ...this.threadFor(params) },
    });

    return {
      id: res.data.id || '',
      threadId: res.data.threadId || undefined,
    };
  }

  async createDraft(params: SendEmailParams): Promise<{ id: string }> {
    const gmail = this.ensureConnected();
    const raw = await this.buildRaw(params);

    const res = await gmail.users.drafts.create({
      userId: 'me',
      requestBody: {
        message: { raw, ...this.threadFor(params) },
      },
    });

    return { id: res.data.id || '' };
  }

  /**
   * drafts.update replaces the whole message, so what the caller does not
   * name would be lost: a reply draft would fall out of its thread and a
   * draft's files would be dropped. So when the caller names no thread, the
   * thread and the reply headers of the stored draft are carried over, and
   * when the caller names no attachments, the stored draft's files are. A
   * given list (an empty one included) replaces the files.
   */
  async updateDraft(draftId: string, update: SendEmailParams): Promise<{ id: string }> {
    const gmail = this.ensureConnected();
    let params = update;
    const keepThread = update.threadId === undefined;
    const keepFiles = update.attachments === undefined;
    if (keepThread || keepFiles) {
      const existing = await gmail.users.drafts.get({
        userId: 'me',
        id: draftId,
        // 'metadata' is ids, labels and headers, no body (drafts.get has no
        // way to ask for single headers, so all of them come back). The parts
        // that list the files only come with 'full'.
        format: keepFiles ? 'full' : 'metadata',
      });
      const message = existing.data.message;
      if (keepThread) {
        const header = (name: string): string | undefined =>
          (message?.payload?.headers || []).find((h) => (h.name || '').toLowerCase() === name)?.value || undefined;
        const inReplyTo = update.inReplyTo ?? header('in-reply-to');
        const references = update.references ?? header('references')?.split(/\s+/).filter(Boolean);
        if (message?.threadId && inReplyTo) {
          params = { ...params, threadId: message.threadId, inReplyTo, references: references?.length ? references : [inReplyTo] };
        }
      }
      if (keepFiles && message?.id) {
        const stored = await this.storedAttachments(message.id, message.payload);
        if (stored.length) params = { ...params, attachments: stored };
      }
    }
    const raw = await this.buildRaw(params);

    const res = await gmail.users.drafts.update({
      userId: 'me',
      id: draftId,
      requestBody: {
        message: { raw, ...this.threadFor(params) },
      },
    });

    return { id: res.data.id || draftId };
  }

  /**
   * The signature Gmail's own editor would add: the one of the send-as
   * address the From header names (`this.email`, see buildRaw), or the
   * default send-as when that address is not listed. Read on every call, so
   * a signature changed in Gmail's settings applies to the next mail.
   */
  async getSignature(): Promise<{ sendAs: string; html: string | null }> {
    const entries = await this.sendAsList();
    const entry = this.ownSendAs(entries) || entries.find((e) => e.isDefault);
    if (!entry) throw new Error(`Gmail lists no send-as address for ${this.email}`);
    const html = (entry.signature || '').trim();
    return { sendAs: entry.sendAsEmail || this.email, html: html || null };
  }

  private async sendAsList(): Promise<gmail_v1.Schema$SendAs[]> {
    const gmail = this.ensureConnected();
    const res = await gmail.users.settings.sendAs.list({ userId: 'me' });
    return res.data.sendAs || [];
  }

  private ownSendAs(entries: gmail_v1.Schema$SendAs[]): gmail_v1.Schema$SendAs | undefined {
    const own = this.email.toLowerCase();
    return entries.find((e) => (e.sendAsEmail || '').toLowerCase() === own);
  }

  /**
   * The From header: the account's address with the display name Gmail
   * keeps for it as a send-as address. When the settings cannot be read the
   * mail still goes out, named after the account (see `fromAddress`); the
   * signature outcome in the tool result already reports that failure.
   */
  private async from() {
    let displayName: string | undefined;
    try {
      displayName = this.ownSendAs(await this.sendAsList())?.displayName || undefined;
    } catch {
      displayName = undefined;
    }
    return fromAddress(this.email, displayName, this.accountName);
  }

  async listDrafts(limit?: number, offset?: number): Promise<Email[]> {
    const gmail = this.ensureConnected();
    const wanted = limit || 20;
    const skip = offset || 0;
    const needed = skip + wanted;

    // Like search: drafts.list pages with an opaque pageToken, so collect the
    // ids up to offset + limit, then fetch only the requested window.
    const ids: string[] = [];
    let pageToken: string | undefined;
    do {
      const params: any = { userId: 'me', maxResults: Math.min(500, needed - ids.length) };
      if (pageToken) params.pageToken = pageToken;
      const res = await gmail.users.drafts.list(params);
      for (const draft of res.data.drafts || []) {
        if (draft.id) ids.push(draft.id);
      }
      pageToken = res.data.nextPageToken || undefined;
    } while (pageToken && ids.length < needed);

    const drafts = ids.slice(skip, needed).map((id) => ({ id }));
    const emails: Email[] = [];

    for (const draft of drafts) {
      const full = await gmail.users.drafts.get({
        userId: 'me',
        id: draft.id!,
        format: 'full',
      });
      if (full.data.message) {
        emails.push(mapGmailMessage(full.data.message, this.accountId));
      }
    }

    return emails;
  }

  async moveEmail(emailId: string, targetFolder: string, _sourceFolder?: string): Promise<void> {
    const gmail = this.ensureConnected();

    // Get current labels to determine source
    const email = await this.getEmail(emailId);
    const currentLabels = email.labels || [];

    // Remove folder-type labels, add target
    const systemFolderLabels = ['INBOX', 'SENT', 'TRASH', 'SPAM', 'DRAFT'];
    const removeLabelIds = currentLabels.filter((l) =>
      systemFolderLabels.includes(l),
    );

    await gmail.users.messages.modify({
      userId: 'me',
      id: emailId,
      requestBody: {
        addLabelIds: [targetFolder],
        removeLabelIds,
      },
    });
  }

  async deleteEmail(emailId: string, permanent?: boolean, _sourceFolder?: string): Promise<void> {
    const gmail = this.ensureConnected();

    if (permanent) {
      await gmail.users.messages.delete({ userId: 'me', id: emailId });
    } else {
      await gmail.users.messages.trash({ userId: 'me', id: emailId });
    }
  }

  async markEmail(
    emailId: string,
    flags: { read?: boolean; starred?: boolean; flagged?: boolean },
    _sourceFolder?: string,
  ): Promise<void> {
    const gmail = this.ensureConnected();
    const addLabelIds: string[] = [];
    const removeLabelIds: string[] = [];

    if (flags.read === true) removeLabelIds.push('UNREAD');
    if (flags.read === false) addLabelIds.push('UNREAD');
    if (flags.starred === true || flags.flagged === true) addLabelIds.push('STARRED');
    if (flags.starred === false || flags.flagged === false) removeLabelIds.push('STARRED');

    if (addLabelIds.length > 0 || removeLabelIds.length > 0) {
      await gmail.users.messages.modify({
        userId: 'me',
        id: emailId,
        requestBody: { addLabelIds, removeLabelIds },
      });
    }
  }

  async batchDelete(emailIds: string[], permanent?: boolean, _sourceFolder?: string): Promise<BatchResult> {
    const gmail = this.ensureConnected();
    const result: BatchResult = { succeeded: [], failed: [] };

    if (permanent) {
      // Gmail batchDelete permanently deletes
      try {
        await gmail.users.messages.batchDelete({
          userId: 'me',
          requestBody: { ids: emailIds },
        });
        result.succeeded = [...emailIds];
      } catch (error: any) {
        // If batch fails, try individually
        for (const id of emailIds) {
          try {
            await gmail.users.messages.delete({ userId: 'me', id });
            result.succeeded.push(id);
          } catch (e: any) {
            result.failed.push({ id, error: e.message });
          }
        }
      }
    } else {
      // Move to trash — no native batch, but batchModify can add TRASH label
      try {
        await gmail.users.messages.batchModify({
          userId: 'me',
          requestBody: {
            ids: emailIds,
            addLabelIds: ['TRASH'],
            removeLabelIds: ['INBOX'],
          },
        });
        result.succeeded = [...emailIds];
      } catch (error: any) {
        for (const id of emailIds) {
          try {
            await gmail.users.messages.trash({ userId: 'me', id });
            result.succeeded.push(id);
          } catch (e: any) {
            result.failed.push({ id, error: e.message });
          }
        }
      }
    }

    return result;
  }

  async batchMove(emailIds: string[], targetFolder: string, _sourceFolder?: string): Promise<BatchResult> {
    const gmail = this.ensureConnected();
    const result: BatchResult = { succeeded: [], failed: [] };

    const systemFolderLabels = ['INBOX', 'SENT', 'TRASH', 'SPAM', 'DRAFT'];
    // Determine which labels to remove (remove all system folder labels)
    const removeLabelIds = systemFolderLabels;

    try {
      await gmail.users.messages.batchModify({
        userId: 'me',
        requestBody: {
          ids: emailIds,
          addLabelIds: [targetFolder],
          removeLabelIds,
        },
      });
      result.succeeded = [...emailIds];
    } catch (error: any) {
      // Fallback to individual moves
      for (const id of emailIds) {
        try {
          await this.moveEmail(id, targetFolder);
          result.succeeded.push(id);
        } catch (e: any) {
          result.failed.push({ id, error: e.message });
        }
      }
    }

    return result;
  }

  async batchMark(emailIds: string[], flags: { read?: boolean; starred?: boolean; flagged?: boolean }, _sourceFolder?: string): Promise<BatchResult> {
    const gmail = this.ensureConnected();
    const result: BatchResult = { succeeded: [], failed: [] };

    const addLabelIds: string[] = [];
    const removeLabelIds: string[] = [];

    if (flags.read === true) removeLabelIds.push('UNREAD');
    if (flags.read === false) addLabelIds.push('UNREAD');
    if (flags.starred === true || flags.flagged === true) addLabelIds.push('STARRED');
    if (flags.starred === false || flags.flagged === false) removeLabelIds.push('STARRED');

    if (addLabelIds.length === 0 && removeLabelIds.length === 0) {
      result.succeeded = [...emailIds];
      return result;
    }

    try {
      await gmail.users.messages.batchModify({
        userId: 'me',
        requestBody: { ids: emailIds, addLabelIds, removeLabelIds },
      });
      result.succeeded = [...emailIds];
    } catch (error: any) {
      for (const id of emailIds) {
        try {
          await this.markEmail(id, flags);
          result.succeeded.push(id);
        } catch (e: any) {
          result.failed.push({ id, error: e.message });
        }
      }
    }

    return result;
  }

  async batchLabel(emailIds: string[], addLabels?: string[], removeLabels?: string[]): Promise<BatchResult> {
    const gmail = this.ensureConnected();
    const result: BatchResult = { succeeded: [], failed: [] };

    const addLabelIds = addLabels ?? [];
    const removeLabelIds = removeLabels ?? [];

    if (addLabelIds.length === 0 && removeLabelIds.length === 0) {
      result.succeeded = [...emailIds];
      return result;
    }

    try {
      await gmail.users.messages.batchModify({
        userId: 'me',
        requestBody: { ids: emailIds, addLabelIds, removeLabelIds },
      });
      result.succeeded = [...emailIds];
    } catch (error: any) {
      for (const id of emailIds) {
        try {
          if (addLabelIds.length > 0) await this.addLabels(id, addLabelIds);
          if (removeLabelIds.length > 0) await this.removeLabels(id, removeLabelIds);
          result.succeeded.push(id);
        } catch (e: any) {
          result.failed.push({ id, error: e.message });
        }
      }
    }

    return result;
  }

  async getRawMessage(emailId: string, _sourceFolder?: string): Promise<Buffer> {
    const gmail = this.ensureConnected();
    const res = await gmail.users.messages.get({
      userId: 'me',
      id: emailId,
      format: 'raw',
    });
    return Buffer.from(res.data.raw || '', 'base64url');
  }

  async appendRawMessage(
    raw: Buffer,
    targetFolder?: string,
    flags?: { read?: boolean; starred?: boolean },
  ): Promise<{ id: string }> {
    const gmail = this.ensureConnected();

    const labelIds: string[] = [];
    labelIds.push(targetFolder ? await this.resolveLabelId(targetFolder) : 'INBOX');
    if (flags?.read === false) labelIds.push('UNREAD');
    if (flags?.starred === true) labelIds.push('STARRED');

    const res = await gmail.users.messages.insert({
      userId: 'me',
      internalDateSource: 'dateHeader',
      requestBody: { labelIds },
      media: { mimeType: 'message/rfc822', body: Readable.from(raw) },
    });
    return { id: res.data.id || '' };
  }

  /** Resolve a Gmail label name or id to a label id (accepts either). */
  private async resolveLabelId(nameOrId: string): Promise<string> {
    const gmail = this.ensureConnected();
    const res = await gmail.users.labels.list({ userId: 'me' });
    const labels = res.data.labels || [];
    const byId = labels.find((l) => l.id === nameOrId);
    if (byId?.id) return byId.id;
    const byName = labels.find((l) => (l.name || '').toLowerCase() === nameOrId.toLowerCase());
    if (byName?.id) return byName.id;
    return nameOrId; // assume it is already a valid label id
  }

  async addLabels(emailId: string, labels: string[]): Promise<void> {
    const gmail = this.ensureConnected();
    await gmail.users.messages.modify({
      userId: 'me',
      id: emailId,
      requestBody: { addLabelIds: labels },
    });
  }

  async removeLabels(emailId: string, labels: string[]): Promise<void> {
    const gmail = this.ensureConnected();
    await gmail.users.messages.modify({
      userId: 'me',
      id: emailId,
      requestBody: { removeLabelIds: labels },
    });
  }

  async listLabels(): Promise<Array<{ id: string; name: string; messageCount: number }>> {
    const gmail = this.ensureConnected();
    const res = await gmail.users.labels.list({ userId: 'me' });
    const labels = res.data.labels || [];
    return labels.map((label: any) => ({
      id: label.id,
      name: label.name,
      messageCount: label.messagesTotal ?? 0,
    }));
  }

  /**
   * Trains Gmail's own spam filter — the same signal the "Report spam" UI
   * button sends (add SPAM, drop INBOX). Not an abuse report to Google.
   */
  async reportSpam(emailId: string, _sourceFolder?: string): Promise<void> {
    const gmail = this.ensureConnected();
    await gmail.users.messages.modify({
      userId: 'me',
      id: emailId,
      requestBody: { addLabelIds: ['SPAM'], removeLabelIds: ['INBOX'] },
    });
  }

  private filterCriteria(matchType: BlockRuleInput['matchType'], value: string): Record<string, unknown> {
    const criteria: Record<string, unknown> = {};

    switch (matchType) {
      case 'senderDomain':
        // Gmail's own filter UI represents "any sender at this domain" as
        // a From value starting with '@' — this is standard filter syntax,
        // not a documented API field, but it's what Gmail itself generates.
        criteria.from = `@${value}`;
        break;
      case 'senderAddress':
        criteria.from = value;
        break;
      case 'subjectContains':
        criteria.subject = value;
        break;
      case 'headerContains':
        // Gmail's filter API has no field for an arbitrary header (e.g.
        // Reply-To). `query` accepts full Gmail search syntax and Gmail
        // indexes most header content for search, so this is the closest
        // available match — a heuristic, not a guaranteed header match.
        criteria.query = value;
        break;
    }

    return criteria;
  }

  /** The reverse of filterCriteria, for listing. A best-effort reading of filters made elsewhere. */
  private readCriteria(criteria: any): { matchType: BlockRuleInput['matchType']; value: string } {
    if (typeof criteria?.from === 'string' && criteria.from.startsWith('@')) {
      return { matchType: 'senderDomain', value: criteria.from.slice(1) };
    }
    if (criteria?.from) return { matchType: 'senderAddress', value: criteria.from };
    if (criteria?.subject) return { matchType: 'subjectContains', value: criteria.subject };
    return { matchType: 'headerContains', value: criteria?.query || '' };
  }

  async createBlockRule(rule: BlockRuleInput): Promise<{ id: string }> {
    const gmail = this.ensureConnected();
    const criteria = this.filterCriteria(rule.matchType, rule.value);

    // Gmail's filter Action rejects SPAM in addLabelIds ("Invalid label
    // SPAM in AddLabelIds") — confirmed live, not just from docs. Only
    // Gmail's own classifier can proactively mark future mail as spam;
    // a filter can't. The closest a filter can actually do is skip the
    // inbox (archive), which is what Gmail's own "Skip the Inbox" filter
    // action does — reportSpam (direct message action, not a filter)
    // remains the only way to add the SPAM label programmatically.
    const action =
      rule.action === 'delete'
        ? { addLabelIds: ['TRASH'] }
        : { removeLabelIds: ['INBOX'] };

    const res = await gmail.users.settings.filters.create({
      userId: 'me',
      requestBody: { criteria, action },
    });

    return { id: res.data.id || '' };
  }

  async listBlockRules(): Promise<BlockRule[]> {
    const gmail = this.ensureConnected();
    const res = await gmail.users.settings.filters.list({ userId: 'me' });
    // A filter that forwards is a forward rule (listForwardRules), not a block rule.
    return (res.data.filter || []).filter((f: any) => !f.action?.forward).map((f: any): BlockRule => {
      const addLabelIds: string[] = f.action?.addLabelIds || [];
      return {
        id: f.id || '',
        ...this.readCriteria(f.criteria),
        action: addLabelIds.includes('TRASH') ? 'delete' : 'moveToJunk',
        createdAt: '', // Gmail's filter API does not expose a creation timestamp
      };
    });
  }

  async deleteBlockRule(ruleId: string): Promise<void> {
    const gmail = this.ensureConnected();
    await gmail.users.settings.filters.delete({ userId: 'me', id: ruleId });
  }

  /**
   * Gmail only forwards to an address the user has added and confirmed under
   * Settings, "Forwarding and POP/IMAP". Adding one through the API needs a
   * scope this app does not request (gmail.settings.sharing), so a missing or
   * unconfirmed address is answered with the manual step, before Gmail's own
   * less helpful error.
   */
  async createForwardRule(rule: ForwardRuleInput): Promise<{ id: string; alreadyExisted?: boolean }> {
    const gmail = this.ensureConnected();
    const target = rule.forwardTo.trim().toLowerCase();

    const addresses = await gmail.users.settings.forwardingAddresses.list({ userId: 'me' });
    const known = (addresses.data.forwardingAddresses || []).find(
      (a: any) => (a.forwardingEmail || '').toLowerCase() === target,
    );
    if (!known) {
      throw new Error(
        `${rule.forwardTo} is not a forwarding address of this Gmail account yet. Add it once in Gmail under Settings, "Forwarding and POP/IMAP", "Add a forwarding address", confirm the email Google sends to it, then run this again.`,
      );
    }
    if (known.verificationStatus !== 'accepted') {
      throw new Error(
        `${rule.forwardTo} was added to this Gmail account but not confirmed yet. Open the confirmation email Google sent to that address, confirm it, then run this again.`,
      );
    }

    const existing = (await this.listForwardRules()).find(
      (r) => r.matchType === rule.matchType
        && r.value.toLowerCase() === rule.value.toLowerCase()
        && r.forwardTo.toLowerCase() === target,
    );
    if (existing) return { id: existing.id, alreadyExisted: true };

    const action: Record<string, unknown> = { forward: known.forwardingEmail };
    if (!rule.keepInInbox) action.removeLabelIds = ['INBOX'];

    const res = await gmail.users.settings.filters.create({
      userId: 'me',
      requestBody: { criteria: this.filterCriteria(rule.matchType, rule.value), action },
    });

    return { id: res.data.id || '' };
  }

  /** Every filter that forwards, including ones made by hand in Gmail. */
  async listForwardRules(): Promise<ForwardRule[]> {
    const gmail = this.ensureConnected();
    const res = await gmail.users.settings.filters.list({ userId: 'me' });
    return (res.data.filter || []).filter((f: any) => f.action?.forward).map((f: any): ForwardRule => ({
      id: f.id || '',
      ...this.readCriteria(f.criteria),
      forwardTo: f.action.forward,
      keepInInbox: !(f.action.removeLabelIds || []).includes('INBOX'),
      createdAt: '', // Gmail's filter API does not expose a creation timestamp
    }));
  }

  async deleteForwardRule(ruleId: string): Promise<void> {
    const rules = await this.listForwardRules();
    if (!rules.some((r) => r.id === ruleId)) {
      throw new Error(`No forwarding rule with id ${ruleId} on this account. Use email_list_forward_rules to see the ids.`);
    }
    await this.deleteBlockRule(ruleId);
  }

  /**
   * Gmail files a message into an existing thread only when the threadId
   * comes with In-Reply-To and References headers and a subject (which has to
   * match the thread's; the reply tool builds "Re: <original subject>"). A
   * threadId without them is left out, and the message starts its own thread.
   */
  private threadFor(params: SendEmailParams): { threadId?: string } {
    const belongs = params.threadId && params.inReplyTo && params.references?.length && params.subject.trim();
    return belongs ? { threadId: params.threadId } : {};
  }

  /**
   * The files of a stored message, with their bytes: every part that has a
   * file name, at any depth. Large files are referenced by an attachment id
   * and fetched; small ones can come inline in the part. A fetch that fails
   * is not swallowed: a draft update built on it would drop that file.
   */
  private async storedAttachments(
    messageId: string,
    payload: gmail_v1.Schema$MessagePart | undefined,
  ): Promise<NonNullable<SendEmailParams['attachments']>> {
    const gmail = this.ensureConnected();
    const files: NonNullable<SendEmailParams['attachments']> = [];
    const html = (extractBody(payload).html || '').toLowerCase();
    const visit = async (part: gmail_v1.Schema$MessagePart | undefined): Promise<void> => {
      if (!part) return;
      // An image the HTML body embeds (inline, addressed by Content-ID and
      // referenced as cid: in the old HTML) belongs to the old body, which the
      // update replaces. It is not a file. An inline part the HTML does not
      // reference is a file another client attached, so it is kept.
      const partHeader = (name: string) =>
        (part.headers || []).find((h) => (h.name || '').toLowerCase() === name)?.value || '';
      const contentId = partHeader('content-id').trim().replace(/^<|>$/g, '').toLowerCase();
      const embedded =
        /^\s*inline/i.test(partHeader('content-disposition')) && contentId !== '' && html.includes(`cid:${contentId}`);
      if (part.filename && !embedded) {
        let data = part.body?.data;
        if (!data && part.body?.attachmentId) {
          const res = await gmail.users.messages.attachments.get({ userId: 'me', messageId, id: part.body.attachmentId });
          data = res.data.data;
        }
        if (data === undefined || data === null) {
          throw new Error(`Could not read the draft's attachment ${part.filename}; the draft was not changed.`);
        }
        files.push({
          filename: part.filename,
          content: Buffer.from(data, 'base64url'),
          contentType: part.mimeType || 'application/octet-stream',
        });
      }
      for (const child of part.parts || []) await visit(child);
    };
    await visit(payload);
    return files;
  }

  /**
   * Builds the base64url `raw` payload Gmail expects for send, draft create and
   * draft update: a full MIME message with a text part, an HTML part when one
   * was given (or a text part derived from HTML-only input), encoded headers
   * and any attachments. See `buildMimeMessage`.
   */
  private async buildRaw(params: SendEmailParams): Promise<string> {
    const message = await buildMimeMessage(await this.from(), params);
    return message.toString('base64url');
  }
}
