---
title: Ready-to-use visibility material for email-mcp
summary: >
  Listing entries, launch post drafts and an article outline for the organic
  visibility plan. Drafts only: nothing here is posted or submitted without
  Marlin's explicit go, one item at a time.
type: documentation
tags: [email-mcp, adoption, visibility]
projects: [email-mcp]
date: 2026-12-03
---

# Ready-to-use visibility material

Belongs to [the organic visibility plan](../plans/2026-12-03-organic-visibility.md).
Every text below is a draft for Marlin to post himself. All examples use invented
data; never replace them with real mail. Every claim is factual and can be checked
against the README, the code or the public demo; there are no personal anecdotes. Add
a first-person story only if Marlin writes or confirms it himself.

Assets:

- Social preview, 1280 x 640: `assets/social-preview.png` (source: `assets/social-preview.html`)
- Demo screenshot, invented inbox: `assets/demo-inbox-cleanup.png`
- Live demo: https://email.lumitra.co/demo/
- Install: `npx -y @marlinjai/email-mcp@latest setup`

## One-line descriptions

- **Short (directories, 80 characters):** Email for AI assistants: Gmail, Outlook, iCloud and IMAP, run locally.
- **Medium (awesome lists):** Unified email across Gmail, Outlook, iCloud and generic IMAP: search, send, organize and batch-manage mail, with encrypted local credentials and allow-lists for attachments and forwarding.
- **Long (registry pages, Smithery, PulseMCP):** email-mcp is an open source Model Context Protocol server that gives Claude Code, Claude Desktop, Cursor or any MCP client 36 tools for Gmail, Outlook, iCloud and IMAP: search, read, threaded replies, drafts, batch archive and delete, spam reports, block and forwarding rules, and moving mail between accounts. It runs on your machine and talks straight to your provider; credentials are encrypted at rest. Attachments only come from one folder you name, and forwarding only reaches addresses you allow-list.

## Awesome-list entries

appcypher/awesome-mcp-servers, under "Communication" (match the list's existing format before opening the pull request):

```markdown
- <img src="https://github.com/marlinjai.png" height="14"/> [email-mcp](https://github.com/marlinjai/email-mcp) - Unified email across Gmail, Outlook, iCloud and IMAP: search, send, organize and batch-manage mail from any MCP client, with encrypted local credentials.
```

wong2/awesome-mcp-servers, under "Community Servers":

```markdown
- **[email-mcp](https://github.com/marlinjai/email-mcp)** - Gmail, Outlook, iCloud and IMAP in one local server: search, threaded replies, drafts, batch cleanup, block and forwarding rules.
```

Pull request title for both: `Add email-mcp (Gmail, Outlook, iCloud and IMAP)`.

## r/mcp post

**Title:** email-mcp: one open source MCP server for Gmail, Outlook, iCloud and IMAP

**Body:**

email-mcp connects an AI assistant to Gmail (through the Gmail API), Outlook (Microsoft Graph), iCloud and any IMAP mailbox with one set of tools, so a single assistant session can work across several accounts at once.

email-mcp gives your assistant 36 tools: search, read, threaded replies, drafts, batch archive and delete (up to 1,000 per call on Gmail), spam reports, block rules, and moving mail between accounts with the original sender and date intact.

An assistant that reads mail can be told by a mail to do things. So attachments only come from one folder you name, and forwarding rules only reach addresses you allow-listed yourself, both in the server's environment where no tool can change them. And if you want to start read-only, the README has a Claude Code `deny` list that leaves only the 13 reading tools.

It runs locally as a stdio server, talks directly to each provider, and is MIT licensed.

- Repo: https://github.com/marlinjai/email-mcp
- Demo with an invented inbox: https://email.lumitra.co/demo/
- Try it: `npx -y @marlinjai/email-mcp@latest setup`

One honest caveat: Google hasn't finished verifying the shared Gmail sign-in yet, so for Gmail you need your own Google Cloud OAuth client for now. iCloud, Outlook and IMAP work out of the box.

What would you want an email MCP server to do that this one doesn't?

## r/ClaudeAI post

**Title:** Archiving 312 newsletters in one tool call with Claude Code (demo inbox)

**Body:** Same core as the r/mcp post, opening with the use case instead of the provider list:

"Archive every newsletter older than a week and block the three senders I never open." In the public demo that is one request: one search, one batch move, three block rules, and the invented inbox drops from 1,248 to 936 messages. Anyone can replay it at https://email.lumitra.co/demo/.

Then the provider paragraph, the read-only `deny` tip, the links and the Gmail caveat as above.

## Show HN

**Title:** Show HN: email-mcp, one local MCP server for Gmail, Outlook, iCloud and IMAP

**Text:**

email-mcp lets an AI assistant (Claude Code, Claude Desktop, Cursor, anything that speaks the Model Context Protocol) work with your mail across Gmail, Outlook, iCloud and plain IMAP. It runs on your machine and uses each provider's own API: the Gmail API, Microsoft Graph, IMAP for the rest.

Design points, each documented in the README:

- Compact search by default: headers only, about 20 KB instead of 1.4 MB for the same results, so a long session doesn't burn its context on bodies it never reads.
- Batch tools that match the provider: one Gmail call for up to 1,000 messages, batches of 20 on Outlook, Unique Identifier (UID) ranges on IMAP.
- Prompt injection by mail is a real risk for anything that reads mail and can act. File attachments are limited to one folder and forwarding to an allow-list, both set outside the reach of the tools.
- Credentials are AES-256-GCM encrypted at rest, keyed to the machine or to a passphrase you set.

Known limits: Google's verification of the shared Gmail sign-in is still running, so Gmail currently needs your own OAuth client. Outlook attachments are capped at 3 MB per message. There's no hosted mode; issue #43 asks for one, and feedback on whether people want it is welcome there.

Repo: https://github.com/marlinjai/email-mcp · Demo: https://email.lumitra.co/demo/

## Article outline (dev.to, and a section on email.lumitra.co)

**Working title:** Clean up 1,000 newsletters with Claude Code, without giving it the keys to your inbox

1. The problem in one paragraph: the inbox chores you'd hand to an assistant, and why "just give it access" makes people nervous.
2. Install in three commands (setup, `claude mcp add`, first read-only question), copied from the README.
3. Start read-only: the `deny` list, and what it removes from the session.
4. The cleanup: search newsletters, look at the compact results, then allow `email_batch_move` and archive in one call. Screenshots from the demo inbox only.
5. Make it stick: a block rule for the senders you never open, and how to list and delete it later.
6. Why the guardrails exist: a mail that asks your assistant to forward everything, and what happens (the allow-list refuses it).
7. Honest limits and the Gmail verification status.

## Listing checklist

| Place | How | Needs |
|---|---|---|
| Official MCP Registry | `mcp-publisher login github`, then `mcp-publisher publish` in the repository root | Marlin's GitHub sign-in |
| Smithery | smithery.ai, "Add server", point at the GitHub repository | GitHub sign-in |
| PulseMCP | pulsemcp.com submission form | an email address for the listing |
| appcypher and wong2 awesome lists | one pull request each, entries above | GitHub |
