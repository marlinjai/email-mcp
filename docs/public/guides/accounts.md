---
title: Add your accounts
description: Connect Gmail, Outlook, iCloud and IMAP mailboxes with the setup wizard, and list, update or remove them
order: 2
type: documentation
---

# Add your accounts

Accounts are added with the setup wizard, a short question-and-answer program in
your terminal. Run it once per mailbox; after each account it asks whether to add
another.

```bash
npx -y @marlinjai/email-mcp@latest setup
```

The wizard asks which provider to use (1 Gmail, 2 Outlook, 3 iCloud, 4 Other
IMAP), connects to the mailbox to test it, and saves the account under a name
you choose. Each account gets an id; the assistant uses it to tell your
mailboxes apart.

`npx -y -p @marlinjai/email-mcp@latest email-mcp-setup` starts the same wizard.
Keep the `-p`: the package has two programs, and
`npx -y @marlinjai/email-mcp@latest email-mcp-setup` without it starts the
server instead, which then waits silently for an MCP client. A bare
`npx email-mcp-setup` fails, because no npm package has that name.

## Gmail

The wizard signs you in through your browser with Google, so email-mcp never sees
your password.

1. Choose **1** (Gmail).
2. Choose the permission scope:
   - **Full** (the default): everything email-mcp can do, including deleting
     messages permanently, past the trash.
   - **Restricted**: read, send, label, archive and move to trash, but no
     permanent delete. Every tool works the same, except that a delete with
     `permanent: true` fails at Google.
3. Your browser opens Google's sign-in. Choose the account and allow access. If
   the browser does not open, copy the address the wizard prints.
4. Back in the terminal the wizard prints `Authenticated as` your address, asks
   for an account name, tests the connection and saves the account.

To skip the scope question, pass `--scope full` or `--scope restricted`, or set
`EMAIL_MCP_GMAIL_SCOPE` to `full` or `restricted` where the wizard runs (from
version 1.11.2; `--scope` wins over the variable).

Both scopes also include Gmail's basic settings permission, which the block-rule
and forwarding-rule tools use, and which lets the sending tools read your
signature.

### Your own Google Cloud project (needed for most Gmail users today)

Google is still verifying the sign-in that email-mcp ships with. Until that is
finished, Google only admits the accounts on its test list, and everyone else
sees "has not completed the Google verification process". The current status is
on [email.lumitra.co](https://email.lumitra.co/privacy#google-verification).

Until then, use a Google Cloud project of your own:

1. In the [Google Cloud Console](https://console.cloud.google.com/), create a
   project and enable the **Gmail API**.
2. Configure the OAuth consent screen and add your own Gmail address as a test
   user.
3. Create an OAuth client of type **Desktop app**.
4. Run the wizard with that client's id and secret in the environment:

   ```bash
   EMAIL_MCP_GMAIL_CLIENT_ID=your-client-id \
   EMAIL_MCP_GMAIL_CLIENT_SECRET=your-client-secret \
   npx -y @marlinjai/email-mcp@latest setup
   ```

5. Put the same two variables in the `env` of your MCP client configuration
   (see [Connect your MCP client](./clients)): the server refreshes the Google
   access token with them.

## Outlook

The wizard signs you in through your browser with Microsoft.

1. Choose **2** (Outlook).
2. Your browser opens Microsoft's sign-in. Sign in and allow access to read and
   write mail, send mail and manage mailbox settings.
3. The wizard prints `Authenticated as` your address, asks for an account name,
   tests the connection and saves the account.

Outlook here means **personal Microsoft accounts** (Outlook.com, Hotmail, Live).
email-mcp signs in through Microsoft's endpoint for personal accounts, so work
or school Microsoft 365 mailboxes cannot be added.

Accounts added before the block-rule tools existed lack the mailbox settings
permission; run the wizard again for that mailbox once to grant it. To use an
app registration of your own, register one in the
[Azure portal](https://portal.azure.com/) for personal Microsoft accounts with
the delegated permissions `Mail.ReadWrite`, `Mail.Send`,
`MailboxSettings.ReadWrite` and `offline_access`, and set
`EMAIL_MCP_OUTLOOK_CLIENT_ID` for the wizard and in your MCP client
configuration.

## iCloud

iCloud Mail uses an app-specific password, a separate password Apple generates
for one program, never your Apple Account password.

1. Sign in at [appleid.apple.com](https://appleid.apple.com/account/manage),
   open **Sign-In and Security**, then **App-Specific Passwords**, and generate
   one.
2. Run the wizard and choose **3** (iCloud).
3. Enter your iCloud address and the app-specific password. The iCloud server
   settings are filled in for you.

## Any IMAP mailbox

For any other provider that offers IMAP (a web host, a company mail server):

1. Look up the IMAP server name and port in your provider's help (usually port
   993 with TLS, Transport Layer Security), and the SMTP (Simple Mail Transfer
   Protocol) server for sending.
2. Run the wizard and choose **4** (Other IMAP).
3. Enter your address, the IMAP host and port, whether to use TLS, and your
   password.
4. Answer **y** to "Configure SMTP (for sending)?" and enter the SMTP host and
   port (usually 587, or 465). Without it, email-mcp sends through the IMAP
   host name with `imap` replaced by `smtp`, on port 587. Port 465 uses TLS from
   the start; other ports upgrade to TLS when the server offers it.

The assistant can also add an iCloud or IMAP account itself with the
[`email_add_account`](../tools/accounts#email_add_account) tool. Gmail and
Outlook always need the wizard, because they need a browser sign-in.

## When the connection test fails

The wizard saves the account even when its connection test fails, and says so,
so you do not have to type everything again. Fix the cause (see
[Troubleshooting](../troubleshooting)) and run the wizard again for the same
address: it updates that account in place, with the same id.

## List, update and remove accounts

```bash
# List the accounts with their ids
npx -y -p @marlinjai/email-mcp@latest email-mcp-setup --list

# Remove one
npx -y -p @marlinjai/email-mcp@latest email-mcp-setup --remove <account-id>
```

Running the wizard again for an address that is already set up updates that
account (new password or new sign-in) and keeps its id.

Removing an account deletes its stored credentials on your computer, revokes
email-mcp's access at Google for a Gmail account, and deletes the Outlook tokens
from the local token cache. Microsoft offers no way to revoke the access of a
personal account from a program: to cancel it at once, remove email-mcp at
[account.live.com/consent/Manage](https://account.live.com/consent/Manage). For
iCloud, delete the app-specific password at Apple when you no longer need it.
The [`email_remove_account`](../tools/accounts#email_remove_account) tool does
the same.

## Next

- [Connect your MCP client](./clients).
- [Limit what the assistant can do](./permissions).
