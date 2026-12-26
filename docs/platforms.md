# Platform notes: Windows and macOS

## Shared implementation

The bridge, MCP adapter, pairing generator and dashboard parser use Node.js built-in modules and the same Chrome Manifest V3 APIs on both platforms. There are no native Node dependencies, browser-profile paths, Windows registry calls, Google authentication exports, or macOS-specific privileges in the core. Node converts file URLs to platform-native paths and starts the MCP adapter using its own executable with an argument array. The test runner uses Node's native test discovery instead of shell glob expansion.

## macOS specific considerations

- Use Node.js 22+ built for the Mac's processor: ARM64 for Apple Silicon, x64 for Intel. `uname -m` identifies the architecture. Install Chrome from its official distribution.
- Load the same unpacked extension folder through Chrome; it does not use Safari extension APIs. Pin it through Chrome's Extensions menu.
- Run `chmod +x Start-Gemini-Notebooks-Bridge.command` then `./Start-Gemini-Notebooks-Bridge.command`, or just run `npm run setup`; the bridge starts with your AI tool. No administrator access is required to pair or run the loopback server on the default port.
- The launcher includes common native installation paths, but Node installed through nvm or a custom shell manager may only be available from the user's configured Terminal. Use `npm run desktop` there.
- On POSIX systems the newly generated key file is created with mode 0600. Move it out of shared folders and do not reuse across unrelated installations.
- A Mac app GUI process may have a different PATH from Terminal. Supply an absolute path from `command -v node` in local MCP host settings.
- The Chrome pairing file is a hidden dotfile; show hidden files in the Mac file picker or use the explicitly requested manual key option.
- On macOS, the launcher uses `open -a "Google Chrome"` to open the dashboard. If Chrome has a different application name or is not installed, open the URL manually.

## Windows specific considerations

- Use the official x64 or ARM64 Windows Node installer appropriate to your machine.
- Double-click the CMD launcher or run the shared npm commands in PowerShell. The launcher searches the standard Program Files Chrome location and otherwise tells you to open it yourself.
- Windows uses filesystem ACLs rather than POSIX permission enforcement. Keep the pairing file in a local folder controlled by your user account.
- For GUI MCP hosts, configure an absolute path to Node.exe; obtain it with `(Get-Command node).Source`.
- The project can be stored in a path containing spaces, because the server launches child processes with separate arguments and resolves paths from module URLs.

## Test coverage

The repository's CI matrix runs Node 22 and 24 tests on the standard Windows x64 runner and macOS Apple Silicon and Intel runners. These tests verify authenticated transport, rejected requests, configuration, MCP call execution against a simulated extension, and notebook-parser behavior. They do not sign into Google or exercise a real Chrome account. A live browser check on a Mac remains necessary before claiming end-to-end macOS validation.

## Primary references

- [Node.js downloads](https://nodejs.org/en/download) and [Node.js 22 test documentation](https://nodejs.org/docs/latest-v22.x/api/test.html)
- [Chrome unpacked extension installation](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world)
- [Chrome Manifest V3 service worker tutorial](https://developer.chrome.com/docs/extensions/get-started/tutorial/service-worker-events)
- [GitHub-hosted runner architectures](https://docs.github.com/en/actions/reference/runners/github-hosted-runners)
- [Codex local MCP settings](https://learn.chatgpt.com/docs/extend/mcp) and [Claude Code local MCP settings](https://code.claude.com/docs/en/mcp)
