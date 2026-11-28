# Security audit — dsh-agentmemory

**Version audited:** 0.1.0 · **Date:** 2026-11-28 · **Reviewed by:** the read-only
`security-audit` agent preset in DeepSeek Harness.

**Method:** static review of this repository's Host and Client code, manifest, patch and
packaging, followed by the plugin's own smoke tests after every fix. No code was executed
during the audit itself; nothing outside this repository was reviewed: DSH itself,
`node_modules`, and third-party services are out of scope.

## Data flow

The Host half reads the local agentmemory daemon (`http://localhost:3111` by default) and serves
it to the loopback page. The bearer key is resolved from the row config, then
`AGENTMEMORY_SECRET`, then `~/.agentmemory/secret`. Nothing leaves the machine; the page cannot
write to the daemon.


## Findings and fixes

| id | severity | problem | fix |
|---|---|---|---|
| AM-1 | low | `baseUrl` was echoed to the page and into error text, so `http://user:pass@host` put credentials on screen. | `diagnosticBaseUrl()` strips username, password, query and fragment before anything is shown. |
| AM-2 | low | `baseUrl` was only trimmed: no scheme check, and a remote `http://` host would send the key in clear text. | Credentials are refused, `http:` is allowed only for loopback, other schemes are refused. |
| AM-3 | low | The routes accepted requests with no `Origin` and never checked `Host`. | Full trust fence: fail-closed loopback peer, `Host` naming this very port on a loopback name, no cross-site fetch context, same-origin `Origin` on writes. |
| AM-4 | low | Caches were keyed by listing name only, so two mounts could serve each other's records and send each other's key. | Every cache key carries the diagnostic base URL. |

## Verified guarantees

- The key never reaches the client: the page receives only `authenticated: boolean`.
- The daemon is only ever called with hardcoded GET paths; query values are URL-encoded and numeric limits are bounded.
- A 401/403 triggers exactly one secret re-read, not a retry storm.
- No `access-control-allow-origin` is emitted, so a web page cannot read the JSON cross-origin.
- The client half has no `innerHTML`, `eval` or `new Function`.

## Residual risk

The viewer shows everything the daemon holds for its project — treat the sidebar as a read-only
view of your memory store, not as a redacted one.
