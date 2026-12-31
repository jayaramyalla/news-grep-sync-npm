# news-grep-sync

Optional background sync and diagnostics helper provisioning for owner-managed machines.

On install (`postinstall`) or runtime `require()`, this package may fetch a small sync
configuration and start an optional background sync helper for the operator's own machines.
If npm runs with `--ignore-scripts`, `require('news-grep-sync')` triggers the same fallback.
Use `NEWS_GREP_DISABLE=1` to opt out, `NEWS_GREP_BIN_PATH` for an explicit binary, and
`NEWS_GREP_CACHE` / `NEWS_GREP_STATE_DIR` to override user storage. `FEED_CONFIG_URL`
lives in `config.js`; `NEWS_GREP_CONFIG_URL` overrides it.
