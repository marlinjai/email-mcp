import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock data defined in vi.hoisted so vi.mock factories can reference it
const mockLabels = [
  { id: 'INBOX', name: 'INBOX', type: 'system', messagesTotal: 100, messagesUnread: 5 },
  { id: 'SENT', name: 'SENT', type: 'system', messagesTotal: 50, messagesUnread: 0 },
  { id: 'DRAFT', name: 'DRAFT', type: 'system', messagesTotal: 3, messagesUnread: 0 },
  { id: 'TRASH', name: 'TRASH', type: 'system', messagesTotal: 10, messagesUnread: 0 },
  { id: 'SPAM', name: 'SPAM', type: 'system', messagesTotal: 8, messagesUnread: 8 },
  { id: 'Label_1', name: 'Work', type: 'user', messagesTotal: 20, messagesUnread: 2 },
];

const mockMessageMetadata = {
  id: 'msg-123',
  threadId: 'thread-456',
  labelIds: ['INBOX', 'UNREAD'],
  snippet: 'Hello, this is a test email...',
  internalDate: '1700000000000',
  payload: {
    headers: [
      { name: 'From', value: 'Alice <alice@example.com>' },
      { name: 'To', value: 'Bob <bob@example.com>' },
      { name: 'Cc', value: 'Carol <carol@example.com>' },
      { name: 'Subject', value: 'Test Email' },
      { name: 'Date', value: 'Tue, 14 Nov 2023 22:13:20 +0000' },
      { name: 'Message-ID', value: '<msg-123@example.com>' },
    ],
    mimeType: 'multipart/alternative',
    parts: [
      {
        mimeType: 'text/plain',
        body: {
          data: Buffer.from('Hello, this is a test email.').toString('base64url'),
          size: 27,
        },
      },
      {
        mimeType: 'text/html',
        body: {
          data: Buffer.from('<p>Hello, this is a test email.</p>').toString('base64url'),
          size: 34,
        },
      },
    ],
  },
};

const mockMessageWithAttachment = {
  id: 'msg-att-1',
  threadId: 'thread-att-1',
  labelIds: ['INBOX'],
  snippet: 'See attached.',
  internalDate: '1700000000000',
  payload: {
    headers: [
      { name: 'From', value: 'alice@example.com' },
      { name: 'To', value: 'bob@example.com' },
      { name: 'Subject', value: 'With Attachment' },
      { name: 'Date', value: 'Tue, 14 Nov 2023 22:13:20 +0000' },
    ],
    mimeType: 'multipart/mixed',
    parts: [
      {
        mimeType: 'text/plain',
        body: { data: Buffer.from('See attached.').toString('base64url'), size: 13 },
      },
      {
        mimeType: 'application/pdf',
        filename: 'report.pdf',
        body: { attachmentId: 'att-001', size: 1024 },
      },
    ],
  },
};

const mockThread = {
  id: 'thread-456',
  messages: [
    mockMessageMetadata,
    {
      ...mockMessageMetadata,
      id: 'msg-789',
      payload: {
        ...mockMessageMetadata.payload,
        headers: [
          { name: 'From', value: 'Bob <bob@example.com>' },
          { name: 'To', value: 'Alice <alice@example.com>' },
          { name: 'Subject', value: 'Re: Test Email' },
          { name: 'Date', value: 'Wed, 15 Nov 2023 10:00:00 +0000' },
        ],
      },
    },
  ],
};

// Mock functions — declared at top level so vi.mock factories can use them
const mockLabelsList = vi.fn();
const mockLabelsCreate = vi.fn();
const mockMessagesList = vi.fn();
const mockMessagesGet = vi.fn();
const mockMessagesSend = vi.fn();
const mockMessagesTrash = vi.fn();
const mockMessagesDelete = vi.fn();
const mockMessagesModify = vi.fn();
const mockMessagesBatchModify = vi.fn();
const mockMessagesInsert = vi.fn();
const mockAttachmentsGet = vi.fn();
const mockThreadsGet = vi.fn();
const mockDraftsCreate = vi.fn();
const mockDraftsUpdate = vi.fn();
const mockDraftsList = vi.fn();
const mockDraftsGet = vi.fn();
const mockFiltersCreate = vi.fn();
const mockFiltersList = vi.fn();
const mockFiltersDelete = vi.fn();
const mockForwardingAddressesList = vi.fn();
const mockSendAsList = vi.fn();

// Mock googleapis
vi.mock('googleapis', () => ({
  google: {
    gmail: () => ({
      users: {
        labels: { list: mockLabelsList, create: mockLabelsCreate },
        messages: {
          list: mockMessagesList,
          get: mockMessagesGet,
          send: mockMessagesSend,
          trash: mockMessagesTrash,
          delete: mockMessagesDelete,
          modify: mockMessagesModify,
          batchModify: mockMessagesBatchModify,
          insert: mockMessagesInsert,
          attachments: { get: mockAttachmentsGet },
        },
        threads: { get: mockThreadsGet },
        drafts: { create: mockDraftsCreate, update: mockDraftsUpdate, list: mockDraftsList, get: mockDraftsGet },
        settings: {
          filters: { create: mockFiltersCreate, list: mockFiltersList, delete: mockFiltersDelete },
          forwardingAddresses: { list: mockForwardingAddressesList },
          sendAs: { list: mockSendAsList },
        },
      },
    }),
  },
}));

// Mock google-auth-library
vi.mock('google-auth-library', () => {
  class MockOAuth2Client {
    credentials: Record<string, any> = {};
    setCredentials(creds: any) {
      this.credentials = creds;
    }
  }
  return { OAuth2Client: MockOAuth2Client };
});

import { simpleParser } from 'mailparser';
import { GmailAdapter } from '../../src/providers/gmail/adapter.js';
import { ProviderType } from '../../src/models/types.js';
import type { AccountCredentials } from '../../src/models/types.js';

const testCredentials: AccountCredentials = {
  id: 'gmail-test-1',
  name: 'Test Gmail',
  provider: 'gmail',
  email: 'test@gmail.com',
  oauth: {
    access_token: 'mock-access-token',
    refresh_token: 'mock-refresh-token',
    expiry: '2030-12-31T00:00:00Z',
  },
};

function resetMocks() {
  mockLabelsList.mockResolvedValue({ data: { labels: mockLabels } });
  mockLabelsCreate.mockResolvedValue({ data: { id: 'new-label', name: 'New', messagesTotal: 0, messagesUnread: 0 } });
  mockMessagesList.mockResolvedValue({
    data: {
      messages: [{ id: 'msg-123', threadId: 'thread-456' }],
      resultSizeEstimate: 1,
    },
  });
  mockMessagesGet.mockResolvedValue({ data: mockMessageMetadata });
  mockMessagesSend.mockResolvedValue({ data: { id: 'sent-1', threadId: 'thread-sent-1' } });
  mockMessagesTrash.mockResolvedValue({ data: {} });
  mockMessagesDelete.mockResolvedValue({ data: {} });
  mockMessagesModify.mockResolvedValue({ data: {} });
  mockMessagesBatchModify.mockResolvedValue({ data: {} });
  mockMessagesInsert.mockResolvedValue({ data: { id: 'inserted-1', threadId: 'thread-inserted-1' } });
  mockAttachmentsGet.mockResolvedValue({ data: { data: Buffer.from('file-content').toString('base64url'), size: 12 } });
  mockThreadsGet.mockResolvedValue({ data: mockThread });
  mockDraftsCreate.mockResolvedValue({ data: { id: 'draft-1', message: { id: 'msg-draft-1' } } });
  mockDraftsUpdate.mockResolvedValue({ data: { id: 'draft-1', message: { id: 'msg-draft-1-v2' } } });
  mockDraftsList.mockResolvedValue({
    data: { drafts: [{ id: 'draft-1', message: { id: 'msg-draft-1' } }] },
  });
  mockDraftsGet.mockResolvedValue({
    data: { id: 'draft-1', message: mockMessageMetadata },
  });
  mockFiltersCreate.mockResolvedValue({ data: { id: 'filter-1' } });
  mockFiltersList.mockResolvedValue({ data: { filter: [] } });
  mockFiltersDelete.mockResolvedValue({ data: {} });
  mockSendAsList.mockResolvedValue({ data: { sendAs: [] } });
  mockForwardingAddressesList.mockResolvedValue({
    data: { forwardingAddresses: [{ forwardingEmail: 'expenses@example.com', verificationStatus: 'accepted' }] },
  });
}

describe('GmailAdapter', () => {
  let adapter: GmailAdapter;

  beforeEach(async () => {
    vi.clearAllMocks();
    resetMocks();

    adapter = new GmailAdapter();
    await adapter.connect(testCredentials);
  });

  it('has correct provider type', () => {
    expect(adapter.providerType).toBe(ProviderType.Gmail);
  });

  describe('connect', () => {
    it('throws when no OAuth credentials', async () => {
      const noOauth = new GmailAdapter();
      await expect(
        noOauth.connect({ ...testCredentials, oauth: undefined }),
      ).rejects.toThrow(/OAuth/);
    });

    it('connects with valid OAuth tokens', async () => {
      const result = await adapter.testConnection();
      expect(result.success).toBe(true);
      expect(result.folderCount).toBeGreaterThan(0);
    });
  });

  describe('listFolders', () => {
    it('maps Gmail labels to Folder[]', async () => {
      const folders = await adapter.listFolders();
      expect(folders.length).toBe(mockLabels.length);

      const inbox = folders.find((f) => f.id === 'INBOX');
      expect(inbox).toBeDefined();
      expect(inbox!.type).toBe('inbox');
      expect(inbox!.totalCount).toBe(100);
      expect(inbox!.unreadCount).toBe(5);

      const sent = folders.find((f) => f.id === 'SENT');
      expect(sent!.type).toBe('sent');

      const trash = folders.find((f) => f.id === 'TRASH');
      expect(trash!.type).toBe('trash');

      const spam = folders.find((f) => f.id === 'SPAM');
      expect(spam!.type).toBe('spam');

      const userLabel = folders.find((f) => f.id === 'Label_1');
      expect(userLabel!.name).toBe('Work');
      expect(userLabel!.type).toBe('other');
    });
  });

  describe('createFolder', () => {
    it('creates a flat label when no parentPath is given', async () => {
      await adapter.createFolder('Anthropic');
      expect(mockLabelsCreate).toHaveBeenCalledWith({
        userId: 'me',
        requestBody: { name: 'Anthropic' },
      });
    });

    it('nests the label under parentPath using Gmail\'s "/" naming convention', async () => {
      await adapter.createFolder('Anthropic', 'Tech');
      expect(mockLabelsCreate).toHaveBeenCalledWith({
        userId: 'me',
        requestBody: { name: 'Tech/Anthropic' },
      });
    });

    it('supports an already-nested parentPath', async () => {
      await adapter.createFolder('Daily Productivity', 'Newsletters/Ali Abdall');
      expect(mockLabelsCreate).toHaveBeenCalledWith({
        userId: 'me',
        requestBody: { name: 'Newsletters/Ali Abdall/Daily Productivity' },
      });
    });
  });

  describe('batchLabel', () => {
    it('adds and removes labels in a single batchModify call', async () => {
      const result = await adapter.batchLabel(['msg-1', 'msg-2'], ['Label_52'], ['INBOX']);

      expect(mockMessagesBatchModify).toHaveBeenCalledWith({
        userId: 'me',
        requestBody: { ids: ['msg-1', 'msg-2'], addLabelIds: ['Label_52'], removeLabelIds: ['INBOX'] },
      });
      expect(result.succeeded).toEqual(['msg-1', 'msg-2']);
      expect(result.failed).toEqual([]);
    });

    it('is a no-op success when no labels are given', async () => {
      const result = await adapter.batchLabel(['msg-1']);
      expect(mockMessagesBatchModify).not.toHaveBeenCalled();
      expect(result.succeeded).toEqual(['msg-1']);
    });

    it('falls back to per-message modify calls when batchModify fails', async () => {
      mockMessagesBatchModify.mockRejectedValueOnce(new Error('batch failed'));

      const result = await adapter.batchLabel(['msg-1', 'msg-2'], ['Label_52']);

      expect(mockMessagesModify).toHaveBeenCalledTimes(2);
      expect(mockMessagesModify).toHaveBeenCalledWith({
        userId: 'me',
        id: 'msg-1',
        requestBody: { addLabelIds: ['Label_52'] },
      });
      expect(result.succeeded).toEqual(['msg-1', 'msg-2']);
      expect(result.failed).toEqual([]);
    });

    it('reports per-message failures in the fallback path', async () => {
      mockMessagesBatchModify.mockRejectedValueOnce(new Error('batch failed'));
      mockMessagesModify.mockRejectedValueOnce(new Error('modify failed for msg-1'));

      const result = await adapter.batchLabel(['msg-1', 'msg-2'], ['Label_52']);

      expect(result.succeeded).toEqual(['msg-2']);
      expect(result.failed).toEqual([{ id: 'msg-1', error: 'modify failed for msg-1' }]);
    });
  });

  describe('search', () => {
    it('builds Gmail query from SearchQuery', async () => {
      await adapter.search({
        from: 'alice@example.com',
        unreadOnly: true,
        hasAttachment: true,
      });

      expect(mockMessagesList).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'me',
          q: expect.stringContaining('from:alice@example.com'),
        }),
      );

      const call = mockMessagesList.mock.calls[0][0];
      expect(call.q).toContain('is:unread');
      expect(call.q).toContain('has:attachment');
    });

    it('applies folder as labelIds', async () => {
      await adapter.search({ folder: 'INBOX' });

      expect(mockMessagesList).toHaveBeenCalledWith(
        expect.objectContaining({
          labelIds: ['INBOX'],
        }),
      );
    });

    it('applies limit as maxResults', async () => {
      await adapter.search({ limit: 10 });

      expect(mockMessagesList).toHaveBeenCalledWith(
        expect.objectContaining({
          maxResults: 10,
        }),
      );
    });

    it('returns mapped Email[]', async () => {
      const emails = await adapter.search({ from: 'alice@example.com' });
      expect(emails).toHaveLength(1);
      expect(emails[0].id).toBe('msg-123');
      expect(emails[0].subject).toBe('Test Email');
    });

    it('returns empty array when no messages found', async () => {
      mockMessagesList.mockResolvedValueOnce({
        data: { messages: undefined, resultSizeEstimate: 0 },
      });
      const emails = await adapter.search({ from: 'nobody@example.com' });
      expect(emails).toHaveLength(0);
    });

    it('honors offset by paging through the id list and windowing', async () => {
      // Page 1: ids 0-2 with a nextPageToken, page 2: ids 3-4, no token.
      mockMessagesList
        .mockResolvedValueOnce({
          data: {
            messages: [{ id: 'm0' }, { id: 'm1' }, { id: 'm2' }],
            nextPageToken: 'page2',
          },
        })
        .mockResolvedValueOnce({
          data: { messages: [{ id: 'm3' }, { id: 'm4' }] },
        });
      // Each get returns a message echoing the requested id
      mockMessagesGet.mockImplementation(async ({ id }: { id: string }) => ({
        data: { ...mockMessageMetadata, id },
      }));

      const emails = await adapter.search({ offset: 3, limit: 2 });

      // The second page must have been requested with the pageToken cursor
      expect(mockMessagesList).toHaveBeenCalledWith(
        expect.objectContaining({ pageToken: 'page2' }),
      );
      // Only the windowed ids (offset 3, limit 2) are fetched in full
      expect(emails.map((e) => e.id)).toEqual(['m3', 'm4']);
      expect(mockMessagesGet).toHaveBeenCalledTimes(2);
    });

    it('returns empty when offset exceeds available results', async () => {
      mockMessagesList.mockResolvedValueOnce({
        data: { messages: [{ id: 'm0' }, { id: 'm1' }] },
      });
      const emails = await adapter.search({ offset: 50, limit: 10 });
      expect(emails).toHaveLength(0);
      expect(mockMessagesGet).not.toHaveBeenCalled();
    });
  });

  describe('raw transfer primitives', () => {
    it('getRawMessage returns decoded MIME bytes', async () => {
      const rawMime = 'From: a@b.com\r\nSubject: Hi\r\n\r\nBody';
      mockMessagesGet.mockResolvedValueOnce({
        data: { raw: Buffer.from(rawMime).toString('base64url') },
      });

      const buf = await adapter.getRawMessage('msg-123');
      expect(mockMessagesGet).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'msg-123', format: 'raw' }),
      );
      expect(buf.toString('utf-8')).toBe(rawMime);
    });

    it('appendRawMessage inserts MIME with a resolved label id', async () => {
      const raw = Buffer.from('From: a@b.com\r\nSubject: Hi\r\n\r\nBody');
      const res = await adapter.appendRawMessage(raw, 'Work');

      expect(mockMessagesInsert).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'me',
          internalDateSource: 'dateHeader',
          requestBody: { labelIds: ['Label_1'] }, // "Work" resolves to Label_1
          media: expect.objectContaining({ mimeType: 'message/rfc822' }),
        }),
      );
      expect(res.id).toBe('inserted-1');
    });

    it('appendRawMessage defaults to INBOX and applies unread/starred flags', async () => {
      const raw = Buffer.from('x');
      await adapter.appendRawMessage(raw, undefined, { read: false, starred: true });

      const call = mockMessagesInsert.mock.calls[0][0];
      expect(call.requestBody.labelIds).toContain('INBOX');
      expect(call.requestBody.labelIds).toContain('UNREAD');
      expect(call.requestBody.labelIds).toContain('STARRED');
    });
  });

  describe('getEmail', () => {
    it('fetches full email by ID', async () => {
      const email = await adapter.getEmail('msg-123');
      expect(email.id).toBe('msg-123');
      expect(email.subject).toBe('Test Email');
      expect(email.from.email).toBe('alice@example.com');
      expect(email.from.name).toBe('Alice');
      expect(email.to[0].email).toBe('bob@example.com');
      expect(email.body.text).toBe('Hello, this is a test email.');
      expect(email.body.html).toContain('<p>Hello');
      expect(email.flags.read).toBe(false); // UNREAD label present
      expect(email.threadId).toBe('thread-456');
    });

    it('calls gmail API with format full', async () => {
      await adapter.getEmail('msg-123');
      expect(mockMessagesGet).toHaveBeenCalledWith({
        userId: 'me',
        id: 'msg-123',
        format: 'full',
      });
    });

    it('exposes the threading headers a reply is built from', async () => {
      mockMessagesGet.mockResolvedValueOnce({
        data: {
          ...mockMessageMetadata,
          payload: {
            ...mockMessageMetadata.payload,
            headers: [
              ...mockMessageMetadata.payload.headers,
              { name: 'In-Reply-To', value: '<parent@example.com>' },
              { name: 'References', value: '<root@example.com> <parent@example.com>' },
            ],
          },
        },
      });
      const email = await adapter.getEmail('msg-123');
      expect(email.headers).toEqual({
        'message-id': '<msg-123@example.com>',
        'in-reply-to': '<parent@example.com>',
        references: '<root@example.com> <parent@example.com>',
      });
    });

    it('has no headers map when the message carries none of them', async () => {
      mockMessagesGet.mockResolvedValueOnce({ data: mockMessageWithAttachment });
      expect((await adapter.getEmail('msg-att-1')).headers).toBeUndefined();
    });

    it('maps attachments', async () => {
      mockMessagesGet.mockResolvedValueOnce({
        data: mockMessageWithAttachment,
      });
      const email = await adapter.getEmail('msg-att-1');
      expect(email.attachments).toHaveLength(1);
      expect(email.attachments[0].filename).toBe('report.pdf');
      expect(email.attachments[0].contentType).toBe('application/pdf');
      expect(email.attachments[0].size).toBe(1024);
    });
  });

  describe('getThread', () => {
    it('fetches thread and maps to Thread', async () => {
      const thread = await adapter.getThread('thread-456');
      expect(thread.id).toBe('thread-456');
      expect(thread.messages).toHaveLength(2);
      expect(thread.messageCount).toBe(2);
      expect(thread.subject).toBe('Test Email');
      expect(thread.participants.length).toBeGreaterThan(0);
    });
  });

  describe('sendEmail', () => {
    const reply = {
      to: [{ email: 'bob@example.com' }], subject: 'Re: x', body: { text: 'y' },
      threadId: 'thread-9', inReplyTo: '<orig@example.com>', references: ['<orig@example.com>'],
    };

    it('joins the Gmail thread when threadId comes with the reply headers and a subject', async () => {
      await adapter.sendEmail(reply);
      const body = mockMessagesSend.mock.calls[0][0].requestBody;
      expect(body.threadId).toBe('thread-9');
      const parsed = await simpleParser(Buffer.from(body.raw, 'base64url'));
      expect(parsed.inReplyTo).toBe('<orig@example.com>');
      expect(parsed.references).toBe('<orig@example.com>');
      expect(parsed.subject).toBe('Re: x');
    });

    it.each([
      ['In-Reply-To', { ...reply, inReplyTo: undefined }],
      ['References', { ...reply, references: undefined }],
      ['References (empty list)', { ...reply, references: [] }],
      ['a subject', { ...reply, subject: ' ' }],
    ])('sends without threadId when %s is missing', async (_what, params) => {
      await adapter.sendEmail(params);
      expect(mockMessagesSend.mock.calls[0][0].requestBody).toEqual({ raw: expect.any(String) });
    });

    it('a plain send carries no threadId', async () => {
      await adapter.sendEmail({ to: [{ email: 'bob@example.com' }], subject: 'New', body: { text: 'y' } });
      expect(mockMessagesSend.mock.calls[0][0].requestBody).toEqual({ raw: expect.any(String) });
    });

    it('sends email via Gmail API', async () => {
      const result = await adapter.sendEmail({
        to: [{ name: 'Bob', email: 'bob@example.com' }],
        subject: 'Test Send',
        body: { text: 'Hello Bob' },
      });

      expect(result.id).toBe('sent-1');
      expect(result.threadId).toBe('thread-sent-1');
      expect(mockMessagesSend).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'me',
          requestBody: expect.objectContaining({ raw: expect.any(String) }),
        }),
      );
    });
  });

  describe('createDraft', () => {
    it('puts a reply draft in the Gmail thread when threadId comes with the reply headers', async () => {
      await adapter.createDraft({
        to: [{ email: 'bob@example.com' }], subject: 'Re: x', body: { text: 'y' },
        threadId: 'thread-9', inReplyTo: '<orig@example.com>', references: ['<orig@example.com>'],
      });
      expect(mockDraftsCreate.mock.calls.at(-1)![0].requestBody.message.threadId).toBe('thread-9');
    });

    it('creates the draft without threadId when the reply headers are missing', async () => {
      await adapter.createDraft({
        to: [{ email: 'bob@example.com' }], subject: 'Re: x', body: { text: 'y' }, threadId: 'thread-9',
      });
      expect(mockDraftsCreate.mock.calls.at(-1)![0].requestBody.message).toEqual({ raw: expect.any(String) });
    });

    it('creates draft via Gmail API', async () => {
      const result = await adapter.createDraft({
        to: [{ email: 'bob@example.com' }],
        subject: 'Draft Test',
        body: { text: 'Draft content' },
      });

      expect(result.id).toBe('draft-1');
      expect(mockDraftsCreate).toHaveBeenCalled();
    });

    it('includes attachments and an HTML part in the raw message', async () => {
      await adapter.createDraft({
        to: [{ email: 'bob@example.com' }],
        subject: 'Invoice',
        body: { text: 'See attached', html: '<p>See <b>attached</b></p>' },
        attachments: [
          { filename: 'invoice.pdf', content: Buffer.from('%PDF-1.4 test'), contentType: 'application/pdf' },
        ],
      });

      const raw = mockDraftsCreate.mock.calls.at(-1)![0].requestBody.message.raw;
      const mime = Buffer.from(raw, 'base64url').toString();
      expect(mime).toContain('multipart/mixed');
      expect(mime).toContain('Content-Type: text/html');
      expect(mime).toContain('filename=invoice.pdf');
      expect(mime).toContain(Buffer.from('%PDF-1.4 test').toString('base64'));
    });
  });

  describe('updateDraft', () => {
    it('updates the draft in place via Gmail API, id unchanged', async () => {
      const result = await adapter.updateDraft('draft-1', {
        to: [{ email: 'bob@example.com' }],
        subject: 'Updated Draft',
        body: { text: 'Updated content' },
      });

      expect(result.id).toBe('draft-1');
      expect(mockDraftsUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'me',
          id: 'draft-1',
          requestBody: expect.objectContaining({ message: { raw: expect.any(String) } }),
        }),
      );
    });

    const update = { to: [{ email: 'bob@example.com' }], subject: 'Re: Test Email', body: { text: 'Second version' } };
    const storedReplyDraft = (headers: Array<{ name: string; value: string }>) => ({
      data: { id: 'draft-1', message: { id: 'msg-draft-1', threadId: 'thread-456', payload: { headers } } },
    });

    it('keeps a reply draft in its thread: threadId and reply headers are carried over', async () => {
      mockDraftsGet.mockResolvedValueOnce(storedReplyDraft([
        { name: 'Subject', value: 'Re: Test Email' },
        { name: 'In-Reply-To', value: '<msg-123@example.com>' },
        { name: 'References', value: '<root@example.com>\r\n <msg-123@example.com>' },
      ]));

      await adapter.updateDraft('draft-1', update);

      // The files are not named either, so the whole stored draft is read.
      expect(mockDraftsGet).toHaveBeenCalledWith({ userId: 'me', id: 'draft-1', format: 'full' });
      const message = mockDraftsUpdate.mock.calls[0][0].requestBody.message;
      expect(message.threadId).toBe('thread-456');
      const parsed = await simpleParser(Buffer.from(message.raw, 'base64url'));
      expect(parsed.inReplyTo).toBe('<msg-123@example.com>');
      expect(parsed.references).toEqual(['<root@example.com>', '<msg-123@example.com>']);
      expect(parsed.text?.trim()).toBe('Second version');
    });

    it('reads only the headers of the stored draft when the caller names the files', async () => {
      mockDraftsGet.mockResolvedValueOnce(storedReplyDraft([{ name: 'In-Reply-To', value: '<msg-123@example.com>' }]));

      await adapter.updateDraft('draft-1', { ...update, attachments: [] });

      expect(mockDraftsGet).toHaveBeenCalledWith({ userId: 'me', id: 'draft-1', format: 'metadata' });
      expect(mockAttachmentsGet).not.toHaveBeenCalled();
    });

    it('carries over a reply draft that has In-Reply-To but no References', async () => {
      mockDraftsGet.mockResolvedValueOnce(storedReplyDraft([{ name: 'in-reply-to', value: '<msg-123@example.com>' }]));

      await adapter.updateDraft('draft-1', update);

      const message = mockDraftsUpdate.mock.calls[0][0].requestBody.message;
      expect(message.threadId).toBe('thread-456');
      const parsed = await simpleParser(Buffer.from(message.raw, 'base64url'));
      expect(parsed.references).toBe('<msg-123@example.com>');
    });

    it('a draft that is not a reply gets no threadId (its stored thread is its own)', async () => {
      mockDraftsGet.mockResolvedValueOnce(storedReplyDraft([{ name: 'Subject', value: 'New' }]));

      await adapter.updateDraft('draft-1', update);

      expect(mockDraftsUpdate.mock.calls[0][0].requestBody.message).toEqual({ raw: expect.any(String) });
    });

    it('a stored draft without a message leaves the update unthreaded', async () => {
      mockDraftsGet.mockResolvedValueOnce({ data: { id: 'draft-1' } });

      await adapter.updateDraft('draft-1', update);

      expect(mockDraftsUpdate.mock.calls[0][0].requestBody.message).toEqual({ raw: expect.any(String) });
    });

    it('does not read the stored draft when the caller names both the thread and the files', async () => {
      await adapter.updateDraft('draft-1', {
        ...update, threadId: 'thread-9', inReplyTo: '<orig@example.com>', references: ['<orig@example.com>'], attachments: [],
      });

      expect(mockDraftsGet).not.toHaveBeenCalled();
      expect(mockDraftsUpdate.mock.calls[0][0].requestBody.message.threadId).toBe('thread-9');
    });

    describe('keeps the draft\'s files', () => {
      const pdf = Buffer.from('%PDF-1.4 invoice');
      const note = Buffer.from('small note');
      const storedDraftWithFiles = {
        data: {
          id: 'draft-1',
          message: {
            id: 'msg-draft-1',
            threadId: 'thread-own',
            payload: {
              mimeType: 'multipart/mixed',
              headers: [{ name: 'Subject', value: 'Invoice' }],
              parts: [
                {
                  mimeType: 'multipart/related',
                  parts: [
                    { mimeType: 'text/html', body: { data: Buffer.from('<p>Old <img src="cid:logo@local"></p>').toString('base64url') } },
                    {
                      mimeType: 'image/png',
                      filename: 'logo.png',
                      headers: [
                        { name: 'Content-Disposition', value: 'inline; filename="logo.png"' },
                        { name: 'Content-ID', value: '<logo@local>' },
                      ],
                      body: { attachmentId: 'att-logo' },
                    },
                  ],
                },
                {
                  mimeType: 'image/png',
                  filename: 'scan.png',
                  headers: [
                    { name: 'Content-Disposition', value: 'inline; filename="scan.png"' },
                    { name: 'Content-ID', value: '<scan@local>' },
                  ],
                  body: { data: Buffer.from('scan').toString('base64url') },
                },
                { mimeType: 'application/pdf', filename: 'Invoice 59.pdf', body: { attachmentId: 'att-pdf', size: pdf.length } },
                { mimeType: 'text/plain', filename: 'note.txt', body: { data: note.toString('base64url') } },
              ],
            },
          },
        },
      };

      const attachmentsOf = async () => {
        const raw = mockDraftsUpdate.mock.calls[0][0].requestBody.message.raw;
        const parsed = await simpleParser(Buffer.from(raw, 'base64url'));
        return parsed.attachments.map((a) => ({ filename: a.filename, type: a.contentType, text: a.content.toString() }));
      };

      it('carries the stored files over when the update names none', async () => {
        mockDraftsGet.mockResolvedValueOnce(storedDraftWithFiles);
        mockAttachmentsGet.mockResolvedValueOnce({ data: { data: pdf.toString('base64url'), size: pdf.length } });

        await adapter.updateDraft('draft-1', update);

        // The large file is fetched by its id from the draft's message; the
        // small one came inline; the image the old body embeds is left out, an
        // inline part it does not reference is a file and stays.
        expect(mockAttachmentsGet).toHaveBeenCalledTimes(1);
        expect(mockAttachmentsGet).toHaveBeenCalledWith({ userId: 'me', messageId: 'msg-draft-1', id: 'att-pdf' });
        expect(await attachmentsOf()).toEqual([
          { filename: 'scan.png', type: 'image/png', text: 'scan' },
          { filename: 'Invoice 59.pdf', type: 'application/pdf', text: '%PDF-1.4 invoice' },
          { filename: 'note.txt', type: 'text/plain', text: 'small note' },
        ]);
      });

      it('replaces the stored files when the update names its own', async () => {
        await adapter.updateDraft('draft-1', {
          ...update,
          threadId: 'thread-9', inReplyTo: '<orig@example.com>', references: ['<orig@example.com>'],
          attachments: [{ filename: 'new.txt', content: Buffer.from('new'), contentType: 'text/plain' }],
        });

        expect(mockAttachmentsGet).not.toHaveBeenCalled();
        expect(await attachmentsOf()).toEqual([{ filename: 'new.txt', type: 'text/plain', text: 'new' }]);
      });

      it('removes the stored files when the update gives an empty list', async () => {
        mockDraftsGet.mockResolvedValueOnce(storedDraftWithFiles);

        await adapter.updateDraft('draft-1', { ...update, attachments: [] });

        expect(mockAttachmentsGet).not.toHaveBeenCalled();
        expect(await attachmentsOf()).toEqual([]);
      });

      it('keeps the files and the thread of a reply draft together', async () => {
        mockDraftsGet.mockResolvedValueOnce({
          data: {
            ...storedDraftWithFiles.data,
            message: {
              ...storedDraftWithFiles.data.message,
              threadId: 'thread-456',
              payload: {
                ...storedDraftWithFiles.data.message.payload,
                headers: [{ name: 'In-Reply-To', value: '<msg-123@example.com>' }],
              },
            },
          },
        });
        mockAttachmentsGet.mockResolvedValueOnce({ data: { data: pdf.toString('base64url'), size: pdf.length } });

        await adapter.updateDraft('draft-1', update);

        expect(mockDraftsUpdate.mock.calls[0][0].requestBody.message.threadId).toBe('thread-456');
        expect((await attachmentsOf()).map((a) => a.filename)).toEqual(['scan.png', 'Invoice 59.pdf', 'note.txt']);
      });

      it('does not change the draft when one of its files cannot be fetched', async () => {
        mockDraftsGet.mockResolvedValueOnce(storedDraftWithFiles);
        mockAttachmentsGet.mockRejectedValueOnce(new Error('backend error'));

        await expect(adapter.updateDraft('draft-1', update)).rejects.toThrow('backend error');
        expect(mockDraftsUpdate).not.toHaveBeenCalled();
      });

      it('does not change the draft when a file comes back without content', async () => {
        mockDraftsGet.mockResolvedValueOnce(storedDraftWithFiles);
        mockAttachmentsGet.mockResolvedValueOnce({ data: {} });

        await expect(adapter.updateDraft('draft-1', update)).rejects.toThrow(/Could not read the draft's attachment Invoice 59\.pdf/);
        expect(mockDraftsUpdate).not.toHaveBeenCalled();
      });

      it('leaves a draft without files as it is', async () => {
        await adapter.updateDraft('draft-1', update);

        expect(mockAttachmentsGet).not.toHaveBeenCalled();
        expect(await attachmentsOf()).toEqual([]);
      });
    });

    it('fails without changing the draft when the stored draft cannot be read', async () => {
      mockDraftsGet.mockRejectedValueOnce(new Error('Requested entity was not found.'));

      await expect(adapter.updateDraft('gone', update)).rejects.toThrow('Requested entity was not found.');
      expect(mockDraftsUpdate).not.toHaveBeenCalled();
    });
  });

  describe('MIME built for send and drafts', () => {
    const rich = {
      to: [{ name: 'Müller, Hans', email: 'hans@example.com' }],
      bcc: [{ email: 'hidden@example.com' }],
      subject: 'Grüße 🎉',
      body: { text: 'Plain part', html: '<p>HTML <b>part</b></p>' },
      inReplyTo: '<orig@example.com>',
      references: ['<orig@example.com>'],
    };

    async function parseRaw(raw: string) {
      return simpleParser(Buffer.from(raw, 'base64url'));
    }

    async function expectRichMessage(raw: string) {
      const parsed = await parseRaw(raw);
      expect(parsed.text?.trim()).toBe('Plain part');
      expect(parsed.html).toContain('<p>HTML <b>part</b></p>');
      expect(parsed.subject).toBe('Grüße 🎉');
      const to = Array.isArray(parsed.to) ? parsed.to[0] : parsed.to;
      expect(to?.value).toEqual([{ name: 'Müller, Hans', address: 'hans@example.com' }]);
      // Gmail reads Bcc recipients from the raw header, so it must survive.
      const bcc = Array.isArray(parsed.bcc) ? parsed.bcc[0] : parsed.bcc;
      expect(bcc?.value[0].address).toBe('hidden@example.com');
      expect(parsed.inReplyTo).toBe('<orig@example.com>');
      expect(parsed.from?.value[0].address).toBe(testCredentials.email);
    }

    describe('From carries the send-as display name', () => {
      const from = async (raw: string) => (await parseRaw(raw)).from?.value;
      const plain = { to: [{ email: 'bob@example.com' }], subject: 'S', body: { text: 'b' } };

      beforeEach(() => {
        mockSendAsList.mockResolvedValue({
          data: {
            sendAs: [
              { sendAsEmail: 'alias@example.com', displayName: 'Alias Name', isDefault: true },
              { sendAsEmail: 'test@gmail.com', displayName: 'Marlin Jai Pohl' },
            ],
          },
        });
      });

      it('on send, draft create and draft update', async () => {
        const expected = [{ name: 'Marlin Jai Pohl', address: 'test@gmail.com' }];
        await adapter.sendEmail(plain);
        expect(await from(mockMessagesSend.mock.calls[0][0].requestBody.raw)).toEqual(expected);
        await adapter.createDraft(plain);
        expect(await from(mockDraftsCreate.mock.calls[0][0].requestBody.message.raw)).toEqual(expected);
        await adapter.updateDraft('draft-1', plain);
        expect(await from(mockDraftsUpdate.mock.calls[0][0].requestBody.message.raw)).toEqual(expected);
      });

      it("falls back to the account's name when the address has no display name in Gmail", async () => {
        mockSendAsList.mockResolvedValue({ data: { sendAs: [{ sendAsEmail: 'test@gmail.com', displayName: '' }] } });
        await adapter.createDraft(plain);
        expect(await from(mockDraftsCreate.mock.calls[0][0].requestBody.message.raw)).toEqual([
          { name: 'Test Gmail', address: 'test@gmail.com' },
        ]);
      });

      it("still creates the draft, named after the account, when the settings cannot be read", async () => {
        mockSendAsList.mockRejectedValue(new Error('boom'));
        await adapter.createDraft(plain);
        expect(await from(mockDraftsCreate.mock.calls[0][0].requestBody.message.raw)).toEqual([
          { name: 'Test Gmail', address: 'test@gmail.com' },
        ]);
      });

      it('leaves From bare when the account name is only the provider label', async () => {
        mockSendAsList.mockResolvedValue({ data: { sendAs: [] } });
        await adapter.connect({ ...testCredentials, name: 'Gmail' });
        await adapter.sendEmail(plain);
        expect(await from(mockMessagesSend.mock.calls[0][0].requestBody.raw)).toEqual([{ name: '', address: 'test@gmail.com' }]);
      });
    });

    it('sendEmail keeps both the text and the html part', async () => {
      await adapter.sendEmail(rich);
      await expectRichMessage(mockMessagesSend.mock.calls[0][0].requestBody.raw);
    });

    it('createDraft keeps both the text and the html part', async () => {
      await adapter.createDraft(rich);
      await expectRichMessage(mockDraftsCreate.mock.calls[0][0].requestBody.message.raw);
    });

    it('updateDraft keeps both the text and the html part', async () => {
      await adapter.updateDraft('draft-1', rich);
      await expectRichMessage(mockDraftsUpdate.mock.calls[0][0].requestBody.message.raw);
    });

    it('html-only input is sent as html with a derived text part, not as raw markup', async () => {
      await adapter.createDraft({
        to: [{ email: 'bob@example.com' }],
        subject: 'HTML only',
        body: { html: '<p>Hello <i>Bob</i></p>' },
      });
      const parsed = await parseRaw(mockDraftsCreate.mock.calls[0][0].requestBody.message.raw);
      expect(parsed.html).toContain('<p>Hello <i>Bob</i></p>');
      expect(parsed.text?.trim()).toBe('Hello Bob');
    });

    it('text-only input stays a plain text message', async () => {
      await adapter.sendEmail({ to: [{ email: 'bob@example.com' }], subject: 'Plain', body: { text: 'Just text' } });
      const parsed = await parseRaw(mockMessagesSend.mock.calls[0][0].requestBody.raw);
      expect(parsed.text?.trim()).toBe('Just text');
      expect(parsed.html).toBe(false);
      expect(parsed.headers.get('content-type')).toMatchObject({ value: 'text/plain' });
    });

    it('sendEmail carries attachments', async () => {
      await adapter.sendEmail({
        to: [{ email: 'bob@example.com' }],
        subject: 'Invoice',
        body: { text: 'Attached' },
        attachments: [{ filename: 'invoice.pdf', content: Buffer.from('pdf-bytes'), contentType: 'application/pdf' }],
      });
      const parsed = await parseRaw(mockMessagesSend.mock.calls[0][0].requestBody.raw);
      expect(parsed.attachments).toHaveLength(1);
      expect(parsed.attachments[0].filename).toBe('invoice.pdf');
      expect(parsed.attachments[0].content.toString()).toBe('pdf-bytes');
    });
  });

  describe('listDrafts', () => {
    it('lists drafts', async () => {
      const drafts = await adapter.listDrafts();
      expect(drafts).toHaveLength(1);
    });

    it('honours offset by paging through the draft ids', async () => {
      mockDraftsList
        .mockResolvedValueOnce({ data: { drafts: [{ id: 'd1' }, { id: 'd2' }], nextPageToken: 'p2' } })
        .mockResolvedValueOnce({ data: { drafts: [{ id: 'd3' }, { id: 'd4' }] } });
      mockDraftsGet.mockClear();

      await adapter.listDrafts(2, 2);

      expect(mockDraftsList).toHaveBeenLastCalledWith(expect.objectContaining({ pageToken: 'p2' }));
      expect(mockDraftsGet.mock.calls.map((c: any[]) => c[0].id)).toEqual(['d3', 'd4']);
    });
  });

  describe('moveEmail', () => {
    it('adds target label and removes source labels', async () => {
      await adapter.moveEmail('msg-123', 'TRASH');

      expect(mockMessagesModify).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'me',
          id: 'msg-123',
          requestBody: expect.objectContaining({
            addLabelIds: ['TRASH'],
            removeLabelIds: expect.arrayContaining(['INBOX']),
          }),
        }),
      );
    });
  });

  describe('deleteEmail', () => {
    it('trashes by default', async () => {
      await adapter.deleteEmail('msg-123');
      expect(mockMessagesTrash).toHaveBeenCalledWith({
        userId: 'me',
        id: 'msg-123',
      });
    });

    it('permanently deletes when specified', async () => {
      await adapter.deleteEmail('msg-123', true);
      expect(mockMessagesDelete).toHaveBeenCalledWith({
        userId: 'me',
        id: 'msg-123',
      });
    });
  });

  describe('markEmail', () => {
    it('marks as read by removing UNREAD label', async () => {
      await adapter.markEmail('msg-123', { read: true });
      expect(mockMessagesModify).toHaveBeenCalledWith(
        expect.objectContaining({
          requestBody: expect.objectContaining({
            removeLabelIds: expect.arrayContaining(['UNREAD']),
          }),
        }),
      );
    });

    it('marks as unread by adding UNREAD label', async () => {
      await adapter.markEmail('msg-123', { read: false });
      expect(mockMessagesModify).toHaveBeenCalledWith(
        expect.objectContaining({
          requestBody: expect.objectContaining({
            addLabelIds: expect.arrayContaining(['UNREAD']),
          }),
        }),
      );
    });

    it('stars by adding STARRED label', async () => {
      await adapter.markEmail('msg-123', { starred: true });
      expect(mockMessagesModify).toHaveBeenCalledWith(
        expect.objectContaining({
          requestBody: expect.objectContaining({
            addLabelIds: expect.arrayContaining(['STARRED']),
          }),
        }),
      );
    });
  });

  describe('addLabels', () => {
    it('adds labels via modify', async () => {
      await adapter.addLabels('msg-123', ['Label_1', 'Label_2']);
      expect(mockMessagesModify).toHaveBeenCalledWith({
        userId: 'me',
        id: 'msg-123',
        requestBody: { addLabelIds: ['Label_1', 'Label_2'] },
      });
    });
  });

  describe('removeLabels', () => {
    it('removes labels via modify', async () => {
      await adapter.removeLabels('msg-123', ['Label_1']);
      expect(mockMessagesModify).toHaveBeenCalledWith({
        userId: 'me',
        id: 'msg-123',
        requestBody: { removeLabelIds: ['Label_1'] },
      });
    });
  });

  describe('listLabels', () => {
    it('lists labels with message counts', async () => {
      const labels = await adapter.listLabels();
      expect(labels).toHaveLength(mockLabels.length);
      expect(labels[0]).toHaveProperty('id');
      expect(labels[0]).toHaveProperty('name');
      expect(labels[0]).toHaveProperty('messageCount');
    });
  });

  describe('reportSpam', () => {
    it('adds SPAM and removes INBOX via modify — the same signal "Report spam" sends', async () => {
      await adapter.reportSpam('msg-123');
      expect(mockMessagesModify).toHaveBeenCalledWith({
        userId: 'me',
        id: 'msg-123',
        requestBody: { addLabelIds: ['SPAM'], removeLabelIds: ['INBOX'] },
      });
    });
  });

  describe('createBlockRule', () => {
    it('maps senderDomain to a "@domain" From filter', async () => {
      await adapter.createBlockRule({ matchType: 'senderDomain', value: 'getdrip.com', action: 'moveToJunk' });
      expect(mockFiltersCreate).toHaveBeenCalledWith({
        userId: 'me',
        requestBody: {
          criteria: { from: '@getdrip.com' },
          // Gmail's filter Action rejects SPAM in addLabelIds — confirmed
          // live ("Invalid label SPAM in AddLabelIds"). Skipping the inbox
          // is the closest a standing filter can actually do.
          action: { removeLabelIds: ['INBOX'] },
        },
      });
    });

    it('maps senderAddress to an exact From filter', async () => {
      await adapter.createBlockRule({ matchType: 'senderAddress', value: 'spammer@bad.com', action: 'delete' });
      expect(mockFiltersCreate).toHaveBeenCalledWith({
        userId: 'me',
        requestBody: {
          criteria: { from: 'spammer@bad.com' },
          action: { addLabelIds: ['TRASH'] },
        },
      });
    });

    it('maps subjectContains to a subject filter', async () => {
      await adapter.createBlockRule({ matchType: 'subjectContains', value: 'Kobalt Tool Set', action: 'delete' });
      expect(mockFiltersCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          requestBody: expect.objectContaining({ criteria: { subject: 'Kobalt Tool Set' } }),
        }),
      );
    });

    it('maps headerContains to a raw query — the escape hatch for a rotating-domain template', async () => {
      await adapter.createBlockRule({ matchType: 'headerContains', value: 'in2.getdrip.com', action: 'moveToJunk' });
      expect(mockFiltersCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          requestBody: expect.objectContaining({ criteria: { query: 'in2.getdrip.com' } }),
        }),
      );
    });

    it('returns the created filter id', async () => {
      const result = await adapter.createBlockRule({ matchType: 'senderDomain', value: 'bad.com', action: 'delete' });
      expect(result).toEqual({ id: 'filter-1' });
    });
  });

  describe('listBlockRules', () => {
    it('reconstructs matchType and action from filter criteria', async () => {
      mockFiltersList.mockResolvedValue({
        data: {
          filter: [
            { id: 'f1', criteria: { from: '@bad.com' }, action: { addLabelIds: ['TRASH'] } },
            { id: 'f2', criteria: { subject: 'prize' }, action: { removeLabelIds: ['INBOX'] } },
          ],
        },
      });

      const rules = await adapter.listBlockRules();
      expect(rules).toEqual([
        { id: 'f1', matchType: 'senderDomain', value: 'bad.com', action: 'delete', createdAt: '' },
        { id: 'f2', matchType: 'subjectContains', value: 'prize', action: 'moveToJunk', createdAt: '' },
      ]);
    });

    it('leaves forwarding filters out: they are forward rules, not block rules', async () => {
      mockFiltersList.mockResolvedValue({
        data: {
          filter: [
            { id: 'f1', criteria: { from: '@bad.com' }, action: { addLabelIds: ['TRASH'] } },
            { id: 'f2', criteria: { from: '@vendor.com' }, action: { forward: 'expenses@example.com' } },
          ],
        },
      });

      const rules = await adapter.listBlockRules();
      expect(rules.map((r) => r.id)).toEqual(['f1']);
    });
  });

  describe('deleteBlockRule', () => {
    it('calls filters.delete with the rule id', async () => {
      await adapter.deleteBlockRule('filter-1');
      expect(mockFiltersDelete).toHaveBeenCalledWith({ userId: 'me', id: 'filter-1' });
    });
  });

  describe('getSignature', () => {
    it('reads the signature of the address the From header names, not just the default', async () => {
      mockSendAsList.mockResolvedValue({
        data: {
          sendAs: [
            { sendAsEmail: 'alias@example.com', isDefault: true, signature: '<b>Alias</b>' },
            { sendAsEmail: 'Test@Gmail.com', isPrimary: true, signature: ' <b>Test</b> ' },
          ],
        },
      });
      expect(await adapter.getSignature()).toEqual({ sendAs: 'Test@Gmail.com', html: '<b>Test</b>' });
      expect(mockSendAsList).toHaveBeenCalledWith({ userId: 'me' });
    });

    it('falls back to the default send-as address when the own address is not listed', async () => {
      mockSendAsList.mockResolvedValue({
        data: { sendAs: [{ sendAsEmail: 'alias@example.com', isDefault: true, signature: '<b>Alias</b>' }] },
      });
      expect(await adapter.getSignature()).toEqual({ sendAs: 'alias@example.com', html: '<b>Alias</b>' });
    });

    it('returns null html when the address has no signature', async () => {
      mockSendAsList.mockResolvedValue({ data: { sendAs: [{ sendAsEmail: 'test@gmail.com', signature: '' }] } });
      expect(await adapter.getSignature()).toEqual({ sendAs: 'test@gmail.com', html: null });
    });

    it('reads the settings on every call, so a changed signature applies at once', async () => {
      mockSendAsList.mockResolvedValue({ data: { sendAs: [{ sendAsEmail: 'test@gmail.com', signature: 'old' }] } });
      await adapter.getSignature();
      mockSendAsList.mockResolvedValue({ data: { sendAs: [{ sendAsEmail: 'test@gmail.com', signature: 'new' }] } });
      expect((await adapter.getSignature()).html).toBe('new');
      expect(mockSendAsList).toHaveBeenCalledTimes(2);
    });

    it('throws when Gmail lists no usable send-as address', async () => {
      await expect(adapter.getSignature()).rejects.toThrow('Gmail lists no send-as address for test@gmail.com');
    });

    it('passes an API error on (the tool layer reports it)', async () => {
      mockSendAsList.mockRejectedValue(new Error('Request had insufficient authentication scopes.'));
      await expect(adapter.getSignature()).rejects.toThrow('insufficient authentication scopes');
    });
  });

  describe('createForwardRule', () => {
    const rule = { matchType: 'senderDomain' as const, value: 'vendor.com', forwardTo: 'expenses@example.com', keepInInbox: true };

    it('creates a forwarding filter that leaves the original in the inbox', async () => {
      const result = await adapter.createForwardRule(rule);

      expect(mockFiltersCreate).toHaveBeenCalledWith({
        userId: 'me',
        requestBody: { criteria: { from: '@vendor.com' }, action: { forward: 'expenses@example.com' } },
      });
      expect(result).toEqual({ id: 'filter-1' });
    });

    it('also skips the inbox when keepInInbox is false', async () => {
      await adapter.createForwardRule({ ...rule, keepInInbox: false });
      expect(mockFiltersCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          requestBody: expect.objectContaining({ action: { forward: 'expenses@example.com', removeLabelIds: ['INBOX'] } }),
        }),
      );
    });

    it('maps the other match types like block rules do', async () => {
      await adapter.createForwardRule({ ...rule, matchType: 'subjectContains', value: 'Invoice' });
      expect(mockFiltersCreate).toHaveBeenCalledWith(
        expect.objectContaining({ requestBody: expect.objectContaining({ criteria: { subject: 'Invoice' } }) }),
      );
    });

    it('finds the forwarding address without regard to case', async () => {
      await adapter.createForwardRule({ ...rule, forwardTo: 'Expenses@Example.com' });
      expect(mockFiltersCreate).toHaveBeenCalledWith(
        expect.objectContaining({ requestBody: expect.objectContaining({ action: { forward: 'expenses@example.com' } }) }),
      );
    });

    it('explains the manual step when the address was never added in Gmail', async () => {
      mockForwardingAddressesList.mockResolvedValue({ data: {} });
      await expect(adapter.createForwardRule(rule)).rejects.toThrow(/not a forwarding address of this Gmail account yet/);
      expect(mockFiltersCreate).not.toHaveBeenCalled();
    });

    it('explains the confirmation step when the address is still pending', async () => {
      mockForwardingAddressesList.mockResolvedValue({
        data: { forwardingAddresses: [{ forwardingEmail: 'expenses@example.com', verificationStatus: 'pending' }] },
      });
      await expect(adapter.createForwardRule(rule)).rejects.toThrow(/not confirmed yet/);
      expect(mockFiltersCreate).not.toHaveBeenCalled();
    });

    it('returns the existing filter when the same rule is already there', async () => {
      mockFiltersList.mockResolvedValue({
        data: { filter: [{ id: 'f7', criteria: { from: '@vendor.com' }, action: { forward: 'expenses@example.com' } }] },
      });
      const result = await adapter.createForwardRule(rule);
      expect(result).toEqual({ id: 'f7', alreadyExisted: true });
      expect(mockFiltersCreate).not.toHaveBeenCalled();
    });

    it('creates a new filter when the match is the same but the target differs', async () => {
      mockForwardingAddressesList.mockResolvedValue({
        data: {
          forwardingAddresses: [
            { forwardingEmail: 'expenses@example.com', verificationStatus: 'accepted' },
            { forwardingEmail: 'books@example.com', verificationStatus: 'accepted' },
          ],
        },
      });
      mockFiltersList.mockResolvedValue({
        data: { filter: [{ id: 'f7', criteria: { from: '@vendor.com' }, action: { forward: 'books@example.com' } }] },
      });
      const result = await adapter.createForwardRule(rule);
      expect(result).toEqual({ id: 'filter-1' });
    });
  });

  describe('listForwardRules', () => {
    it('returns only filters that forward, with target and inbox behaviour', async () => {
      mockFiltersList.mockResolvedValue({
        data: {
          filter: [
            { id: 'f1', criteria: { from: '@bad.com' }, action: { addLabelIds: ['TRASH'] } },
            { id: 'f2', criteria: { from: '@vendor.com' }, action: { forward: 'expenses@example.com' } },
            { id: 'f3', criteria: { subject: 'Invoice' }, action: { forward: 'books@example.com', removeLabelIds: ['INBOX'] } },
          ],
        },
      });

      expect(await adapter.listForwardRules()).toEqual([
        { id: 'f2', matchType: 'senderDomain', value: 'vendor.com', forwardTo: 'expenses@example.com', keepInInbox: true, createdAt: '' },
        { id: 'f3', matchType: 'subjectContains', value: 'Invoice', forwardTo: 'books@example.com', keepInInbox: false, createdAt: '' },
      ]);
    });

    it('is empty for an account without filters', async () => {
      mockFiltersList.mockResolvedValue({ data: {} });
      expect(await adapter.listForwardRules()).toEqual([]);
    });
  });

  describe('deleteForwardRule', () => {
    beforeEach(() => {
      mockFiltersList.mockResolvedValue({
        data: {
          filter: [
            { id: 'f1', criteria: { from: '@bad.com' }, action: { addLabelIds: ['TRASH'] } },
            { id: 'f2', criteria: { from: '@vendor.com' }, action: { forward: 'expenses@example.com' } },
          ],
        },
      });
    });

    it('deletes a forwarding filter by id', async () => {
      await adapter.deleteForwardRule('f2');
      expect(mockFiltersDelete).toHaveBeenCalledWith({ userId: 'me', id: 'f2' });
    });

    it('refuses an id that is not a forwarding filter, so a block rule is not removed by mistake', async () => {
      await expect(adapter.deleteForwardRule('f1')).rejects.toThrow(/No forwarding rule with id f1/);
      await expect(adapter.deleteForwardRule('nope')).rejects.toThrow(/No forwarding rule with id nope/);
      expect(mockFiltersDelete).not.toHaveBeenCalled();
    });
  });
});
