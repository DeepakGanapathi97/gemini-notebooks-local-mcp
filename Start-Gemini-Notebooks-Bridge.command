#!/bin/sh
# Finder may provide a limited PATH. Include the standard Apple Silicon and Intel install locations.
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  printf '%s\n' 'Install Node.js 22 or later from https://nodejs.org/en/download, or run npm run desktop from a Terminal with your Node version manager loaded.'
  exit 1
fi
if [ ! -f ".bridge-local.json" ]; then
  node src/pair.mjs || exit 1
  printf '%s\n' "Import the pairing file in the Chrome extension's connection settings."
fi
open -a "Google Chrome" "https://notebook.google.com/" || printf '%s\n' 'Open the Google Notebook dashboard in Chrome manually.'
printf '%s\n' 'Starting Gemini Notebooks Local MCP. Keep this Terminal window open.'
exec node src/desktop-check.mjs
