# Gemini Notebooks Local MCP

**Let your AI tools work with your Google Gemini notebooks (formerly NotebookLM), through your own browser.**

[![Tests](https://github.com/DeepakGanapathi97/gemini-notebooks-local-mcp/actions/workflows/test.yml/badge.svg)](https://github.com/DeepakGanapathi97/gemini-notebooks-local-mcp/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
![Node 22+](https://img.shields.io/badge/Node-22%2B-green.svg)

Ask Claude Code, Codex, Antigravity or another local AI tool to manage your notebooks, and it does it for you:

> **You:** `/notebook-create Java Interview Notes`
> **AI:** Created "Java Interview Notes". Here is the link.

> **Early release (0.3.1).** Today it can **list, create, rename and delete notebooks**. Adding sources, asking questions and making podcasts are [planned](#roadmap), not finished.

## Why this exists

Gemini Notebook is very good at one thing: you give it documents, and it answers from them, showing where each answer came from. Your AI tools are good at planning, writing and coding. But the two don't talk to each other, so you end up copying and pasting between them.

This project connects them. The aim is for a notebook to become **long-term knowledge that any of your AI tools can use**: the notebook keeps the sources, and your AI tool does the thinking.

## Where it helps

| | Today | Planned |
| --- | --- | --- |
| **Keep notebooks tidy** | Find, name and clear out notebooks by asking | |
| **Start faster** | Create a named notebook without leaving your editor | Fill it with sources too |
| **Research a topic** | | Your AI tool picks sources, asks questions and explains the answers |
| **Learn every day** | | A short podcast on your next topic, made on a schedule |

## Why use this one

- **No Google Cloud project or API key.** It uses the Google account already signed in to your Chrome.
- **It stays on your computer.** No outside server sits in the middle, and your Google password, cookies and tokens are never read or copied.
- **One setup, many tools.** The same notebooks from Claude Code, Codex and Antigravity.
- **Careful with your work.** Deleting needs the notebook's exact title, and every change is checked on the page before it is reported as done.
- **Small enough to read.** Plain JavaScript with no npm packages.

Google also has an [official API and MCP server](https://developers.google.com/notebook/docs/mcp). It can already add sources, which this project cannot yet, but each person needs a Google Cloud project. Choose it if that suits you better.

## Set it up

You need [Node.js 22 or newer](https://nodejs.org/en/download), [Chrome 120 or newer](https://www.google.com/chrome/), and a Google account that can open [Gemini Notebook](https://notebook.google.com/).

**1. Get the project and connect your AI tool.** Keep only the options you use:

```sh
git clone https://github.com/DeepakGanapathi97/gemini-notebooks-local-mcp.git
cd gemini-notebooks-local-mcp
npm run setup -- --claude --codex --antigravity
```

**2. Add the extension to Chrome.** Open `chrome://extensions`, turn on **Developer mode**, choose **Load unpacked**, and select the project's `extension` folder.

**3. Pair them.** Click the extension's icon, open **Connection settings**, choose the `.bridge-local.json` file that setup created, and select **Pair with local server**. Keep that file private.

**4. Try it.** Open [notebook.google.com](https://notebook.google.com/), restart your AI tool, and ask: *"List my Gemini notebooks."*

Using another tool, or something not working? See [setup details and troubleshooting](docs/setup.md).

**Sharing it with a friend?** Send them this page, not your folder. Everyone gets their own private key and uses their own Google account.

## Use it

Ask in your own words, or use a command:

| Command | Example |
| --- | --- |
| `/notebook-list` | `/notebook-list java` (words are optional) |
| `/notebook-create` | `/notebook-create Java Notes` |
| `/notebook-rename` | `/notebook-rename Java Notes -> Java Basics` |
| `/notebook-delete` | `/notebook-delete Java Basics` (asks you to confirm first) |

In Codex, type `$` instead of `/`, for example `$notebook-list`.

<details>
<summary>The tools your AI sees</summary>

| Tool | Arguments | Returns |
| --- | --- | --- |
| `connection_status` | None | Whether Chrome is connected, the mode and versions |
| `list_notebooks` | `limit` (optional, 1–500) | IDs and titles of the notebooks shown on your dashboard |
| `create_notebook` | `title` | The new notebook's ID and link |
| `rename_notebook` | `notebook_id`, `title` | The new and previous titles |
| `delete_notebook` | `notebook_id`, `confirm_title` | **Permanent.** Refused unless the title matches exactly |

</details>

## How it works

```mermaid
flowchart LR
    A["Your AI tool"] <-->|"MCP"| B["Local server"]
    B <-->|"This computer only,<br/>private key"| C["Chrome extension"]
    C <-->|"The page's own buttons"| D["Gemini Notebook"]
```

1. Your AI tool starts a small server on your computer, and stops it when the tool closes.
2. The server passes the request to the Chrome extension. It listens only on your own computer, and every request needs your private key.
3. The extension uses the Notebook page's own buttons, as you would, then reads the page again to check the result.

The extension can reach only Google's Notebook sites and your own computer. More detail is in [the architecture notes](docs/architecture.md).

## What has been tested

| | Status |
| --- | --- |
| Windows, live with a real Google account | List, create, rename and delete all work |
| Claude Code | All four tools used live |
| Antigravity | Listing and deleting used live |
| Codex | Listing used live |
| Mac | Automated tests only; no live run yet |

The full record, including what has not been tested, is in [docs/verification.md](docs/verification.md).

## Before you rely on it

- **It is not a Google product**, and Google has not approved it. [Google's terms](https://policies.google.com/terms) limit some kinds of automated access and allow accounts to be suspended for serious or repeated breaches. Decide whether that is acceptable for your account.
- **Google can change its page** at any time, which may stop something working until it is fixed. It is built to stop with a message rather than guess.
- **Deleting is permanent.** Keep your AI tool's permission prompts on, or use [read-only mode](docs/setup.md#options).
- **Your AI tool sees what it asks for**, such as notebook titles, and handles it under its own privacy policy.

See [SECURITY.md](SECURITY.md) for more, including how to report a problem.

## Roadmap

- [x] List, create, rename and delete notebooks
- [x] One-step setup and slash commands for Claude Code, Codex and Antigravity
- [ ] Add and manage sources, and ask questions with cited answers
- [ ] Web research and podcasts, with progress
- [ ] Other Studio outputs, such as quizzes, slides and videos
- [ ] Local files and Google Drive
- [ ] Live testing on a Mac
- [ ] Chrome Web Store

## Contributing

Help is welcome, especially live results from a Mac or from other AI tools. Start with [CONTRIBUTING.md](CONTRIBUTING.md), and please follow the [Code of Conduct](CODE_OF_CONDUCT.md). Changes are listed in [CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE). Independent community project, not affiliated with or endorsed by Google.
