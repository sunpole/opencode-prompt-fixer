#!/usr/bin/env sh
# Installs (or removes) the Prompt Fixer plugin for OpenCode V2 / OpenCode Desktop into
# the current user's OpenCode config folder:
#   ${XDG_CONFIG_HOME:-$HOME/.config}/opencode/plugins/opencode-prompt-fixer
# together with its runtime npm dependencies from node_modules (run `npm install` first).
# OpenCode discovers plugin package folders in that directory automatically.
#
# Usage:
#   sh scripts/install.sh
#   sh scripts/install.sh --uninstall
set -eu

PLUGIN_ID="opencode-prompt-fixer"
ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
CFG_BASE="${XDG_CONFIG_HOME:-$HOME/.config}"
DEST="$CFG_BASE/opencode/plugins/$PLUGIN_ID"

if [ "${1:-}" = "--uninstall" ]; then
    if [ -d "$DEST" ]; then
        rm -rf "$DEST"
        echo "Removed $PLUGIN_ID from $DEST"
    else
        echo "$PLUGIN_ID is not installed in $DEST"
    fi
    exit 0
fi

if [ ! -f "$ROOT/package.json" ] || [ ! -f "$ROOT/src/index.ts" ]; then
    echo "package.json / src/index.ts were not found next to this script. Run the script from a repository checkout." >&2
    exit 1
fi
for dep in nspell dictionary-ru dictionary-en is-buffer; do
    if [ ! -d "$ROOT/node_modules/$dep" ]; then
        echo "node_modules/$dep not found. Run 'npm install' in the repository first (dependencies are needed at runtime)." >&2
        exit 1
    fi
done

rm -rf "$DEST"
mkdir -p "$DEST/node_modules"
for dir in src gui data; do
    if [ -d "$ROOT/$dir" ]; then cp -R "$ROOT/$dir" "$DEST/$dir"; fi
done
for extra in package.json README.md CHANGELOG.md LICENSE CREDITS.md; do
    if [ -f "$ROOT/$extra" ]; then cp "$ROOT/$extra" "$DEST/$extra"; fi
done
for dep in nspell dictionary-ru dictionary-en is-buffer; do
    cp -R "$ROOT/node_modules/$dep" "$DEST/node_modules/$dep"
done

echo "Installed Prompt Fixer to $DEST"
echo "Next: open (or reload) OpenCode. The plugin is discovered automatically from the plugins folder."
echo "In OpenCode Desktop approve the Prompt Fixer GUI part when asked (capability server-rpc)."
echo "Check 'opencode plugin list' for 'u-prompt-fixer'. Remove with: sh scripts/install.sh --uninstall"
