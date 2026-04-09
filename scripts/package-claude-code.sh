#!/usr/bin/env bash
# Package the plugin as a .tar.gz for Claude Code distribution.
#
# This script builds a Claude Code-optimized distribution from the same
# source codebase used for the Cowork plugin. It applies these
# Claude Code-specific transforms:
#
#   1. Includes CLAUDE.md (Claude Code convention)
#   2. Excludes CONNECTORS.md (Cowork-specific connector docs)
#   3. Excludes docs/, tests/, scripts/, .github/ directories
#   4. Patches plugin.json: version from tag, removes author email
#
# The source files are NEVER modified. All transforms happen on a
# temporary copy that is archived into the .tar.gz file.
#
# Usage: bash scripts/package-claude-code.sh
# Output: dist/praman-sap-testing-claude-code.tar.gz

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

echo "Building Claude Code distribution..."
echo "  Source:  $PLUGIN_DIR"
echo "  Output:  $DIST_DIR/$PLUGIN_NAME-claude-code.tar.gz"
echo ""

# --- Step 1: Copy source to staging, excluding dev-only files ---
rsync -a \
  --exclude='.git' \
  --exclude='.gitignore' \
  --exclude='.DS_Store' \
  --exclude='CONNECTORS.md' \
  --exclude='docs/' \
  --exclude='tests/' \
  --exclude='scripts/' \
  --exclude='dist/' \
  --exclude='.github/' \
  "$PLUGIN_DIR/" "$STAGING_DIR/"

echo "  [1/3] Copied source to staging (excluded CONNECTORS.md, docs/, tests/, scripts/, .github/)"

# --- Step 2: Patch plugin.json for release ---
PLUGIN_JSON="$STAGING_DIR/.claude-plugin/plugin.json"
if [ -f "$PLUGIN_JSON" ]; then
  python3 -c "
import json

with open('$PLUGIN_JSON', 'r') as f:
    data = json.load(f)

# Remove email from author (privacy for distribution)
if isinstance(data.get('author'), dict):
    data['author'].pop('email', None)

with open('$PLUGIN_JSON', 'w') as f:
    json.dump(data, f, indent=2)
    f.write('\n')
"
  echo "  [2/3] Patched plugin.json (removed author email)"
else
  echo "  [2/3] WARNING: plugin.json not found at expected path"
fi

# --- Step 3: Create .tar.gz ---
mkdir -p "$DIST_DIR"
rm -f "$DIST_DIR/$PLUGIN_NAME-claude-code.tar.gz"

tar -czf "$DIST_DIR/$PLUGIN_NAME-claude-code.tar.gz" \
  -C "$STAGING_DIR" .

FILE_SIZE="$(du -h "$DIST_DIR/$PLUGIN_NAME-claude-code.tar.gz" | cut -f1)"
echo "  [3/3] Created $PLUGIN_NAME-claude-code.tar.gz ($FILE_SIZE)"

echo ""
echo "Done! Claude Code plugin: $DIST_DIR/$PLUGIN_NAME-claude-code.tar.gz"
echo ""
echo "Contents:"
tar -tzf "$DIST_DIR/$PLUGIN_NAME-claude-code.tar.gz" | head -30
