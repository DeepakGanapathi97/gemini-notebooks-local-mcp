# Setup details and troubleshooting

The [README](../README.md#set-it-up) has the short version. This page covers manual connection, options and fixes.

## Connecting an AI tool

`npm run setup` accepts `--claude`, `--codex` and `--antigravity`, together or separately. Each one registers the server with that tool and installs the slash commands. Your other settings are kept, and a skill of yours with the same name as one of the commands is left alone. Run it again after updating the project.

| Tool | Registered with | Commands installed in |
| --- | --- | --- |
| Claude Code | `claude mcp add` | `~/.claude/skills` |
| Codex | `codex mcp add` | `~/.agents/skills` |
| Antigravity | `agy mcp add` | `~/.agents/skills` |

Codex and Antigravity share a folder, so setting up one also adds the commands to the other.

### By hand, or with another tool

Any tool that can start a local (stdio) MCP server should work. `npm run setup` prints this with the right paths filled in:

```json
{
  "mcpServers": {
    "gemini-notebooks-local": {
      "command": "/absolute/path/to/node",
      "args": ["/absolute/path/to/gemini-notebooks-local-mcp/src/mcp.mjs"]
    }
  }
}
```

Use full paths, because desktop apps often do not see the same `PATH` as your terminal. On Windows, write them with forward slashes, such as `C:/Users/you/gemini-notebooks-local-mcp/src/mcp.mjs`.

AI tools that run only in the cloud cannot reach a server on your computer.

### Removing it

Run `claude mcp remove gemini-notebooks-local -s user`, `codex mcp remove gemini-notebooks-local` or `agy mcp remove gemini-notebooks-local`. Delete the four `notebook-...` folders listed above, then remove the extension at `chrome://extensions`.

## Pairing the extension

`npm run setup` creates `.bridge-local.json` in the project folder. It holds a private key made for your computer only. Never commit, upload or share it.

- **Windows:** paste the file's full path into the file picker.
- **Mac:** press `Cmd+Shift+.` in the file picker to show hidden files.
- **Or type it in:** `npm run pair -- --show-key` prints the port and key. Keep that output private.

The popup shows **Connected** while an AI tool is running, usually within 30 seconds.

## Options

- **Read-only mode:** add `"readOnly": true` to `.bridge-local.json`, or set `GEMINI_NOTEBOOKS_READ_ONLY=1`. The create, rename and delete tools disappear.
- **Check the browser without an AI tool:** run `npm run desktop`, or open `Start-Gemini-Notebooks-Bridge.cmd` on Windows or `Start-Gemini-Notebooks-Bridge.command` on a Mac. Press `Ctrl+C` to stop it.

## Good to know

- Only notebooks shown on the open dashboard are listed.
- A dashboard open for more than 30 seconds is reloaded first, because Google's page does not show changes made elsewhere.
- Creating, renaming and deleting bring the Notebook tab to the front of its window.
- With several AI tools open, one runs the local bridge for all of them. If it closes, another takes over.

## Troubleshooting

| What you see | What to do |
| --- | --- |
| Not connected | Check that Chrome and your AI tool are open, wait 30 seconds, then pair again |
| "Several notebook dashboards are open" | Keep one Notebook home tab, or select the one for the account you want |
| "The Chrome extension is an older version" | Click the reload arrow on its card at `chrome://extensions` |
| "An older bridge is still running" | Close the bridge window left over from an earlier version |
| No notebooks found | Open [notebook.google.com](https://notebook.google.com/), check you are signed in, and wait for the list to appear |
| Slash commands missing | Run setup again with your tool's option, then restart the tool |
| The tool was "denied" or needs permission | Approve it in your AI tool. Some cannot ask when run in the background |
| Port already in use | Close the other program, or change `port` in `.bridge-local.json` and pair again |

Still stuck? [Open an issue](https://github.com/DeepakGanapathi97/gemini-notebooks-local-mcp/issues/new/choose).
