# Validation

## Windows live proof of concept

A real signed-in Chrome session on Windows was paired with the local loopback server. A separate stdio MCP process discovered the two read-only tools and returned real notebook IDs. The initial reader missed some titles; the parser was corrected to use accessible names, same-origin links and duplicate handling. A later direct check of the corrected reader returned matching ID/title counts for the visible dashboard, with the pre-existing third-party extension temporarily disabled and subsequently restored. No source contents or Google credentials were captured, and no notebook was changed.

These results prove the independent browser read path on the tested Windows setup. They do not establish exhaustive account enumeration or a complete replacement for writable integrations.

## v0.2.0 cross-platform changes

- Rebranded the project and extension to Gemini Notebooks Local MCP.
- Added a searchable extension browser pane and updated client configuration examples. Verified the renamed popup against a real signed-in Windows dashboard: the extension connected and displayed matching notebook ID/title coverage.
- Introduced shared Node-based startup/verification, Windows CMD and macOS Terminal launchers, shell-independent test discovery, and configuration tests.
- Added a GitHub Actions matrix for Windows x64 and macOS Apple Silicon/Intel. The initial v0.2.0 source commit passed all configured jobs.

## v0.3.1 live write test (Windows, December 26, 2026)

Run through the stdio MCP server against a real signed-in dashboard, only on notebooks made for the test:

- Created a notebook with a title, renamed one, and deleted two. Each result was confirmed by reading the dashboard again.
- A delete with the wrong title was refused.
- The 20 notebooks that existed before the test kept their IDs and titles.
- The MCP server started the bridge itself and released the port on exit.

The first live run, on v0.3.0, exposed two faults that the synthetic tests had missed: dialog buttons are drawn 30–55 ms after the dialog, and a dashboard left open does not show notebooks created elsewhere. Both are fixed in v0.3.1.

Not tested live: macOS, list view, non-English display languages, several signed-in accounts, and notebooks shared by someone else.

## Other AI tools, live (Windows, December 26, 2026)

With the v0.3.1 server and extension, on a real signed-in dashboard:

- **Antigravity CLI 1.6:** listed notebooks, and deleted 20 the owner had chosen, each by ID and exact title. A separate check afterwards showed only the one notebook meant to remain. `/notebook-list` ran as installed by setup. Its background mode refused to delete, because it cannot ask for permission there.
- **Codex CLI 0.179:** listed notebooks, and ran `$notebook-list` as installed by setup.
- With several dashboards open and none selected, the connector refused to choose one.

Not tried in either tool: the create, rename and delete commands, and the desktop apps.

## Release gates

- Run automated tests on every configured runner and review their results.
- Completed the live Windows stdio test against the updated extension after uninstalling ExtendLM. The authenticated bridge returned all visible notebook IDs and titles from a fresh signed-in dashboard, and tool discovery returned both read-only MCP tools.
- Install on a Mac with native Node and Chrome, pair using its local file, and repeat real notebook listing and title/ID validation.
- Only after additional write/source operations have their own implementation and tests should this become a functional replacement for a richer integration.

The automated tests use synthetic fixture data and a simulated browser peer, not a real Google account.
