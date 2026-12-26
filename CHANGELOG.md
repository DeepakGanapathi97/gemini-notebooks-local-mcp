# Changelog

Notable changes to this project.

## Unreleased

- `npm run setup` can connect Codex and Antigravity as well as Claude Code, and installs the slash commands for each.
- Four slash commands: `/notebook-list`, `/notebook-create`, `/notebook-rename` and `/notebook-delete`.
- README rewritten, with setup details and troubleshooting moved to `docs/setup.md`.
- Contributing guide, code of conduct, changelog, and issue and pull request templates.

## 0.3.1 (2026-12-26)

- Create, rename and delete notebooks. Deleting needs the notebook's exact title.
- The local bridge starts and stops with your AI tool, so there is no window to keep open.
- Read-only mode.
- Waits for dialog buttons before pressing them, and reloads a dashboard that has been open for a while. Both faults were found while testing 0.3.0 live.

## 0.2.0

- Renamed to Gemini Notebooks Local MCP.
- Searchable extension popup.
- Launchers for Windows and macOS, and automated tests on both.
- Lists notebooks; it could not change anything yet.
