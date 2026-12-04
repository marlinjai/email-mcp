---
title: Organic visibility for email-mcp, and how adoption is measured
summary: >
  A repeatable, unpaid plan to help people who already use an AI assistant find
  email-mcp: keep the listings it already has current, add the missing ones, post
  where builders of Model Context Protocol (MCP) tools look, and measure the result
  every two weeks with one script. Nothing is posted in Marlin's name without his go.
type: plan
status: decided
tags: [email-mcp, adoption, visibility, documentation]
projects: [email-mcp]
date: 2026-12-03
---

# Organic visibility for email-mcp

## Why now

The repository was approved for public adoption work on 2026-12-02. The first part
is done in pull request "README opening, topics and social preview" (2026-12-03): the
README now opens with who it is for, a tested install, a read-only start and a demo;
the GitHub repository has ten topics and a 1280 x 640 social preview, and its
homepage points at https://email.lumitra.co. This plan covers what comes after:
getting the project in front of the people it is for, and measuring honestly
whether that worked.

## Baseline (2026-12-03)

Captured with `scripts/adoption-snapshot.sh`; the full row is the first line of
`docs/adoption/snapshots.tsv`.

| Measure | Value |
|---|---|
| Stars / forks / watchers | 28 / 19 / 1 |
| Repository views, last 14 days | 107 (62 unique visitors) |
| Clones, last 14 days | 317 (157 unique) |
| npm downloads | 247 last week, 1,260 last month |
| Issues / pull requests by people other than the owner and bots, all time | 6 / 12 |
| Where visitors came from (unique, 14 days) | Google 18, DuckDuckGo 3, github.com 2 |

Listings as found on 2026-12-03:

| Place | State |
|---|---|
| Official MCP Registry (`io.github.marlinjai/email-mcp`) | Listed, but at **1.2.3**; npm is at 1.11.0, nine minor versions ahead (updated to 1.11.0 on 2026-12-04) |
| punkpeye/awesome-mcp-servers (the largest list) | Listed, accurate one-line entry |
| Glama (glama.ai/mcp/servers) | Listed |
| mcp.so | A page for email-mcp exists |
| Smithery | Not listed (the expected address answers 404) |
| appcypher/awesome-mcp-servers, wong2/awesome-mcp-servers | Not listed |
| PulseMCP | Unknown: the site refuses scripted requests, check in a browser |

## What counts as adoption, and what does not

- **Strongest signal: outside issues and pull requests.** Someone who files a bug or
  sends a fix has installed it and used it. Baseline 6 issues and 12 pull requests.
- **Good signal: unique cloners and unique visitors**, read as a trend over the
  14-day windows, never as single numbers.
- **Weak signal: npm downloads.** They include continuous integration machines,
  mirrors, bots, and every `npx ...@latest` start that refetches the package, so one
  person can produce many. Only the trend matters.
- **Weak signal: stars.** A star is a bookmark, not a user.
- **Not measured:** how many people run it day to day. email-mcp has no server and no
  telemetry, and it should stay that way, since its privacy story rests on talking
  only to the user's own mail provider.

A step in this plan worked if, in the two snapshots after it, unique visitors or
outside issues and pull requests rise above the baseline and the referrer list shows
the place it was done. If a place sends nobody twice in a row, stop spending time on it.

## The plan

Every step is unpaid, and every step that publishes text under Marlin's name needs
his explicit go, one item at a time. The ready-to-use texts are in
[`docs/adoption/materials.md`](../adoption/materials.md).

1. **Bring the official MCP Registry entry up to date** (biggest gap, smallest step).
   The registry feeds the MCP clients' own server pickers, and it still advertises
   1.2.3. With Marlin's go: `mcp-publisher login github` and `mcp-publisher publish`
   from the repository root (`server.json` already says 1.11.0). Afterwards, add the
   same publish step to the npm release workflow through GitHub's OpenID Connect
   (OIDC) login, so the registry follows every release by itself.
2. **Fill the missing listings** with the prepared entries: Smithery (needs a sign-in
   with GitHub), the appcypher and wong2 awesome lists (one pull request each, entry
   text ready), and PulseMCP (submission form). One listing per week, then read the
   referrers two weeks later.
3. **Answer the two open issues** (#43, a request for a hosted network transport so
   ChatGPT-style hosted clients can connect; #25, an outreach from Hashgraph Online's
   HOL Guard). Open issues without an answer are the first thing a visitor judges a
   project by. Drafts for Marlin's send are tracked on the ROADMAP.
4. **One launch post per community, spaced out**, with the prepared drafts:
   r/mcp first (smallest, most on-topic), then r/ClaudeAI, then a Show HN
   (Hacker News) post on a weekday morning in United States Eastern time. Each post
   links to the README, never to a sales page, and Marlin answers comments himself
   during the first two hours.
5. **One practical article** ("Clean up 1,000 newsletters with Claude Code without
   giving it the keys to your inbox", outline in the materials), on dev.to and as a
   section on email.lumitra.co, so the search traffic that already brings most
   visitors lands on a concrete use case.
6. **Repeat every two weeks:** run `scripts/adoption-snapshot.sh --append`, commit the
   row, compare with the previous one, and note under "Results" below which step the
   change belongs to. GitHub keeps traffic for 14 days only, so a skipped run is
   data lost for good.

## Not in this plan

- Paid promotion, mass messaging, or posting from accounts other than Marlin's own.
- Any demo or screenshot with real mailbox data: everything uses the invented inbox
  of https://email.lumitra.co/demo/ (addresses on `example` domains only).
- Telemetry in the package.

## Results

- 2026-12-03: baseline taken, README, topics and social preview shipped.
- 2026-12-04: step 1 done. The MCP Registry lists 1.11.0 as the latest version (it said
  1.2.3), and `.github/workflows/publish.yml` publishes to it after every npm release,
  signed in through GitHub's OIDC login; `tests/server-json.test.ts` keeps `server.json`
  on the same version as `package.json`.
