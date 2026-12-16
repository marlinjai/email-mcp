---
title: email-mcp
description: An open source MCP server that lets Claude Code, Claude Desktop, Cursor and other AI assistants work in your Gmail, Outlook, iCloud and IMAP mailboxes
order: 0
type: documentation
---

# email-mcp

email-mcp is an open source [Model Context Protocol](https://modelcontextprotocol.io)
(MCP) server: a small program that gives an AI assistant tools for your mailboxes.
With it, Claude Code, Claude Desktop, Cursor or any other MCP client can search,
read, draft, send and clean up mail in Gmail, Outlook, iCloud and any mailbox that
speaks IMAP (Internet Message Access Protocol, the standard way mail programs read
a mailbox).

It runs on your own computer and talks straight to your mail provider. There is no
email-mcp server in between and no account to create. Your sign-ins are stored on
your computer, encrypted.

It is for people who already work with an AI assistant and want it to handle mail:
"find the invoice from March and save the PDF", "draft replies to the three people
waiting on me", "archive every newsletter older than a week", "move this thread
from my old Outlook into Gmail".

## Features

- [Four providers, one tool set](./tools/index): 36 tools over the Gmail API,
  Microsoft Graph, iCloud and IMAP, so one assistant works across several
  mailboxes at once.
- [Search and read](./tools/reading): compact search results by default, full
  messages and threads on request, attachments saved straight to disk.
- [Send, reply and draft](./tools/sending): replies stay in their thread, Gmail
  adds your signature, attachments from one folder you choose.
- [Organize in bulk](./tools/batch): delete, move, mark and label up to 1,000
  messages in one call; [copy or move mail between accounts](./tools/organizing#email_transfer)
  with sender, date and thread intact.
- [Spam and block rules](./tools/moderation): report spam and set standing rules
  that keep a sender out of your inbox (Gmail and Outlook).
- [Forwarding rules](./tools/forwarding): forward future mail to an address you
  allow, for example invoices to your bookkeeping (Gmail and Outlook).
- [Limits you set](./guides/permissions): switch tools off in your MCP client,
  and choose the one folder files may be attached from and the addresses mail
  may be forwarded to.

## Install

email-mcp is published on npm as
[`@marlinjai/email-mcp`](https://www.npmjs.com/package/@marlinjai/email-mcp) and
needs Node.js 22 or later. There is nothing to install globally: `npx` fetches
it when your MCP client starts it.

```bash
npx -y @marlinjai/email-mcp@latest setup
```

## Start here

- [Quickstart](./quickstart): add a mailbox, connect Claude Code and ask your
  first question, in about ten minutes.
- [Add your accounts](./guides/accounts): Gmail, Outlook, iCloud and IMAP, step
  by step.
- [Connect your MCP client](./guides/clients): Claude Code, Claude Desktop,
  Cursor and others, and every setting the server reads.
- [Where your credentials are stored](./concepts/credentials): what is kept on
  your computer, how it is encrypted, and how to remove it.
- [Tool reference](./tools/index): every tool, its parameters, what it returns,
  what it can change and which providers support it.
- [Troubleshooting](./troubleshooting): the problems people meet most often.

The source is on [GitHub](https://github.com/marlinjai/email-mcp) under the MIT
license; the [changelog](https://github.com/marlinjai/email-mcp/blob/main/CHANGELOG.md)
lists every release.
