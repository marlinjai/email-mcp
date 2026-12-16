import { defineConfig } from 'clearify';

// Only docs/public is published (on docs.lumitra.co/email-mcp, through the
// Lumitra Docs hub). docs/plans and docs/adoption are working notes: they stay
// in a draft section that only `clearify build --internal` renders.
export default defineConfig({
  name: 'email-mcp',
  siteUrl: 'https://docs.lumitra.co/email-mcp',
  docsDir: './docs/public',
  hubProject: {
    hubUrl: 'https://docs.lumitra.co',
    hubName: 'Lumitra Docs',
    description: 'An MCP server that gives AI assistants access to Gmail, Outlook, iCloud and IMAP mailboxes',
    status: 'active',
    icon: '📬',
    tags: ['mcp', 'email', 'tool'],
    group: 'Libraries and tools',
  },
  sections: [
    { label: 'Documentation', docsDir: './docs/public' },
    { label: 'Plans', docsDir: './docs/plans', basePath: '/plans', draft: true },
  ],
});
