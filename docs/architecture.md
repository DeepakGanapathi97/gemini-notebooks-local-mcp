# Architecture and data flow

## Boundaries

- The locally run MCP adapter speaks newline-delimited JSON-RPC over stdio to compatible host clients.
- The local bridge listens only at 127.0.0.1. Each request requires the generated pairing key. Browser endpoints verify an extension Origin and track the paired client instance.
- The Chrome Manifest V3 worker polls the bridge for allowed commands. It executes only the listed operations (list, create, rename, delete) and replies with bounded metadata.
- The reader runs in the isolated scripting world and reads standard same-origin notebook links on an already-open permitted dashboard. It resolves visible link titles and deduplicates IDs. The browser selects the Google account; the connector does not obtain raw Google authentication cookies or tokens.

## Request sequence

1. A local MCP host initializes the stdio adapter and discovers the available tools. The adapter hosts the bridge itself, or uses one that is already running.
2. The host calls the listing tool with a bounded limit.
3. The adapter authenticates to the loopback bridge. The bridge queues the allowed operation with a unique request ID and timeout.
4. The paired extension receives the command through its authenticated polling channel.
5. The worker selects an active, permitted Google Notebook dashboard. If the choice is ambiguous, it requires the user to select the intended tab.
6. The browser reader extracts IDs and human-readable titles from rendered same-origin links.
7. The worker returns structured results to the bridge, and the adapter returns structured MCP content to the calling host.

## Design decisions

- No cloud relay: loopback-only network binding, explicit pairing and no external connector backend.
- No copied incumbent implementation: independent transport and first-party page metadata reading.
- Limited coverage: only rendered dashboard links are listed. The connector never implies account-wide coverage.
- Writes use the dashboard's own buttons, found by structure and class name rather than display language. Google's private web RPC is not called. A page redesign can break writes; they then fail with a message instead of guessing.
- Deletion checks the title in the extension, ties the menu to the card through `aria-controls`, and expects a two-button dialog without fields.
- A write is confirmed by reading the dashboard again. If the outcome is unknown, the error says to list notebooks before retrying, so nothing is created twice.
- Startup: the first MCP client hosts the bridge in its own process and releases it on exit. No service or background process is installed.
- Import, export and querying are not implemented.

## Release gates

Use the accompanying automated tests and repeat a real local MCP call before treating updated code as verified. Validate account selection and actual notebook IDs/titles, and test writes only on a notebook made for the test. Add source operations incrementally with explicit controls. Use documented Google APIs when practical, respecting service authorization and access boundaries.
