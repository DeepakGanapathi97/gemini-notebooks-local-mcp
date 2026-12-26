# Security and privacy

## Intended use

Run the bridge on your own computer, with your own authenticated browser session and local MCP client. It reads titles and IDs of notebook links on the selected dashboard, and can create, rename and delete notebooks there. It does not read notebook source contents or copy browser sessions.

- **Deletion is permanent.** The extension itself checks that the supplied title matches the notebook ID before pressing Delete. This guards against mistakes, not against an AI tool acting without your agreement, so keep your tool's approval prompts on for `delete_notebook`.
- Set `"readOnly": true` in `.bridge-local.json` to remove the writing tools.

- Do not expose port 18741 on a public interface, tunnel it to the internet, or disable authentication.
- Keep `.bridge-local.json` private: it contains the local bridge pairing key. Never upload it, include it in screenshots, or commit it.
- `.live-verification.json`, log files, and environment files are local and are excluded from version control.
- Pair only an extension you have inspected and trust. The generated key authorizes the local bridge's currently allowed operations.
- Browser extension permissions are limited to the supported Notebook hosts and localhost. Version 0.3.0 added writing without adding permissions. Further changes to either need separate review.
- If the pairing key is exposed, disconnect the extension and rotate the local pairing file before restarting.
- The bridge is a prototype, not a hardened multi-user or internet-facing service.
- The MCP client controls the handling of returned notebook metadata. Review its policies before sending private notebook data to an external model.
- Report security issues privately to the repository owner. Do not include live keys, cookies, notebook contents or identifying notebook IDs in public issues.

The source code is licensed under MIT. Security and account-access limitations still apply.
