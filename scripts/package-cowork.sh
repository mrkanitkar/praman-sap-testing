#!/usr/bin/env bash
# Package the Claude Code plugin as a .plugin file for Cowork distribution.
#
# The repo IS the Claude Code plugin. This script transforms it into a
# Cowork-compatible .plugin zip by:
#
#   1. Excluding Claude Code-specific files (CLAUDE.md, marketplace.json)
#   2. Excluding dev-only files (docs/, tests/, scripts/, .github/)
#   3. Removing empty .mcp.json
#   4. Patching plugin.json: version from arg, removes author email
#
# The source files are NEVER modified. All transforms happen on a
# temporary copy that is zipped into the .plugin file.
#
# Usage:
#   bash scripts/package-cowork.sh              # version from plugin.json
#   bash scripts/package-cowork.sh 0.3.0        # explicit version
#
# Output: dist/praman-sap-testing.plugin

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PLUGIN_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
DIST_DIR="$PLUGIN_DIR/dist"
PLUGIN_NAME="praman-sap-testing"
VERSION="${1:-}"
STAGING_DIR="$(mktemp -d)"

cleanup() {
  rm -rf "$STAGING_DIR"
}
trap cleanup EXIT

# If no version arg, read from plugin.json
if [ -z "$VERSION" ]; then
  VERSION=$(python3 -c "import json; print(json.load(open('$PLUGIN_DIR/.claude-plugin/plugin.json'))['version'])")
fi

echo "Building Cowork distribution (v$VERSION)..."
echo "  Source:  $PLUGIN_DIR"
echo "  Output:  $DIST_DIR/$PLUGIN_NAME.plugin"
echo ""

# --- Step 1: Copy source to staging ---
# Exclude Claude Code-specific and dev-only files
rsync -a \
  --exclude='.git' \
  --exclude='.gitignore' \
  --exclude='.DS_Store' \
  --exclude='CLAUDE.md' \
  --exclude='.claude-plugin/marketplace.json' \
  --exclude='docs/' \
  --exclude='tests/' \
  --exclude='scripts/' \
  --exclude='dist/' \
  --exclude='.github/' \
  "$PLUGIN_DIR/" "$STAGING_DIR/"

echo "  [1/4] Copied source (excluded CLAUDE.md, marketplace.json, docs/, tests/, scripts/, .github/)"

# --- Step 2: Remove empty .mcp.json ---
MCP_FILE="$STAGING_DIR/.mcp.json"
if [ -f "$MCP_FILE" ]; then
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

# --- Step 3: Patch plugin.json ---
PLUGIN_JSON="$STAGING_DIR/.claude-plugin/plugin.json"
if [ -f "$PLUGIN_JSON" ]; then
  python3 -c "
import json

with open('$PLUGIN_JSON', 'r') as f:
    data = json.load(f)

data['version'] = '$VERSION'

# Remove email from author (privacy for distribution)
if isinstance(data.get('author'), dict):
    data['author'].pop('email', None)

# Remove mcpServers path if .mcp.json was removed
import os
if not os.path.exists('$STAGING_DIR/.mcp.json'):
    data.pop('mcpServers', None)

with open('$PLUGIN_JSON', 'w') as f:
    json.dump(data, f, indent=2)
    f.write('\n')
"
  echo "  [3/4] Patched plugin.json (version=$VERSION, removed email)"
else
  echo "  [3/4] WARNING: plugin.json not found"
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
echo "  [4/5] Created $PLUGIN_NAME.plugin ($FILE_SIZE, $FILE_COUNT files)"

# --- Step 5: Create .zip copy for Cowork upload compatibility ---
# Cowork's upload dialog accepts .zip but not .plugin (anthropics/claude-code#28337)
cp "$DIST_DIR/$PLUGIN_NAME.plugin" "$DIST_DIR/$PLUGIN_NAME.zip"
echo "  [5/5] Created $PLUGIN_NAME.zip (copy for Cowork upload)"

echo ""
echo "Done! Cowork plugin:"
echo "  $DIST_DIR/$PLUGIN_NAME.plugin  (standard)"
echo "  $DIST_DIR/$PLUGIN_NAME.zip     (for Cowork upload)"
echo ""
echo "Contents:"
unzip -l "$DIST_DIR/$PLUGIN_NAME.plugin" | grep -v "^Archive\|^  Length\|^--------\|files$" | head -40
