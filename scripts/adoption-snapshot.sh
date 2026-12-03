#!/usr/bin/env bash
# Prints one dated adoption snapshot of email-mcp as a tab-separated line, and with
# --append adds it to docs/adoption/snapshots.tsv. Needs `gh` signed in with push
# access to the repository (GitHub only shows traffic to such accounts), `curl` and
# `python3`. GitHub keeps traffic for 14 days only, so run it every two weeks.
set -euo pipefail
repo="marlinjai/email-mcp"
pkg="@marlinjai/email-mcp"
out="$(dirname "$0")/../docs/adoption/snapshots.tsv"

meta=$(gh api "repos/$repo" --jq '[.stargazers_count, .forks_count, .subscribers_count] | @tsv')
views=$(gh api "repos/$repo/traffic/views" --jq '[.count, .uniques] | @tsv')
clones=$(gh api "repos/$repo/traffic/clones" --jq '[.count, .uniques] | @tsv')
referrers=$(gh api "repos/$repo/traffic/popular/referrers" --jq '[.[] | "\(.referrer):\(.uniques)"] | join(",")')
npm_week=$(curl -fsS "https://api.npmjs.org/downloads/point/last-week/$pkg" | python3 -c 'import json,sys; print(json.load(sys.stdin)["downloads"])')
npm_month=$(curl -fsS "https://api.npmjs.org/downloads/point/last-month/$pkg" | python3 -c 'import json,sys; print(json.load(sys.stdin)["downloads"])')
# Issues and pull requests opened by people other than the owner and bots: the
# clearest sign that someone outside actually uses it.
outside_issues=$(gh issue list -R "$repo" --state all --limit 1000 --json author \
  --jq '[.[] | select(.author.login != "marlinjai" and (.author.is_bot | not))] | length')
outside_prs=$(gh pr list -R "$repo" --state all --limit 1000 --json author \
  --jq '[.[] | select(.author.login != "marlinjai" and (.author.is_bot | not) and (.author.login | test("\\[bot\\]$|^app/") | not))] | length')

header="date	stars	forks	watchers	views_14d	unique_visitors_14d	clones_14d	unique_cloners_14d	npm_last_week	npm_last_month	outside_issues	outside_prs	top_referrers_uniques"
line="$(date +%F)	$meta	$views	$clones	$npm_week	$npm_month	$outside_issues	$outside_prs	${referrers:-none}"

if [[ "${1:-}" == "--append" ]]; then
  [[ -s "$out" ]] || echo "$header" > "$out"
  echo "$line" >> "$out"
  echo "appended to $out"
fi
echo "$header"
echo "$line"
