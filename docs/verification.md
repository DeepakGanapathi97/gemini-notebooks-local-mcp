# Validation

## Windows live proof of concept

A real signed-in Chrome session on Windows was paired with the local loopback server. A separate stdio MCP process discovered the two read-only tools and returned real notebook IDs. The initial reader missed some titles; the parser was corrected to use accessible names, same-origin links and duplicate handling. A later direct check of the corrected reader returned matching ID/title counts for the visible dashboard, with the pre-existing third-party extension temporarily disabled and subsequently restored. No source contents or Google credentials were captured, and no notebook was changed.

These results prove the independent browser read path on the tested Windows setup. They do not establish exhaustive account enumeration or a complete replacement for writable integrations.

## v0.2.0 cross-platform changes

- Rebranded the project and extension to Gemini Notebooks Local MCP.
- Added a searchable extension browser pane and updated client configuration examples. Verified the renamed popup against a real signed-in Windows dashboard: the extension connected and displayed matching notebook ID/title coverage.
- Introduced shared Node-based startup/verification, Windows CMD and macOS Terminal launchers, shell-independent test discovery, and configuration tests.
- Added a GitHub Actions matrix for Windows x64 and macOS Apple Silicon/Intel. The initial v0.2.0 source commit passed all configured jobs.

## Release gates

- Run automated tests on every configured runner and review their results.
- Repeat the live Windows stdio test against the updated extension.
- Install on a Mac with native Node and Chrome, pair using its local file, and repeat real notebook listing and title/ID validation.
- Only after additional write/source operations have their own implementation and tests should this become a functional replacement for a richer integration.

The automated tests use synthetic fixture data and a simulated browser peer, not a real Google account.
