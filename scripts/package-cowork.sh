#!/usr/bin/env bash
# Package the plugin as a .plugin file for Cowork distribution.
#
# This script builds a Cowork-optimized distribution from the same
# source codebase used for the Claude Code plugin. It applies these
# Cowork-specific transforms:
#
#   1. Excludes CLAUDE.md (Claude Code convention, not needed in Cowork)
#   2. Excludes docs/ directory (developer docs, not needed in Cowork)
#   3. Excludes tests/ and scripts/ directories
#   4. Removes empty .mcp.json if present
#   5. Patches plugin.json: version → 0.1.0, removes author email
#
# The source files are NEVER modified. All transforms happen on a
# temporary copy that is zipped into the .plugin file.
#
# Usage: bash scripts/package-cowork.sh
# Output: dist/praman-sap-testing.plugin

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PLUGIN_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
DIST_DIR="$PLUGIN_DIR/dist"
PLUGIN_NAME="praman-sap-testing"
STAGING_DIR="$(mktemp -d)"

cleanup() {
  rm -rf "$STAGING_DIR"
}
trap cleanup EXIT

echo "Building Cowork distribution..."
echo "  Source:  $PLUGIN_DIR"
echo "  Output:  $DIST_DIR/$PLUGIN_NAME.plugin"
echo ""

# --- Step 1: Copy source to staging, excluding Cowork-irrelevant files ---
rsync -a \
  --exclude='.git' \
  --exclude='.gitignore' \
  --exclude='.DS_Store' \
  --exclude='CLAUDE.md' \
  --exclude='docs/' \
  --exclude='tests/' \
  --exclude='scripts/' \
  --exclude='dist/' \
  "$PLUGIN_DIR/" "$STAGING_DIR/"

echo "  [1/4] Copied source to staging (excluded CLAUDE.md, docs/, tests/, scripts/)"

# --- Step 2: Remove empty .mcp.json if it only contains empty mcpServers ---
MCP_FILE="$STAGING_DIR/.mcp.json"
if [ -f "$MCP_FILE" ]; then
  # Check if mcpServers is empty (only whitespace and empty braces)
  if python3 -c "
import json, sys
with open('$MCP_FILE') as f:
    data = json.load(f)
if not data.get('mcpServers', {}):
    sys.exit(0)
else:
    sys.exit(1)
" 2>/dev/null; then
    rm "$MCP_FILE"
    echo "  [2/4] Removed empty .mcp.json"
  else
    echo "  [2/4] Kept .mcp.json (has configured servers)"
  fi
else
  echo "  [2/4] No .mcp.json found (skipped)"
fi

# --- Step 3: Patch plugin.json for Cowork conventions ---
PLUGIN_JSON="$STAGING_DIR/.claude-plugin/plugin.json"
if [ -f "$PLUGIN_JSON" ]; then
  python3 -c "
import json

with open('$PLUGIN_JSON', 'r') as f:
    data = json.load(f)

# Cowork convention: start at 0.1.0
data['version'] = '0.1.0'

# Remove email from author (privacy for distribution)
if isinstance(data.get('author'), dict):
    data['author'].pop('email', None)

with open('$PLUGIN_JSON', 'w') as f:
    json.dump(data, f, indent=2)
    f.write('\n')
"
  echo "  [3/4] Patched plugin.json (version=0.1.0, removed author email)"
else
  echo "  [3/4] WARNING: plugin.json not found at expected path"
fi

# --- Step 4: Create .plugin zip ---
mkdir -p "$DIST_DIR"
rm -f "$DIST_DIR/$PLUGIN_NAME.plugin"

cd "$STAGING_DIR"
zip -r "$DIST_DIR/$PLUGIN_NAME.plugin" . \
  -x "*.DS_Store" \
  > /dev/null 2>&1

FILE_SIZE="$(du -h "$DIST_DIR/$PLUGIN_NAME.plugin" | cut -f1)"
FILE_COUNT="$(unzip -l "$DIST_DIR/$PLUGIN_NAME.plugin" | tail -1 | awk '{print $2}')"
echo "  [4/4] Created $PLUGIN_NAME.plugin ($FILE_SIZE, $FILE_COUNT files)"

echo ""
echo "Done! Cowork plugin: $DIST_DIR/$PLUGIN_NAME.plugin"
echo ""
echo "Contents:"
unzip -l "$DIST_DIR/$PLUGIN_NAME.plugin" | grep -v "^Archive\|^  Length\|^--------\|files$" | head -30
