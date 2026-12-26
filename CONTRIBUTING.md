# Contributing

Thanks for helping. Bug reports, fixes, documentation and test results from setups we have not tried are all welcome.

## Good places to start

- **Try it on a Mac.** Automated tests run there, but nobody has recorded a live run yet.
- **Try another AI tool** that supports local MCP servers, and tell us what happened.
- **Report a broken button.** Google changes its page from time to time, and this project uses that page's own buttons.

For anything larger than a small fix, please open an issue first so we can agree on the approach.

## Set up

You need Node.js 22 or newer and Chrome 120 or newer. There are no npm packages to install.

```sh
git clone https://github.com/DeepakGanapathi97/gemini-notebooks-local-mcp.git
cd gemini-notebooks-local-mcp
npm test
npm run setup
```

After changing anything in `extension/`, click the reload arrow on the extension's card at `chrome://extensions`.

## Rules for changes

- **No new dependencies**, unless an issue has agreed on one.
- **Stay local.** The server listens only on `127.0.0.1` and every request needs the pairing key.
- **New operations are allowed by name.** Add them to `src/operations.mjs`, with checks on every argument.
- **Check before reporting success.** After a change, read the page again. If the result is unknown, say so instead of trying again.
- **Do not guess.** If a button or dialog does not look as expected, stop with a clear message.
- **Match the page by structure, not wording**, where possible, so it works in other languages.
- **New Chrome permissions** need their own issue explaining why.

## Testing

Run `npm test`. Pull requests are also tested on Windows, Apple Silicon and Intel Macs, with Node 22 and 24.

Those tests use a simulated browser. If you change how the page is used, also try it live, **only on a notebook you made for the test**, and say in the pull request what you ran and what happened. `docs/verification.md` records live results.

## Pull requests

Work on a branch, keep each pull request to one change, and fill in the template. The maintainer reviews and merges every change.

Never include `.bridge-local.json`, pairing keys, cookies, notebook contents or private notebook titles in commits, issues or screenshots.

By contributing, you agree that your work is licensed under the [MIT License](LICENSE) and that you will follow the [Code of Conduct](CODE_OF_CONDUCT.md).
