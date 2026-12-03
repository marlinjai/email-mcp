#!/usr/bin/env bash
# Replays the README's "Try it in five minutes" and "Start read-only" examples
# against an isolated fixture: a fresh temporary home folder with no email-mcp
# accounts. It can never reach a real mailbox:
#   - the server only ever starts with HOME set to the fixture, and the script
#     stops before anything else if that fixture holds any email-mcp data or the
#     server lists any account;
#   - the optional Claude Code check (--with-claude) loads only the fixture server
#     (--strict-mcp-config) and only the fixture project's settings
#     (--setting-sources project), so servers configured for your own user (for
#     example one with your real accounts) are never started.
#
# Usage: scripts/verify-readme-examples.sh [--local] [--with-claude]
#   --local        test this checkout's build (dist/index.js) instead of the
#                  published package from npm
#   --with-claude  also check, through a headless Claude Code session, that the
#                  README's deny list leaves exactly the 13 reading tools
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
use_local=0
with_claude=0
for arg in "$@"; do
  case "$arg" in
    --local) use_local=1 ;;
    --with-claude) with_claude=1 ;;
    *) echo "unknown argument: $arg" >&2; exit 2 ;;
  esac
done

fixture="$(mktemp -d "${TMPDIR:-/tmp}/email-mcp-fixture.XXXXXX")"
trap 'rm -rf "$fixture"' EXIT
mkdir -p "$fixture/home" "$fixture/proj/.claude" "$fixture/npm-cache"

if [[ $use_local -eq 1 ]]; then
  (cd "$root" && npm run build >/dev/null)
  server_cmd=(node "$root/dist/index.js")
else
  server_cmd=(npx -y @marlinjai/email-mcp@latest)
fi

# Guard 1: the fixture home must hold no email-mcp data at all.
if [[ -e "$fixture/home/.email-mcp" ]]; then
  echo "FAIL fixture: $fixture/home/.email-mcp exists before the test; refusing to run" >&2
  exit 1
fi

# Step 1: install, start, list the tools, and list the accounts over stdio.
request() {
  printf '%s\n' \
    '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"verify-readme-examples","version":"0"}}}' \
    '{"jsonrpc":"2.0","method":"notifications/initialized"}' \
    '{"jsonrpc":"2.0","id":2,"method":"tools/list"}' \
    '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"email_list_accounts","arguments":{}}}'
  sleep 8
}
request | HOME="$fixture/home" npm_config_cache="$fixture/npm-cache" "${server_cmd[@]}" \
  >"$fixture/out.jsonl" 2>"$fixture/err.txt" || true

python3 -I - "$fixture/out.jsonl" <<'EOF'
import json, sys
by_id = {}
for line in open(sys.argv[1]):
    line = line.strip()
    if line:
        msg = json.loads(line)
        if "id" in msg:
            by_id[msg["id"]] = msg
assert 1 in by_id and 2 in by_id and 3 in by_id, f"server did not answer all requests: {sorted(by_id)}"
accounts = json.loads(by_id[3]["result"]["content"][0]["text"])
# Guard 2: the server must see no account. Anything else means it is not the fixture.
if accounts != []:
    print("FAIL fixture: the server lists accounts, so it is not running on the empty fixture", file=sys.stderr)
    sys.exit(1)
tools = [t["name"] for t in by_id[2]["result"]["tools"]]
version = by_id[1]["result"]["serverInfo"]["version"]
print(f"PASS install: email-mcp {version} starts and lists {len(tools)} tools")
print("PASS fixture: email_list_accounts returns [] (no account reachable)")
EOF

if [[ $with_claude -eq 0 ]]; then
  exit 0
fi

# Step 2: the README's deny list, in a Claude Code session that can only see the
# fixture server.
python3 -I - "$root/README.md" "$fixture/proj/.claude/settings.json" "$fixture/mcp.json" "$fixture/home" "${server_cmd[@]}" <<'EOF'
import json, re, sys
readme, settings_path, mcp_path, home, *cmd = sys.argv[1:]
section = open(readme).read().split("### Start read-only")[1]
deny = json.loads(re.search(r"```json\n([\s\S]*?)```", section).group(1))
json.dump(deny, open(settings_path, "w"), indent=2)
json.dump({"mcpServers": {"email": {"command": cmd[0], "args": cmd[1:], "env": {"HOME": home}}}},
          open(mcp_path, "w"), indent=2)
EOF

(cd "$fixture/proj" && git init -q && timeout 300 claude -p --model haiku \
  --strict-mcp-config --mcp-config "$fixture/mcp.json" \
  --setting-sources project --permission-mode bypassPermissions --output-format json \
  "Use ToolSearch with query 'email' and max_results 50, then list the exact names of every mcp__email__ tool you can call, one per line, nothing else. Do not call any email tool." \
  >"$fixture/claude.json" 2>/dev/null)

python3 -I - "$fixture/claude.json" <<'EOF'
import json, re, sys
result = json.load(open(sys.argv[1]))["result"]
names = sorted(set(re.findall(r"mcp__email__(email_[a-z_]+)", result)))
expected = sorted("""email_list_accounts email_test_account email_list_folders email_search email_get
email_get_thread email_get_attachment email_save_attachment email_draft_list email_get_labels
email_get_categories email_list_block_rules email_list_forward_rules""".split())
if names != expected:
    print(f"FAIL read-only: Claude Code can call {names}", file=sys.stderr)
    sys.exit(1)
print(f"PASS read-only: Claude Code can call exactly the {len(names)} reading tools")
EOF
