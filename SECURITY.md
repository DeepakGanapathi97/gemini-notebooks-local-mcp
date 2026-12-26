# Security and privacy

## Reporting a problem

Please report security problems privately: open the repository's **Security** tab and choose **Report a vulnerability**. Do not open a public issue, and never include live keys, cookies, notebook contents or private notebook titles. Fixes go into the latest version only.

## What it can and cannot do

- It reads the titles and IDs of notebooks shown on your open dashboard, and can create, rename and delete notebooks there.
- It does not read what is inside your notebooks, and does not read or copy Google passwords, cookies or tokens.
- The extension can reach only Google's Notebook sites and your own computer. Version 0.3.0 added writing without adding permissions. Further changes to either need separate review.
- The local server listens only on `127.0.0.1`, needs your private pairing key for every request, and accepts only a short list of operations.

## Using it safely

- **Deletion is permanent.** The extension checks that the title matches the notebook before pressing Delete. This guards against mistakes, not against an AI tool acting without your agreement, so keep your tool's permission prompts on for `delete_notebook`.
- **Read-only mode:** set `"readOnly": true` in `.bridge-local.json` to remove the tools that change things.
- **Keep `.bridge-local.json` private.** It holds your pairing key. If it is exposed, disconnect the extension, delete the file, run `npm run setup`, and pair again.
- **Do not open port 18741 to a network or the internet**, and do not turn off the key check. This is a personal tool, not a hardened service for several users.
- **Pair only an extension you have inspected and trust.**
- **Your AI tool handles whatever it receives**, such as notebook titles, under its own privacy policy.

`.live-verification.json`, logs and environment files stay on your computer and are excluded from version control.
