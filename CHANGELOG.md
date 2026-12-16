# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.11.2] - 2026-12-16

### Fixed

- **`EMAIL_MCP_GMAIL_SCOPE` skips the wizard's scope question, as documented.** The wizard asked every time and took the answer, so `EMAIL_MCP_GMAIL_SCOPE=restricted` with the default answer gave the Full scope. `--scope` still wins over the variable; an unrecognised value makes the wizard ask.
- **`email_create_block_rule` describes `delete` correctly.** It said "discard on arrival"; the rule moves mail to Trash (Gmail) or Deleted Items (Outlook), from where it can be restored.
- **`email_add_account` describes `host` and `port` correctly.** `port` said "default: 993", but an `imap` account without a port is refused; both are now described as required for `imap`.

## [1.11.1] - 2026-12-16

Fixes only, found while writing the public docs on docs.lumitra.co/email-mcp. Two of them change what a call returns without new parameters: `email_search` and `email_draft_list` return 20 results when no `limit` is given, and iCloud and IMAP searches return the newest messages first.

### Fixed

- **An unreadable credentials file is explained.** When `~/.email-mcp/credentials.enc` was written with a different `EMAIL_MCP_KEY` or on another computer, the server stopped with "Fatal error: Error: Unsupported state or unable to authenticate data". It now says which file could not be decrypted and what to do (set the passphrase it was written with, or move it away and add the accounts again), and leaves the file untouched.
- **`EMAIL_MCP_DOWNLOADS_DIR` expands a leading `~`.** MCP clients start the server without a shell, so `~/Downloads/mail` became a folder named `~` in the client's working directory. It now means your home folder, as it already did for `EMAIL_MCP_ATTACHMENTS_DIR`.
- **The setup wizard takes piped answers and pasted passwords.** Answers piped into `email-mcp-setup` were lost after the first question (readline drops lines that arrive while no question is waiting), and the wizard then exited with status 0 and no account. A password that arrived in one piece with its Enter, as a paste ending in a newline does, never finished in the masked prompt. Early answers now wait for their question, the password prompt reads input character by character, and input that ends before the last question makes the wizard fail with a message and status 1.
- **Answers typed after the password are kept, and Ctrl-C cancels the wizard quietly.** Text that arrived in the same piece as the password's Enter (typing ahead, or a paste of several answers) was dropped, leaving the next question waiting for input already given; it now answers the following questions. Ctrl-C at a question other than the password reported "The input ended before every question was answered"; it now cancels with status 130, as at the password prompt.
- **iCloud and IMAP searches return the newest messages first.** `email_search` with a `limit` returned the oldest matches in the folder, oldest first, because the server answers a search in ascending order; with the 20-result default that hit every search and draft list. Results now come newest first, as on Gmail and Outlook, and `offset` pages back in time.
- **`email_draft_list` honours `offset` on Gmail.** It was ignored, so drafts after the first page could not be reached; the draft list now pages through Gmail's cursor like `email_search` does.
- **`email_search` and `email_draft_list` return 20 results when no `limit` is given, on every provider.** Before, Gmail returned 20, Outlook Microsoft Graph's default page of 10, and iCloud and IMAP every message in the folder, which on a large mailbox fetched thousands of messages into one tool result. Pass `limit` for more. The `limit`, `offset`, `since` and `before` parameters now say what they take.
- **`email_report_spam` says what it does on each provider.** Its description claimed Outlook received the same filter-training signal as Gmail's "Report spam" button; on Outlook, iCloud and IMAP the tool moves the message to the junk folder, and on Gmail it applies the SPAM label. Behaviour is unchanged.
- **A failed `email_add_account` no longer leaves the account behind.** The tool saved the account before connecting to it, so a wrong password, an unreachable server or an unknown provider returned an error while the account stayed in `credentials.enc`, and every retry added another copy. The account is now saved only when the connection succeeds. The tool also refuses a provider other than `imap` or `icloud` before saving anything, and refuses a mailbox that is already configured, naming its account id (the setup wizard already updated such an account in place).
- **`email-mcp-setup --remove <id>` cleans up like `email_remove_account`.** It only deleted the local entry, leaving the Google grant active and the Outlook tokens in the local token cache. It now revokes the Google grant, removes the Outlook tokens, prints what happened at the provider, and exits non-zero when that cleanup failed.
- **Outlook and Hotmail text searches work again.** `email_search` with `from`, `to`, `subject` or `body` failed on Outlook accounts with "The restriction or sort order is too complex" or "$orderBy is not supported with $search", because Microsoft Graph refuses `$search` combined with `$filter`, `$orderby` or `$skip`, and a sender filter combined with the date sort. Any query with a text criterion is now sent as one search string (sender, recipient, subject, body, attachment flag and date range included), paging is emulated by slicing, results come back newest first, and unread or starred filters are applied afterwards. A sender search is now a keyword match (`from: huk` finds HUK-COBURG mail) instead of an exact address.
- **The Outlook folder list no longer drops the inbox.** Graph returns 10 folders per page and the inbox sorts after them, so `email_list_folders`, and every folder lookup built on it, silently missed it on accounts with ten or more folders. The adapter now asks for the maximum page size and follows every next-page link.

### Changed

- **The website says up front that Gmail is self-service for now.** A banner above the navigation and a section after the hero explain that Gmail needs your own Google Cloud project until the shared sign-in passes Google's paid security assessment, with the steps beside the donation box. The promise that the maintainer pays what is missing is gone: the campaign has no end date and runs until the goal is reached.
- **Lumitra Mail is easier to find.** The website gains its own section and a navigation link, and the README a short section, where it was only named in the footer.

## [1.11.0] - 2026-10-29

Signatures and a named sender. A minor release: a new `signature` input and result field on the five sending tools, nothing renamed or removed. Gmail mail now carries the account's signature by default (see "Changed").

### Added
- **Gmail signatures on outgoing mail.** `email_send`, `email_reply`, `email_forward`, `email_draft_create` and `email_draft_update` add the signature of the send-as address the mail goes out from, read from Gmail's settings on every call, in Gmail's own markup and above any quoted history, with a plain-text rendering in the text part. It is what Gmail's web editor does and the Gmail API does not. A body that already holds a signature is left alone, so updating a draft never stacks a second one. `signature: false` turns it off per call.
- **A `signature` field in the result of those five tools**, saying what happened: `added`, `already_present`, `disabled`, `none_configured`, `unsupported` (Outlook, iCloud, IMAP, which have no signature a client can read) or `skipped` with the reason when the signature could not be read. The mail or draft goes ahead in every case.

### Changed
- **Gmail mail carries the signature by default.** A text-only body from a Gmail account now goes out with an HTML part as well (multipart/alternative), because the signature exists as HTML. Pass `signature: false` for the old behaviour.
- **The From header names the sender.** Gmail uses the send-as display name, iCloud and IMAP the account's name (unless it is only a label: a provider name such as "Gmail" or "iCloud", or the address's local part). Gmail often keeps no display name for a primary address; set one under "Send mail as" in Gmail's settings. A draft sent later from another mail program, such as Apple Mail, keeps that name instead of a bare address.

### Fixed
- **A forward of a text-only message no longer has an empty HTML part** when the note is HTML. The original's text is carried into the HTML part, and the forwarded header fields are HTML-escaped.

## [1.10.1] - 2026-10-04

Drafts keep their attachments. A patch release: one fix, no tool or input changed.

### Fixed
- **Updating a draft no longer drops its attachments on Gmail, iCloud and IMAP.** `email_draft_update` rebuilds the message on those providers, so a draft lost its files whenever they were not passed again. When no `attachments` are given, the stored draft's files are now carried over into the new version, as Outlook already did. A list still replaces them and an empty list removes them. Images embedded in the old body are not carried over, since the body is replaced. If one of the stored files cannot be read, the update fails and the draft is left unchanged.

## [1.10.0] - 2026-10-03

Attachments and replies that stay in their thread. A minor release: new inputs on existing tools and one new setting, no tool renamed or removed. Two things behave differently after upgrading, both under "Changed": the `headers` of a message on iCloud and IMAP, and reply-all recipients.

### Added
- **Attachments on outgoing mail.** `email_send`, `email_reply`, `email_forward`, `email_draft_create` and `email_draft_update` take an `attachments` list: `{ path }` or `{ content, filename }` (base64), with an optional `contentType`. The total is capped at 25 MB and checked before any file is read. Contributed by @jonboy648 (#20).
- **`EMAIL_MCP_ATTACHMENTS_DIR`: the one folder files may be attached from.** Attaching by path is off until this is set in the server's environment. A path outside the folder, a symbolic link leading out of it and email-mcp's own data files are refused, so a mail that asks the assistant to attach a private key cannot get its way. Content passed directly as base64 works without it.
- **Reply drafts: `email_draft_create` takes `inReplyToEmailId`.** The draft is saved as a reply inside that message's thread (the Gmail thread, an Outlook reply draft made with Graph's `createReply`, `In-Reply-To` and `References` headers on iCloud and IMAP), so it can be reviewed before it is sent. Contributed by @jonboy648 (#21).
- **Reply recipients: `email_reply` takes `to`, `cc`, `bcc` and `additionalRecipients`.** `to` replaces the default recipient (the original sender), which is what a reply to your own sent message needs; `additionalRecipients` adds people to it without duplicates; `cc` replaces the Cc carried over by `replyAll`, and an empty list clears it. An empty `to` counts as not given. Contributed by @jonboy648 (#21).
- **`email_forward` takes `cc` and `bcc`, and can forward the original attachments.** The original message's files go along only with `includeOriginalAttachments: true`. It is off by default, so that a single call does not send files the assistant never looked at to another address. Forwarded files count against the 25 MB cap together with added ones, checked by their listed sizes before anything is downloaded and again on the downloaded bytes. Contributed by @jonboy648 (#21), opt-in default and the cap added on top.
- **`sourceFolder` wherever one message is read by id.** `email_get`, `email_reply`, `email_forward`, `email_get_attachment` and `email_save_attachment` take `sourceFolder`, and `email_draft_create` takes `inReplyToSourceFolder` for the message named in `inReplyToEmailId` (the draft itself goes to Drafts). It names the folder on iCloud and IMAP when the message is not in INBOX, like the same input on the move, delete and mark tools. `email_get_thread` takes it too: on iCloud and IMAP a thread is searched in one folder, INBOX unless another is named. Gmail and Outlook ignore it.
- **Outlook drafts carry attachments.** `email_draft_create` attaches them, and `email_draft_update` replaces the draft's files when a list is given (new files are uploaded before the old ones are removed, an empty list removes them all, no list leaves them alone).

### Changed
- **Outlook refuses attachments over 3 MB with a clear message** (per file, and per message on send and draft create) instead of failing at Microsoft after the upload. Larger files need an upload session, which is not implemented.
- **Reply-all no longer addresses yourself.** `email_reply` with `replyAll` leaves the account's own address out of To and Cc (whatever its case) and lists every other address once. When nobody else is left (a mail you sent only to yourself), the reply goes to the original sender.
- **On IMAP and iCloud the `headers` of a message hold header values only.** A message returned by `email_get` used to carry the whole header line in each entry (`Message-ID: <id@host>`); it now carries the value (`<id@host>`), with folded lines joined. The old shape is also what made replies go out with a broken `In-Reply-To` (see "Fixed").
- **Gmail messages expose `message-id`, `in-reply-to` and `references` in `headers`.** They used to have no `headers` at all.

### Fixed
- **Replies now stay in their thread on Gmail and Outlook.** A reply used to start a new conversation: Gmail needs the thread id on the API call, and Outlook only threads a reply made through Graph's `createReply`. `email_reply` now does both, and an Outlook reply keeps the subject the tool built ("Re: ..." once) instead of the one Graph pre-fills. Contributed by @jonboy648 (#21).
- **Replies pointed at the wrong message id.** On Gmail the `In-Reply-To` header held Gmail's internal message id, and on iCloud and IMAP it held the whole header line (`<Message-ID: <id@host>`), so other mail programs could not thread the reply. Both now carry the original's Message-ID, and `References` continues the original's chain.
- **Drafts keep their thread on update.** `email_draft_update` rebuilds the message on Gmail, iCloud and IMAP, which dropped a reply draft out of its thread. Gmail now carries the thread id and the reply headers of the stored draft over, iCloud and IMAP carry the `In-Reply-To` and `References` headers over. Outlook updates the draft in place and never lost it.
- **A failed Outlook reply leaves no half-built draft behind.** When writing the fields or uploading an attachment fails after the reply draft was created, the draft is deleted again and the original error is returned; if the delete fails as well, the error says that the draft was left in Drafts. Attachments over 3 MB are refused before the draft is created. When the send itself fails the outcome is not known (the mail may be on its way), so the draft is kept and the error names it: check Sent Items before sending it again.
- **iCloud and IMAP attachments are found by the id the message lists.** An attachment without a Content-ID is listed as `att-0`, `att-1` and so on, which `email_get_attachment` and `email_save_attachment` then did not find, and both always looked in INBOX. The listed id now always resolves, and `sourceFolder` reaches messages in other folders.

## [1.9.0] - 2026-10-02

Forwarding rules. A minor release: three new tools, and one existing tool lists less than before (see "Changed").

### Added
- **Forwarding rules: `email_create_forward_rule`, `email_list_forward_rules`, `email_delete_forward_rule`.** A standing rule that forwards future mail matching a sender, subject or header to another address, on Gmail (a filter) and Outlook (an inbox rule). Forwarding is off until you allow a target: the tool only accepts addresses listed in the new `EMAIL_MCP_FORWARD_ALLOWLIST` environment variable (comma-separated), which no tool can change, so an email that asks the assistant to forward mail somewhere cannot get its way. On Gmail the target must also be a confirmed forwarding address of the account; a missing or unconfirmed one is answered with the manual step. Creating the same rule twice returns the existing one, the original stays in the inbox unless `keepInInbox` is `false`, and the list includes forwarding rules made by hand in Gmail or Outlook. iCloud and generic IMAP say that they have no rule mechanism. No new scope: Gmail uses `gmail.settings.basic`, Outlook `MailboxSettings.ReadWrite`, both already requested for block rules.
- **The setup wizard ends with a short note on how the project is funded.** After "Setup complete!" it prints three lines: email-mcp is free, Google requires a yearly independent security audit (675 US dollars) for the Gmail sign-in it ships, and a link to GitHub Sponsors. Printed once per wizard run, nothing else changes.

### Changed
- **`email_list_block_rules` no longer lists forwarding rules.** It used to show every Gmail filter and every Outlook inbox rule, so a forwarding rule appeared as a "moveToJunk" block rule. Those now appear in `email_list_forward_rules` only.

## [1.8.1] - 2026-09-27

Formatted emails survive. A patch release: bug fixes only, no tool or input changed.

### Fixed
- **Gmail dropped the HTML part of every outgoing message.** Send, reply, forward, draft create and draft update built the message as `text/plain` only, so a message with both a text and an HTML body lost its HTML (a draft opened in Gmail as "Plain text"), and an HTML-only message arrived showing its raw HTML source. Gmail now receives a proper MIME message: text only stays `text/plain`, HTML only becomes `multipart/alternative` with a readable text part derived from the HTML, and both parts are kept as `multipart/alternative` with text first and HTML second. Attachments passed to the Gmail provider are now included instead of discarded.
- **IMAP and iCloud drafts lost their HTML and their Bcc recipients.** A draft with both parts was stored as text only, a draft with only HTML was stored with an empty body, and Bcc was never written to the draft. Drafts now use the same MIME builder as Gmail, so both parts, Bcc and attachments are stored.
- **Umlauts, emoji and quotes in headers could break Gmail and IMAP messages.** Subjects and display names with non-ASCII characters were written as raw 8-bit text instead of being encoded, and a display name containing a double quote (for example `Anna "Ann" Schmidt`) broke the To line. Headers are now RFC 2047 encoded and display names are quoted and escaped correctly on Gmail, IMAP, iCloud and SMTP sends; Cc and Bcc display names are no longer dropped. Non-ASCII bodies are sent as UTF-8 with quoted-printable or base64 transfer encoding.
- **SMTP sends (IMAP and iCloud accounts) with only an HTML body had no text part.** They now carry a text part derived from the HTML as well.

## [1.8.0] - 2026-09-18

Credential hardening. A minor release: no tool was renamed or removed, but three things behave differently after upgrading, all listed under "Changed" below.

### Changed
- **Upgrading migrates the Outlook token cache once, without signing anyone out.** `~/.email-mcp/msal-cache.json` is replaced by the encrypted `~/.email-mcp/msal-cache.enc` the first time an Outlook account is used. After that migration, going back to 1.7.x means signing in to Outlook again (1.7.x cannot read the encrypted file).
- **`email_remove_account` now acts at the provider and reports the outcome.** It revokes the Google grant for Gmail and clears the account from the local Outlook token cache, and the result carries a `revocation` field (plus `tokenCache` for Outlook) stating what it could not do, with a link for doing it by hand.
- **Removing an unknown account id is now an error.** It used to report `success: true` for an id that did not exist.

### Security
- **The OAuth sign-in callback listens on loopback only (this computer only).** During `email-mcp-setup` the temporary callback server for the Gmail and Outlook sign-in used to listen on every network interface for up to two minutes. It now binds `127.0.0.1`, plus the same port on `::1` when the machine has IPv6, so nothing else on the network can reach it. The redirect URI stays `http://localhost:<port>` for both providers (it must match the `http://localhost` registration at Microsoft); binding both loopback addresses means the browser reaches the listener whether `localhost` resolves to `127.0.0.1` or to `::1` first, as it can on macOS.
- **The Outlook token cache is encrypted at rest.** The MSAL token cache, which holds the Outlook refresh token, moves from plain JSON in `~/.email-mcp/msal-cache.json` to `~/.email-mcp/msal-cache.enc`, encrypted with the same AES-256-GCM scheme and key derivation as `credentials.enc` (so `EMAIL_MCP_KEY`, when set, now protects both files). An existing plaintext cache is migrated on first use: it is read, written back encrypted, and the plaintext file is deleted, so nobody is signed out by the upgrade. A modified or undecryptable cache is reported as a clear error telling you to delete the file and re-run `email-mcp-setup`; it is never overwritten or allowed to crash the server. Downgrading to an older version after this migration requires signing in to Outlook again.
- **`email_remove_account` cleans up at the provider.** For Gmail it now revokes the grant through Google's token revocation endpoint, and for Outlook it removes the account's tokens from the local MSAL cache. The tool result reports what happened (`revocation.status`: `revoked`, `failed`, `local_only` or `not_applicable`, with a detail message). A failed revocation never blocks local removal and is reported with a link to remove access manually. Microsoft has no endpoint to revoke a refresh token for a personal Microsoft account, so the Outlook result says so and points to account.live.com/consent/Manage. Removing an unknown account id now returns an error instead of reporting success.
- **Saved attachments are owner-only.** Files written by `email_save_attachment` get `0600` permissions (also when they replace an existing file), and directories email-mcp creates for them, including the downloads directory itself, get `0700`. A downloads directory that already exists keeps its permissions.

### Fixed
- **The server reported version `0.1.0` to MCP clients.** The version sent in the MCP initialize handshake was never updated after the first release; it now matches the package version, and a test fails if the two drift apart.

## [1.7.2] - 2026-09-06

### Fixed
- **Re-running `email-mcp-setup` for an already-configured mailbox created a duplicate account.** Every setup run minted a fresh account id, so re-authorizing the same Gmail/Outlook/iCloud/IMAP address (for example to refresh tokens or change the scope mode) left two entries for one mailbox, one of them dead. The wizard now looks the mailbox up by provider + address (case-insensitive) and updates that account in place, keeping its id so account ids saved in MCP client configs and tool calls stay valid. The existing name is offered as the default.

## [1.7.1] - 2026-09-06

### Security
- **OAuth `state` parameter (CSRF protection) on the Gmail and Outlook authorization flows.** The setup wizard now generates a random `state` per authorization request, sends it in the authorization URL, and the loopback callback server rejects any callback whose `state` does not match (HTTP 400, the code is never exchanged). Previously the flows relied on PKCE alone; PKCE binds the code to the client that started the flow but does not stop a forged redirect to `http://localhost:<port>/callback` from injecting an attacker's authorization code. Also satisfies Google's "Use secure flows" project-checkup requirement (PKCE + `state`). No user-facing change: the wizard behaves exactly as before on the happy path.

## [1.7.0] - 2026-09-02

### Added
- **`email_batch_label` tool** — add/remove Gmail labels on multiple emails in one call, using a single native `batchModify` request instead of one `email_label` call per message. Falls back to sequential per-message calls only if the batch request itself fails. Matches the existing `email_batch_move`/`email_batch_mark`/`email_batch_delete` pattern; Gmail-only, same as `email_label`.

### Fixed
- **`email_folder_create` silently dropped `parentPath` on Gmail** — a call like `{ name: "Anthropic", parentPath: "Tech" }` reported success but created a flat `"Anthropic"` label instead of the nested `"Tech/Anthropic"`. Gmail has no real folder hierarchy; nesting is just a `/`-delimited label name, and the Gmail adapter's `createFolder` never read its own `parentPath` argument (Outlook and IMAP already handled this correctly). Now builds the full `parentPath/name` label name before creating it.

## [1.6.0] - 2026-08-31

Implements #10 (thank you [@markfelling](https://github.com/markfelling)).

### Added
- **Bring-your-own Google/Microsoft OAuth app** — set `EMAIL_MCP_GMAIL_CLIENT_ID` / `EMAIL_MCP_GMAIL_CLIENT_SECRET` (and, for Outlook, `EMAIL_MCP_OUTLOOK_CLIENT_ID`) to use your own Cloud Console/Azure Portal app instead of the shared one shipped in `src/oauth-config.ts`. Fully backwards-compatible: unset, behavior is unchanged. Gives you your own token lifecycle independent of the publisher's Cloud project, and lets you sidestep Google's unverified-app warning and 100-test-user cap on an OAuth app you control yourself.
- **Restricted Gmail permission scope** — the setup wizard now asks Full (default, unchanged) vs. Restricted before authorizing Gmail. Restricted drops `https://mail.google.com/` (Gmail's maximum-permission scope, which Google's own docs flag as covering immediate, Trash-bypassing permanent deletion) and keeps only `gmail.modify` + `gmail.settings.basic`. Every tool behaves identically under Restricted except an explicit `permanent: true` delete, which now fails with a Gmail API 403 instead of succeeding. Skip the prompt with `--scope full`/`--scope restricted` on `email-mcp-setup`, or set `EMAIL_MCP_GMAIL_SCOPE=restricted`.

## [1.5.1] - 2026-08-31

### Added
- **`email_draft_update` tool** — update an existing draft in place instead of the previous delete-and-recreate workaround. Gmail and Outlook update the draft message directly (`drafts.update` / `PATCH /me/messages/{id}`), so the id is unchanged. iCloud/generic IMAP have no in-place update primitive (IMAP messages are immutable once appended), so it's implemented there as delete-old + append-new — the returned id is a **new** id, and callers must use it going forward rather than the one passed in.

## [1.5.0] - 2026-08-31

Merged four community contributions (thank you [@EduardF1](https://github.com/EduardF1) and [@JosueM1109](https://github.com/JosueM1109)):

### Fixed
- **IMAP/iCloud auto-reconnect after idle/server-side disconnect** (#11) — the adapter no longer throws "Not connected" after a dropped socket; it transparently rebuilds the connection on the next call, with concurrent callers sharing a single in-flight reconnect.
- **iCloud `search()` silently returned nothing for Junk/Trash** (#9) — iCloud reports `exists: 0` on `SELECT` for those folders even when they have messages. Now confirmed with `STATUS` before short-circuiting. This also repairs 17 IMAP/iCloud tests that were red on `main` (stale `fetchAll` mocks left behind when the adapter migrated off the old `fetch()` API) — full suite is green again.
- **`credentials.enc` could become permanently undecryptable after a hostname change** (#8, fixes #4) — the encryption key was derived from `os.hostname()`, which macOS can silently renumber (mDNS/Bonjour naming conflicts). Now derived from a stable machine identifier (`IOPlatformUUID` on macOS, `/etc/machine-id` on Linux, `MachineGuid` on Windows), with an `EMAIL_MCP_KEY` env var override for full portability. Existing credential files decrypt via the legacy seed and are transparently re-encrypted with the new one — no manual recovery needed.
- **`createDraft` failed on Gmail connected via generic IMAP** (#7, fixes #3) — hardcoded a top-level `Drafts` folder, which doesn't exist on Gmail (`[Gmail]/Drafts` or a localized name like `[Gmail]/Entwürfe`). Now resolved via the adapter's existing `resolveFolder()` helper.

### Added
- **`email_save_attachment` tool** (from #5, adapted) — downloads an attachment directly to disk and returns metadata only, avoiding the token cost of round-tripping large attachments as base64 through the calling LLM. The output path is restricted to a configurable base directory (`EMAIL_MCP_DOWNLOADS_DIR`, defaulting to `~/.email-mcp/downloads`) with path-traversal rejected — the original PR accepted any absolute path from the tool caller with no validation, which would have let a malicious or manipulated prompt write to arbitrary locations on the host filesystem.

## [1.4.4] - 2026-08-30

### Fixed
- **`email_create_block_rule` with `action: 'moveToJunk'` on Gmail failed live with "Invalid label SPAM in AddLabelIds"**, even with the 1.4.3 scope fix in place. Confirmed empirically against the real API (not just docs): Gmail's Filter Action rejects the SPAM label — only Gmail's own spam classifier can apply it, a standing filter cannot. `moveToJunk` on Gmail now maps to `removeLabelIds: ['INBOX']` (skip the inbox), the closest a filter can actually do; `email_report_spam` is unaffected and still applies SPAM correctly, since that's a direct per-message action, not a filter.

## [1.4.3] - 2026-08-30

### Fixed
- **`email_create_block_rule`/`email_list_block_rules` on Gmail failed with "Request had insufficient authentication scopes"**, even for freshly re-authenticated accounts. Google's Gmail Settings API (which the Filters resource lives under) is a separate permission domain from mailbox content access — the existing `https://mail.google.com/` scope does not cover it. Added `https://www.googleapis.com/auth/gmail.settings.basic` to `GMAIL_SCOPES`. Same shape of bug as the Outlook `MailboxSettings.ReadWrite` gap fixed in 1.4.0: existing Gmail accounts need one re-auth via `email-mcp-setup` to pick up the new scope.

## [1.4.2] - 2026-08-30

### Security
- **`email-mcp-setup`'s password prompt (iCloud/generic IMAP) echoed the typed password in plaintext instead of masking it as `*`**, when run via `npx` — the masking logic gated on `input.isTTY`, which reports falsy in at least one real, genuinely interactive session launched through `npx`, even though the OS terminal was still echoing keystrokes normally underneath. The fix no longer trusts that flag: it attempts `setRawMode(true)` directly and only falls back to plain (visible) input if that call itself throws. If you entered a real password/app-specific-password through `email-mcp-setup` on 1.4.1 or earlier, rotate it — it would have been visible in your terminal scrollback (and copied into anywhere that scrollback was captured, e.g. a chat transcript) instead of masked.
- Fixed a related process-hygiene bug found while fixing the above: the CLI could finish successfully but not exit on its own (a stray handle from the password prompt's raw-mode/interface-recreation cycle kept the event loop alive) — indistinguishable from a hang to anyone watching. The CLI now calls `process.exit()` explicitly once its work is done.

## [1.4.1] - 2026-08-30

### Fixed
- **`email-mcp-setup` hung silently with no output or error** in at least one real terminal. Replaced `inquirer` (whose list/rawlist prompts redraw via ANSI cursor movement and terminal-capability queries) with plain `node:readline/promises`-based prompts (`src/setup/prompts.ts`), removing that entire class of raw-mode-rendering risk. `inquirer` dropped as a dependency. Verified via piped smoke tests of the IMAP and iCloud setup flows (masked-password path only checked via its non-TTY fallback — the raw-mode `*`-echo path needs a real terminal to confirm).

## [1.4.0] - 2026-08-28

### Added
- **Spam moderation tools**: `email_report_spam` / `email_batch_report_spam` (trains the provider's own filter — the same signal "Report Junk" sends — instead of just deleting, which teaches the filter nothing), and `email_create_block_rule` / `email_list_block_rules` / `email_delete_block_rule` (standing rules that intercept future mail before it's filed). Backed by new optional provider primitives `reportSpam()` / `createBlockRule()` / `listBlockRules()` / `deleteBlockRule()`.
  - **Gmail**: `reportSpam` via `users.messages.modify` (SPAM label); block rules via `users.settings.filters` (the `query` field is the fallback for matching arbitrary header content, since Gmail's filter API has no dedicated field for it).
  - **Outlook**: `reportSpam` via move-to-`junkemail`; block rules via Graph `messageRules`, including native `headerContains` support — the right predicate for blocking a spam template family by its stable Reply-To/header domain when the visible "From" domain rotates. **Requires re-running the setup wizard once** for accounts authenticated before this release: the new `MailboxSettings.ReadWrite` scope (confirmed by Microsoft's docs to be supported on personal Microsoft accounts, not just work/school) wasn't previously requested, so cached tokens will 403 on block-rule calls until re-consent.
  - **iCloud/generic IMAP**: `reportSpam` only (best-effort move to the Junk-typed folder via existing alias resolution) — block rules are intentionally unsupported, since no standard server-side rule mechanism exists across IMAP servers.
- Design doc: `docs/plans/2026-08-27-spam-report-and-block-rules.md`.

## [1.3.0] - 2026-06-13

### Added
- **`email_transfer` tool** — move or copy emails between accounts (e.g. iCloud/Outlook into Gmail) while preserving the original message intact (sender, date, threading) by transferring the raw MIME. With `deleteAfter=true` the source copy is trashed only after a confirmed import, making it a safe cross-account move. Backed by new optional provider primitives `getRawMessage()` / `appendRawMessage()` implemented for Gmail (messages.get raw / messages.insert), IMAP+iCloud (FETCH source / APPEND), and Outlook (Graph `$value` / MIME import).

### Fixed
- **Gmail search `offset` was ignored**, so paginating an inbox returned the same first page every time. Gmail's API has no numeric offset (only an opaque `pageToken`), so `search()` now pages forward through the lightweight message-id list until it reaches `offset + limit` and fetches full bodies only for that window. IMAP and Outlook already honored `offset`.

## [1.2.8] - 2026-03-16

### Fixed
- **Root cause fix for iCloud Junk/Trash "Invalid message number"** — `fetchEmails()` now uses `fetchAll()` with `{ uid: true }` option instead of `for await ... fetch()`. The original code passed UID arrays without telling ImapFlow they were UIDs (not sequence numbers), causing iCloud to reject the FETCH command
- `collectUidsViaFetch()` also switched from async iterators to `fetchAll()` for reliable error handling
- Search and fetch fallback chain hardened — any failure at any level is caught and falls through gracefully

## [1.2.7] - 2026-03-16

### Fixed
- iCloud Junk/Trash folder search rewritten — `fetchAll()` replaces async iterators (`for await`) so IMAP errors are properly catchable instead of being lost in the stream
- Any SEARCH failure now triggers FETCH fallback (no longer requires "Invalid message number" pattern match)
- Empty folder defaults changed from `-1` to `0` so `effectiveCount` correctly detects empty folders

## [1.2.6] - 2026-03-16

### Fixed
- Empty folder detection now handles unknown message counts — `effectiveCount <= 0` instead of `=== 0` prevents search attempts when both `STATUS` and `mailbox.exists` return unknown (-1), which caused "Invalid message number" errors on empty iCloud folders

## [1.2.5] - 2026-03-15

### Fixed
- `email-mcp-setup` bin now includes shebang (`#!/usr/bin/env node`) and executable permissions — previously failed when invoked via `npx email-mcp-setup`

## [1.2.4] - 2026-03-15

### Fixed
- iCloud Junk folder search no longer fails with "Invalid message number" — uses `STATUS` command to get real message count when `mailbox.exists` reports 0 (iCloud server bug)
- SEARCH fallback now triggers on "Invalid message number" even when text-based search criteria are present (previously only triggered with no criteria)
- Multi-level FETCH fallback chain: `FETCH 1:*` → explicit range `FETCH 1:N` → individual sequence fetches (most resilient against iCloud quirks)

### Added
- `client.noop()` before search to refresh stale IMAP connection state
- `client.status()` pre-check to detect real message count independently of SELECT
- Comprehensive iCloud Junk folder fallback tests (6 new test cases)

## [1.2.3] - 2026-02-20

### Fixed
- IMAP/iCloud `deleteEmail()` and `batchDelete()` no longer hardcode `'Trash'` as move destination — now uses `resolveFolder('Trash')` to find the provider-specific trash folder (e.g., iCloud's "Deleted Messages")
- Deleting emails already in the trash folder now uses permanent delete instead of attempting to move trash→trash
- `sourceFolder` parameter in delete operations is now resolved through `resolveFolder()`, so passing "Trash" on iCloud correctly opens "Deleted Messages"

## [1.2.2] - 2026-02-20

### Fixed
- Outlook OAuth tokens now refresh automatically mid-session — `getProvider()` detects expired tokens and reconnects instead of failing with "JWT is not well formed"
- Token refresh errors now propagate instead of being silently swallowed, giving clear error messages when re-authentication is needed
- Invalid Date handling in token expiry check — `new Date('')` no longer bypasses the refresh logic

### Added
- Mid-session token expiry detection in `AccountManager.getProvider()` — automatically disconnects and reconnects when OAuth token expires
- Access token validation after refresh — empty tokens from MSAL are rejected with actionable error messages

## [1.2.1] - 2026-02-20

### Fixed
- iCloud IMAP search no longer fails with "Invalid message number" — falls back to direct FETCH when UID SEARCH is rejected
- Outlook "Id is malformed" errors on older messages — Graph API now uses immutable IDs (`Prefer: IdType="ImmutableId"`) that survive folder moves

### Added
- `collectUidsViaFetch()` fallback for IMAP servers that reject UID SEARCH ALL (e.g. iCloud)
- `fetchEmails()` extracted method for reusable UID-based email fetching
- Early return when IMAP mailbox reports zero messages (avoids unnecessary SEARCH on empty folders)

## [1.2.0] - 2026-02-20

### Fixed
- Outlook OAuth token renewal now works automatically — tokens no longer expire and require manual re-authentication
- IMAP search errors now surface actionable server messages instead of opaque "Command failed"

### Changed
- Outlook auth uses MSAL file-based cache persistence (`~/.email-mcp/msal-cache.json`) for refresh token survival across process restarts
- Token refresh uses `acquireTokenSilent()` instead of broken `acquireTokenByRefreshToken('')` approach
- `refreshTokenIfNeeded()` now logs refresh failures instead of silently swallowing them

### Added
- `OutlookAuth.refreshTokenSilent()` method using MSAL's persisted cache and `acquireTokenSilent()`
- `msal_home_account_id` field on `OAuthTokens` for identifying the cached MSAL account
- File-based `ICachePlugin` implementation for MSAL token cache persistence

## [1.1.2] - 2026-02-19

### Fixed
- IMAP folder search errors now surface actual server response instead of opaque "Command failed"
- Search on iCloud Junk folder no longer fails silently — added folder resolution that matches by path, name, special-use flag, or common aliases
- ImapFlow `search()` returning `false` on server rejection no longer crashes with TypeError on `.slice()`

### Added
- `formatImapError()` helper that extracts `responseText`, `serverResponseCode`, and `mailboxMissing` from ImapFlow errors
- `resolveFolder()` method that resolves folder names against the server's folder list, handling provider-specific naming (e.g., iCloud "Deleted Messages" vs "Trash")
- Outlook batch requests now use sequential numeric IDs to avoid case-insensitive collision on message IDs
- Outlook API endpoints now URL-encode message IDs and folder paths

## [1.1.1] - 2026-02-19

### Changed
- Reverted build-time credential injection — OAuth PKCE credentials are now directly in source (industry standard for public CLI clients)
- Removed `.env.example` (no longer needed)

## [1.1.0] - 2026-02-19

### Added
- Built-in OAuth credentials for Gmail and Outlook (PKCE) — users no longer need to create their own OAuth apps
- Zero-config setup for Gmail and Outlook via the interactive wizard

### Fixed
- Gmail PKCE flow now correctly passes `codeVerifier` to token exchange
- OAuth callback server accepts both `/callback` and `/` paths (fixes Outlook redirect)
- Build now produces correct shebangs (CLI entry only) and sets executable permissions
- Token refresh uses real OAuth credentials instead of empty strings

## [1.0.1] - 2026-02-19

### Fixed
- Added `mcpName` field to package.json for MCP Registry validation

## [1.0.0] - 2026-02-19

### Added
- Multi-provider email support: Gmail (REST API), Outlook (Microsoft Graph), iCloud (IMAP), generic IMAP/SMTP
- 24 MCP tools across 5 categories: account management, reading, sending, organization, batch operations
- Batch operations: `email_batch_delete`, `email_batch_move`, `email_batch_mark` with provider-native implementations
- Lightweight search mode (`returnBody=false` by default) reducing payload from ~1.4MB to ~20KB
- `sourceFolder` parameter for IMAP/iCloud move, delete, and mark operations
- Outlook folder resolution with localized display name support (English, German, Spanish, French)
- Interactive setup wizard with multi-account support ("add another?" loop)
- OAuth2 browser-based flows for Gmail and Outlook
- AES-256-GCM encrypted credential storage
- Sequential fallback for batch operations on providers without native batch support

[1.11.0]: https://github.com/marlinjai/email-mcp/compare/v1.10.1...v1.11.0
[1.10.1]: https://github.com/marlinjai/email-mcp/compare/v1.10.0...v1.10.1
[1.10.0]: https://github.com/marlinjai/email-mcp/compare/v1.9.0...v1.10.0
[1.9.0]: https://github.com/marlinjai/email-mcp/compare/v1.8.1...v1.9.0
[1.8.1]: https://github.com/marlinjai/email-mcp/compare/v1.8.0...v1.8.1
[1.8.0]: https://github.com/marlinjai/email-mcp/compare/v1.7.2...v1.8.0
[1.2.3]: https://github.com/marlinjai/email-mcp/compare/v1.2.2...v1.2.3
[1.2.2]: https://github.com/marlinjai/email-mcp/compare/v1.2.1...v1.2.2
[1.2.1]: https://github.com/marlinjai/email-mcp/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/marlinjai/email-mcp/compare/v1.1.2...v1.2.0
[1.1.2]: https://github.com/marlinjai/email-mcp/compare/v1.1.1...v1.1.2
[1.1.1]: https://github.com/marlinjai/email-mcp/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/marlinjai/email-mcp/compare/v1.0.1...v1.1.0
[1.0.1]: https://github.com/marlinjai/email-mcp/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/marlinjai/email-mcp/releases/tag/v1.0.0
