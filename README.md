# Gemini Notebooks Local MCP

**A local-first Model Context Protocol (MCP) bridge for Gemini Notebook, formerly NotebookLM.**

[![Cross-platform tests](https://github.com/DeepakGanapathi97/gemini-notebooks-local-mcp/actions/workflows/test.yml/badge.svg)](https://github.com/DeepakGanapathi97/gemini-notebooks-local-mcp/actions/workflows/test.yml)

Google [renamed NotebookLM to Gemini Notebook](https://blog.google/innovation-and-ai/products/gemini-notebook/notebooklm-gemini-notebook/) in July 2026. This independent project lets local MCP-compatible AI tools discover notebooks from an already signed-in Chrome session. It runs a paired browser extension and a server on your own computer instead of sending browser credentials to a third-party relay.

> **Development release (v0.3.1).** It can list, create, rename and delete notebooks. It cannot yet add sources or ask questions of a notebook, and it is not an official Google client. macOS code and launchers are covered by automated tests, but a live signed-in macOS browser test is still outstanding. See [validation](docs/verification.md) for exactly what has been tested.

## What it does

- Lists notebook titles and IDs available on the rendered, selected Google Notebook dashboard.
- Creates, renames and deletes notebooks by using the dashboard's own buttons. Deleting requires the notebook's ID and its exact current title.
- Uses whichever Google account is signed in to the Chrome profile it is installed in. No account is built in, so anyone can install their own copy.
- Provides a searchable Chrome-extension popup with notebook links, copyable IDs and connection settings.
- Exposes tools through stdio MCP to compatible local clients.
- Uses a randomly generated local pairing key and an authenticated, loopback-only connection.
- Does not depend on another browser extension, external relay, or a Google Cloud project for this method.
- Does not extract or export your Google cookies, OAuth tokens, or browser session credentials.

## How it works

```mermaid
flowchart LR
    A["Local MCP client"] <-->|"stdio"| B["MCP adapter"]
    B <-->|"Authenticated loopback HTTP"| C["Local bridge"]
    C <-->|"Authenticated long polling"| D["Chrome extension"]
    D -->|"Read cards, press dashboard buttons"| E["Gemini Notebook dashboard"]
```

The browser remains responsible for authenticating to Google. The extension returns only the notebook metadata currently exposed by the selected dashboard, plus the result of any change you asked for. Hidden notebooks, folders, pagination and layout changes may affect coverage. The MCP result explicitly reports that coverage is limited to the visible dashboard.

## Requirements

| Requirement | Windows | macOS |
| --- | --- | --- |
| Node.js | 22 or newer | 22 or newer; native Apple Silicon or Intel build |
| Browser | Chrome 120+ | Chrome 120+ |
| Account | Signed into [Gemini Notebook](https://notebook.google.com/) | Same |
| Git | Optional (download ZIP instead) | Optional |

Download the appropriate [Node.js installer](https://nodejs.org/en/download) and [Google Chrome](https://www.google.com/chrome/). On an Apple Silicon Mac, choose the ARM64 Node distribution; on an Intel Mac, use x64. With the project open in a regular Terminal or PowerShell window, verify:

```sh
node --version
npm --version
```

No npm dependencies need to be installed for this prototype.

## Quick start

### 1. Get the project

Clone the repository, or download the source ZIP from GitHub and extract it into a folder you intend to keep.

```sh
git clone https://github.com/DeepakGanapathi97/gemini-notebooks-local-mcp.git
cd gemini-notebooks-local-mcp
npm run setup
```

Setup prints the exact folder and file paths for the next steps. With Claude Code installed, `npm run setup -- --claude` also registers the server and installs the [slash commands](#slash-commands-in-claude-code). It creates a private local file named `.bridge-local.json` in the project directory. The command prints its path and port, not the key. Do not commit, upload, or share this file. **Sharing the project with someone?** Send them the repository link, not your folder: everyone runs setup on their own computer and gets their own key.

### 2. Load the Chrome extension

These steps are identical on Windows and macOS.

1. Open Chrome and sign into the Google account you want to access.
2. Enter `chrome://extensions` in the address bar.
3. Enable Developer mode, select **Load unpacked**, and choose the project’s `extension` folder.
4. Click the puzzle-shaped Extensions menu and pin **Gemini Notebooks Local MCP** if you want its icon on your toolbar.

See Google's [official unpacked-extension installation instructions](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world). This development extension is not currently distributed through the Chrome Web Store.

### 3. The local bridge starts by itself

The MCP server starts the bridge at `127.0.0.1:18741` when your AI tool launches it, and stops it when the tool closes. With several AI tools open, one hosts the bridge and another takes over if it closes. There is no window to keep open.

To check the browser connection without an AI tool, run `npm run desktop`, or use `Start-Gemini-Notebooks-Bridge.cmd` (Windows) or `Start-Gemini-Notebooks-Bridge.command` (macOS, after `chmod +x`). It shows a notebook count and writes a private local record of counts and status. Press `Ctrl+C` to stop it.

### 4. Pair the extension

Open the extension popup. Expand **Connection settings**. Select the local pairing file created in step 1, then choose **Pair with local server**.

- **Windows:** Paste the full file path into the file-picker filename field.
- **macOS:** Navigate to the project folder in the file picker. Press `Cmd+Shift+.` if the hidden `.bridge-local.json` file is not shown.
- If needed, manually enter the port and key shown by `npm run pair -- --show-key`. Keep that output private.

The status becomes **Connected** while an AI tool or the desktop check is running, within about 30 seconds. Open the desired account's dashboard at [notebook.google.com](https://notebook.google.com/). The popup should show the visible notebook titles, IDs, and a refresh action. If more than one dashboard is open, select the intended tab before refreshing.

### 5. Connect your local AI tools

The stdio command is the absolute path of Node, and its only argument is the absolute path to `src/mcp.mjs`. The host launches the MCP server; Chrome needs to be running. No Google credentials or pairing token need to be pasted into a client config.

For hosts that accept an `mcpServers` JSON configuration:

```json
{
  "mcpServers": {
    "gemini-notebooks-local": {
      "command": "node",
      "args": ["/absolute/path/to/gemini-notebooks-local-mcp/src/mcp.mjs"]
    }
  }
}
```

On Windows, use an absolute path such as `C:/Users/your-name/projects/gemini-notebooks-local-mcp/src/mcp.mjs`. GUI clients may not inherit your Terminal's PATH; use an absolute Node executable path in that case.

**Codex CLI / local ChatGPT Desktop or Codex IDE configuration** ([official setup](https://learn.chatgpt.com/docs/extend/mcp)):

macOS, from the project directory:

```sh
codex mcp add gemini-notebooks-local -- "$(command -v node)" "$(pwd)/src/mcp.mjs"
codex mcp list
```

Windows PowerShell, from the project directory:

```powershell
$node = (Get-Command node).Source
$server = (Resolve-Path .\src\mcp.mjs).Path
codex mcp add gemini-notebooks-local -- "$node" "$server"
codex mcp list
```

**Claude Code** ([official MCP instructions](https://code.claude.com/docs/en/mcp)):

macOS:

```sh
claude mcp add --scope user --transport stdio gemini-notebooks-local -- "$(command -v node)" "$(pwd)/src/mcp.mjs"
claude mcp list
```

Windows PowerShell:

```powershell
$node = (Get-Command node).Source
$server = (Resolve-Path .\src\mcp.mjs).Path
claude mcp add --scope user --transport stdio gemini-notebooks-local -- "$node" "$server"
claude mcp list
```

These are configuration examples for compatible stdio clients, not claims that every named host has been live-tested. Other clients that support local MCP stdio servers can use the same command and argument. Browser-hosted/cloud-only ChatGPT connectors cannot reach your desktop's loopback server directly. A local ChatGPT/Codex stdio execution environment is required.

## Available MCP tools

| Tool | Arguments | Returns |
| --- | --- | --- |
| `connection_status` | None | Whether the Chrome extension is connected, the mode, and versions. |
| `list_notebooks` | Optional `limit` (1–500) | Rendered notebook IDs, titles, and a coverage warning. |
| `create_notebook` | `title` | The new notebook's ID and link. |
| `rename_notebook` | `notebook_id`, `title` | The new and previous titles. |
| `delete_notebook` | `notebook_id`, `confirm_title` | **Permanent.** Refused unless `confirm_title` is that notebook's exact current title. |

The dashboard tab is reloaded first if it has been open for more than 30 seconds, because an open page does not show changes made elsewhere. Changes bring that tab to the front of its window. If no Notebook tab is open, one is opened. If several dashboards are open, select the one for the account you want. Each change is checked on the dashboard before it is reported as done.

**Read-only mode:** add `"readOnly": true` to `.bridge-local.json`, or set `GEMINI_NOTEBOOKS_READ_ONLY=1`, to remove the three writing tools.

Example prompt in a configured client: **"List my Gemini notebooks using gemini-notebooks-local."**

The adapter supports the newline-delimited stdio JSON-RPC protocol versions it advertises. It does not currently implement remote Streamable HTTP or newer stateless protocol variants.

## Slash commands in Claude Code

| Command | Example |
| --- | --- |
| `/notebook-list` | `/notebook-list java` (the words are optional) |
| `/notebook-create` | `/notebook-create Java Notes` |
| `/notebook-rename` | `/notebook-rename Java Notes -> Java Basics` |
| `/notebook-delete` | `/notebook-delete Java Basics` (always asks you to confirm first) |

`npm run setup -- --claude` copies them to your personal Claude Code skills folder, so they work in every project. Run it again after updating. It leaves alone any skill of yours with the same name. To remove them, delete the four `notebook-...` folders from `~/.claude/skills`. In other AI tools, ask in plain words instead.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Extension not visible | Pin it using the Chrome Extensions puzzle menu; it may not be pinned by default. |
| Not connected | Check that your AI tool is running, wait 30 seconds, verify the port, and pair again with the local file. Do not disable authentication or change network security. |
| No notebooks / unknown coverage | Open the desired signed-in dashboard and wait for it to render; select Refresh. The dashboard may be empty or its layout may have changed. |
| Extension is an older version | After updating the project, select the reload icon on the extension's card at `chrome://extensions`. |
| An older bridge is still running | Close the bridge window left from an earlier version. |
| More than one browser account | Select the intended dashboard tab; the connector does not choose an account automatically. |
| GUI MCP client cannot start Node | Set the client's command to the absolute executable path. |
| Mac Finder cannot see the pairing file | Use Cmd+Shift+. in the file picker to show hidden files, or run pairing with the explicitly private show-key option. |
| Port already in use | Stop the related local bridge or choose a separate unused local port in the pairing configuration and pair with that port. Do not expose it externally. |

## Project layout and development

```text
extension/                       Browser UI, service worker and DOM reader
skills/                          Slash commands for Claude Code
src/                             Authenticated loopback server and MCP adapter
test/                            Node test runner: transport, credentials and parser
docs/                            Architecture, platform guide and validation
.github/workflows/               Automated Windows + macOS test matrix
Start-Gemini-Notebooks-Bridge.cmd Windows desktop launcher
Start-Gemini-Notebooks-Bridge.command macOS desktop launcher
```

Run `npm test` before submitting changes. The GitHub Actions workflow tests Node 22 and 24 on Windows x64, macOS Apple Silicon and Intel. CI runs synthetic tests, not a personal Google account or live signed-in browser. See [platform notes](docs/platforms.md), [architecture](docs/architecture.md), and [validation](docs/verification.md).

## Security and privacy

Read [SECURITY.md](SECURITY.md). The bridge is deliberately local-only, uses an explicit pairing key, and exposes only a short list of allowed operations. Keep the pairing file outside shared folders, never send it to another person or AI service, and keep the browser account under your control. The MCP host may process metadata returned to it according to its own privacy policy.

## Roadmap

- [x] Independent Chrome extension and authenticated local transport
- [x] Live Windows notebook metadata listing
- [x] Searchable browser popup; platform-neutral runtime and launchers
- [x] Live Windows verification of the renamed extension popup and title coverage
- [x] Live end-to-end Windows stdio MCP check after uninstalling the third-party extension
- [ ] Live macOS browser verification
- [x] Notebook creation, renaming and deletion
- [x] Bridge starts and stops with the MCP client
- [ ] Adding sources and querying notebooks
- [ ] Packaging, such as the Chrome Web Store
- [ ] Supported Google API integration and broader client compatibility

Google also provides an [official Gemini Notebook API and remote MCP server](https://developers.google.com/notebook/docs/mcp) in early public preview, requiring its documented Cloud/OAuth setup. It may be preferable when supported operations and the applicable account type fit your needs. This project is a separate local extension-based approach.

## License

MIT — see [LICENSE](LICENSE).

Independent community project; not affiliated with or endorsed by Google.
