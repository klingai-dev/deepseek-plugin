# DeepSeek Harness release checklist

- Validate the package and rebuild its checked-in client bundle:
  `npm install && npm test`.
- Run `npm run verify:bridge`; it must pass protected-resource discovery, DCR
  identity, S256 PKCE, token exchange, Bearer retry, initialization and
  `tools/list` against the local fake service without opening a real browser or
  reading credentials.
- With DSH installed, run `npm run verify:installed`; its isolated temporary
  profile must compose exactly one Kling skill provider and one domestic MCP
  row without reading or modifying the user's profile.
- Confirm the package and install archive contain no `mcp-app`, local HTML,
  overlay, or second MCP server. The host files under `app/` must ship alongside `index.js`. The client bundle is `lib/client.js`,
  built from `src/client.jsx` and scoped to Kling tool names.
- Install the candidate from a local checkout with `dsh plugin --profile web add "$PWD"`.
- Install the package into an isolated profile and validate ordinary startup.
  The composed tree must contain exactly one `kling-ai-remote` row using
  `https://klingai.com/mcp/plugin`.
- Start `dsh web` and confirm no floating **Kling Widget** overlay is advertised.
  A completed `query_tasks` result should instead render inline in its ordinary
  Harness tool-card position.
- Complete the browser OAuth flow and verify
  `mcp__Plugin-DeepSeek-kling-ai__who_am_i` succeeds without exposing
  credentials. Inspect DCR metadata for `client_name: Plugin-DeepSeek` and the
  request header for `X-Kling-Integration: Plugin-DeepSeek`.
- Confirm the packaged patch still pins `mcp-remote@0.2.0` with a 30-second tool call timeout
  and a 180-second callback budget. If runtime re-authorization stalls or the callback port is
  occupied, stop and restart `dsh web`; do not retry multiple stale browser
  tabs or attach raw `~/.mcp-auth`/debug logs to a report.
- Verify that `/kling-ai`, `/kling-ai-generate-image` and `/kling-ai-generate-video`
  are discoverable and require confirmation before billable generation.
- Verify a non-billable `query_tasks` response renders a trusted
  `https://*.klingai.com` image or video in the native result card and preserves
  the text/resource fallback and at most one primary assistant link. When the
  result is a signed CDN URL, confirm the Markdown destination preserves the
  exact scheme, host, path, `?`, and every query parameter from the tool result;
  a query-stripped path is a release blocker because it returns `403`.
- Compare the bindings in `app/catalog.js` with the domestic server's
  `tools/list` UI metadata. Read each referenced resource and check its MIME type.
- On desktop runtime `0.2.2-rc.5`, call `motion_library_list` in a standard
  chat. Confirm the remote motion library stays visible after the completed
  turn folds, and after the conversation reloads. Check a failed resource read
  leaves the native result visible. Use recorded results for billable tools.
