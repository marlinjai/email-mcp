---
title: Quickstart
description: Add a mailbox, connect Claude Code and ask your first question, in about ten minutes
order: 1
type: documentation
---

# Quickstart

In about ten minutes you add a mailbox, connect it to Claude Code, and ask the
assistant a question that only reads. The same steps work for any MCP client;
only step 2 differs (see [Connect your MCP client](./guides/clients)).

**Before you start:**

- **Node.js 22 or later.** Check with `node --version`; install it from
  [nodejs.org](https://nodejs.org) if needed.
- **[Claude Code](https://docs.anthropic.com/en/docs/claude-code)**, or another
  MCP client.
- **A mailbox.** The quickest to connect are **iCloud** (with an app-specific
  password, see [iCloud](./guides/accounts#icloud)), **Outlook.com** (browser
  sign-in) and **any IMAP mailbox**. Gmail works too, but for now most people
  need their own Google Cloud project for it first
  ([how](./guides/accounts#your-own-google-cloud-project-needed-for-most-gmail-users-today)).

## 1. Add a mailbox

Run the setup wizard in a terminal:

```bash
npx -y @marlinjai/email-mcp@latest setup
```

Choose your provider by number and answer the questions. For an IMAP mailbox
that looks like this (your answers after each question):

```text
Select provider:
  1) Gmail
  2) Outlook
  3) iCloud
  4) Other IMAP
Enter a number: 4

--- Generic IMAP Setup ---

Email address: jane@example.com
IMAP host: imap.example.com
IMAP port: (993) 993
Use TLS? (Y/n) y
Password: ********
Configure SMTP (for sending)? (y/N) y
SMTP host: smtp.example.com
SMTP port: (587) 587
Account name: (IMAP) Work

Testing connection...
Connection successful! Found 6 folder(s).
Account "Work" saved (id: 0b6c...).
Would you like to add another email account? (y/N) n
```

**Check:** the wizard prints `Connection successful!` and `Account "..." saved`.
If the test fails, the account is saved anyway; see
[Troubleshooting](./troubleshooting#setup), then run the wizard again for the
same address.

## 2. Connect Claude Code

```bash
claude mcp add email --scope user -- npx -y @marlinjai/email-mcp@latest
```

**Check:** Claude Code answers
`Added stdio MCP server email with command: npx -y @marlinjai/email-mcp@latest to user config`.
Start a new Claude Code session and run `/mcp`: `email` is listed as connected.

## 3. Optional: start read-only

To be sure nothing is sent, moved or deleted while you try it out, add the deny
list from [Start read-only](./guides/permissions#start-read-only) to
`~/.claude/settings.json` before the next step. It leaves only the 13 tools that
read.

## 4. Ask something that only reads

In the new session, type:

> List my email accounts, then show me the five newest unread messages in my
> inbox. Don't change anything.

**Check:** the assistant calls `email_list_accounts` and then `email_search` with
`unreadOnly: true` and `limit: 5`, and shows sender, subject and date of each
message, newest first, without their bodies. Claude Code asks for your approval
before the first call of each tool unless you allowed it.

## Next steps

- [Add more accounts](./guides/accounts): run the wizard again; the assistant
  works across all of them.
- [Limit what the assistant can do](./guides/permissions), then try a task that
  changes something: "archive every newsletter older than a week".
- [Tool reference](./tools/index): all 36 tools and what each can change.
- [Where your credentials are stored](./concepts/credentials).
