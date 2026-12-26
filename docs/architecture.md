# Architecture and data flow

## Boundaries

- The locally run MCP adapter speaks newline-delimited JSON-RPC over stdio to compatible host clients.
- The local bridge listens only at 127.0.0.1. Each request requires the generated pairing key. Browser endpoints verify an extension Origin and track the paired client instance.
- The Chrome Manifest V3 worker polls the bridge for allowed commands. It executes only the explicit read-only notebook listing operation and replies with bounded metadata.
- The reader runs in the isolated scripting world and reads standard same-origin notebook links on an already-open permitted dashboard. It resolves visible link titles and deduplicates IDs. The browser selects the Google account; the connector does not obtain raw Google authentication cookies or tokens.

## Request sequence

1. A local MCP host initializes the stdio adapter and discovers `connection_status` and `list_notebooks`.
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
- Read-only by default: create, rename, delete, import, export and querying require separate implementations and tests.
- Startup: the desktop launcher is explicitly user-started; automatic start or a system service is not yet installed.

## Release gates

Use the accompanying automated tests and repeat a real local MCP call before treating updated code as verified. Validate account selection and actual notebook IDs/titles, then add write capabilities and source operations incrementally with explicit controls. Use documented Google APIs when practical, respecting service authorization and access boundaries.
