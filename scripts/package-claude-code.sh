#!/usr/bin/env bash
# Package the Claude Code plugin as a .tar.gz for offline/manual distribution.
#
# The repo IS the Claude Code plugin. This script creates a clean archive
# excluding dev-only and Cowork-specific files:
#
#   1. Excludes CONNECTORS.md (Cowork-specific connector docs)
#   2. Excludes dev-only files (docs/, tests/, scripts/, .github/)
#   3. Keeps CLAUDE.md, marketplace.json, .mcp.json (Claude Code needs these)
#   4. Patches plugin.json: version from arg, removes author email
#
# The source files are NEVER modified. All transforms happen on a
# temporary copy that is archived into the .tar.gz file.
#
# Usage:
#   bash scripts/package-claude-code.sh          # version from plugin.json
#   bash scripts/package-claude-code.sh 0.3.0    # explicit version
#
# Output: dist/praman-sap-testing-claude-code.tar.gz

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

echo "Building Claude Code distribution (v$VERSION)..."
echo "  Source:  $PLUGIN_DIR"
echo "  Output:  $DIST_DIR/$PLUGIN_NAME-claude-code.tar.gz"
echo ""

# --- Step 1: Copy source to staging ---
# Exclude Cowork-specific and dev-only files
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

echo "  [1/3] Copied source (excluded CONNECTORS.md, docs/, tests/, scripts/, .github/)"

# --- Step 2: Patch plugin.json ---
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

with open('$PLUGIN_JSON', 'w') as f:
    json.dump(data, f, indent=2)
    f.write('\n')
"
  echo "  [2/3] Patched plugin.json (version=$VERSION, removed email)"
else
  echo "  [2/3] WARNING: plugin.json not found"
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
tar -tzf "$DIST_DIR/$PLUGIN_NAME-claude-code.tar.gz" | head -40
