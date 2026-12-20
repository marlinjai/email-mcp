---
title: email-mcp
layout: overview
description: An open source MCP server that lets Claude Code, Claude Desktop, Cursor and other AI assistants work in your Gmail, Outlook, iCloud and IMAP mailboxes
order: 0
type: documentation
summary: email-mcp is an open source Model Context Protocol (MCP) server, a small program that gives an AI (artificial intelligence) assistant tools for your mailboxes. With it, Claude Code, Claude Desktop, Cursor or any other MCP client can search, read, draft, send and clean up mail in Gmail, Outlook, iCloud and any mailbox that speaks IMAP (Internet Message Access Protocol). It runs on your own computer and talks straight to your mail provider, with no email-mcp server in between and no account to create.
audience: People who already work with an AI assistant and want it to handle mail, for example "find the invoice from March and save the PDF", "draft replies to the three people waiting on me", "archive every newsletter older than a week".
features:
  - title: Four providers, one tool set
    description: 36 tools over the Gmail API, Microsoft Graph, iCloud and IMAP, so one assistant works across several mailboxes at once.
    href: ./tools/index.md
  - title: Search and read
    description: Compact search results by default, full messages and threads on request, attachments saved straight to disk.
    href: ./tools/reading.md
  - title: Send, reply and draft
    description: Replies stay in their thread, Gmail adds your signature, attachments come from one folder you choose.
    href: ./tools/sending.md
  - title: Organize in bulk
    description: Delete, move, mark and label up to 1,000 messages in one call, and copy or move mail between accounts with sender, date and thread intact.
    href: ./tools/batch.md
  - title: Spam and block rules
    description: Report spam and set standing rules that keep a sender out of your inbox (Gmail and Outlook).
    href: ./tools/moderation.md
  - title: Forwarding rules
    description: Forward future mail to an address you allow, for example invoices to your bookkeeping (Gmail and Outlook).
    href: ./tools/forwarding.md
  - title: Limits you set
    description: Switch tools off in your MCP client, and choose the one folder files may be attached from and the addresses mail may be forwarded to.
    href: ./guides/permissions.md
access: |-
  email-mcp is published on npm as `@marlinjai/email-mcp` ([package page on npm](https://www.npmjs.com/package/@marlinjai/email-mcp)) and needs Node.js 22 or later. There is nothing to install globally: `npx` fetches it when your MCP client starts it. To add a mailbox and connect your client, run `npx -y @marlinjai/email-mcp@latest setup`.

  Your sign-ins are stored on your computer, encrypted. See [Where your credentials are stored](./concepts/credentials.md).
quickstart: ./quickstart.md
reference: ./tools/index.md
anchors:
  access: install
---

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
- [Copy or move mail between accounts](./tools/organizing#email_transfer): with
  sender, date and thread intact.
- [Troubleshooting](./troubleshooting): the problems people meet most often.

email-mcp is a server for the [Model Context Protocol](https://modelcontextprotocol.io). The source is on [GitHub](https://github.com/marlinjai/email-mcp) under the MIT
license; the [changelog](https://github.com/marlinjai/email-mcp/blob/main/CHANGELOG.md)
lists every release.
