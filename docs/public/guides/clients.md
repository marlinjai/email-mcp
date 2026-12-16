---
title: Connect your MCP client
description: Configure Claude Code, Claude Desktop, Cursor or any other MCP client to start email-mcp, and every setting the server reads
order: 3
type: documentation
---

# Connect your MCP client

Your MCP client starts email-mcp itself, as a local program that it talks to
over standard input and output. Every client needs the same command:

```bash
npx -y @marlinjai/email-mcp@latest
```

Add your accounts first ([Add your accounts](./accounts)): the client starts the
server in the background, where it cannot ask you anything. A server started
with no accounts still runs, and `email_list_accounts` returns an empty list.

The examples name the server `email`. Your client then shows the tools as, for
example, `mcp__email__email_search` in Claude Code; the
[read-only settings](./permissions#start-read-only) depend on that name.

## Claude Code

```bash
claude mcp add email -- npx -y @marlinjai/email-mcp@latest
```

This adds the server for the current project. Add `--scope user` to have it in
every project. Settings go in with `-e`, one per variable, before the `--`:

```bash
claude mcp add email --scope user \
  -e EMAIL_MCP_ATTACHMENTS_DIR=~/Documents/email-outbox \
  -- npx -y @marlinjai/email-mcp@latest
```

Start a new Claude Code session afterwards; `/mcp` shows whether `email` is
connected.

## Claude Desktop

Open **Settings**, **Developer**, **Edit Config**, which opens
`claude_desktop_config.json` (on macOS in
`~/Library/Application Support/Claude/`, on Windows in `%APPDATA%\Claude\`), and
add:

```json
{
  "mcpServers": {
    "email": {
      "command": "npx",
      "args": ["-y", "@marlinjai/email-mcp@latest"]
    }
  }
}
```

Quit and reopen Claude Desktop.

## Cursor and other clients

Cursor reads the same structure from `~/.cursor/mcp.json` (every project) or
`.cursor/mcp.json` in a project. Any client that can start a local (stdio) MCP
server takes the same `command` and `args`; put settings in its `env` block:

```json
{
  "mcpServers": {
    "email": {
      "command": "npx",
      "args": ["-y", "@marlinjai/email-mcp@latest"],
      "env": {
        "EMAIL_MCP_ATTACHMENTS_DIR": "~/Documents/email-outbox",
        "EMAIL_MCP_FORWARD_ALLOWLIST": "bookkeeping@example.com"
      }
    }
  }
}
```

## Pin a version

`@latest` fetches the newest release each time the client starts the server.
To stay on one release and update on your own schedule, name it instead, for
example `@marlinjai/email-mcp@1.11.0`. Releases are listed in the
[changelog](https://github.com/marlinjai/email-mcp/blob/main/CHANGELOG.md).

## Settings

The server reads these environment variables. Set them in the client
configuration (`env`, or `-e` for Claude Code), not in your shell: the client
starts the server, and only its configuration reaches it. A leading `~` in a
folder setting means your home folder.

| Variable | Default | What it does |
|---|---|---|
| `EMAIL_MCP_ATTACHMENTS_DIR` | not set: attaching files by path is off | The one folder the sending tools may attach files from. See [Limit what the assistant can do](./permissions#attachments). |
| `EMAIL_MCP_FORWARD_ALLOWLIST` | not set: forwarding rules are off | Comma-separated addresses that `email_create_forward_rule` may forward to. See [Limit what the assistant can do](./permissions#forwarding). |
| `EMAIL_MCP_DOWNLOADS_DIR` | `~/.email-mcp/downloads` | The folder `email_save_attachment` writes into. |
| `EMAIL_MCP_KEY` | not set: a key derived from this computer | A passphrase for encrypting the stored credentials. See [Where your credentials are stored](../concepts/credentials#the-encryption-key). Set it for the wizard too. |
| `EMAIL_MCP_GMAIL_CLIENT_ID`, `EMAIL_MCP_GMAIL_CLIENT_SECRET` | the shared Google sign-in | Your own Google OAuth client. Needed by the wizard and by the server, which refreshes Gmail access with it. See [Gmail](./accounts#your-own-google-cloud-project-needed-for-most-gmail-users-today). |
| `EMAIL_MCP_OUTLOOK_CLIENT_ID` | the shared Microsoft sign-in | Your own Microsoft app registration, for the wizard and the server. |
| `EMAIL_MCP_GMAIL_SCOPE` | `full` | Wizard only: `restricted` picks the Gmail scope without asking. |

A change to any of them takes effect when the client restarts the server.

## Next

- [Limit what the assistant can do](./permissions).
- [Tool reference](../tools/index).
