# Portfolio Tracker API

### POST /portfolios

Creates the portfolio. The portfolio starts empty.

* Parameters: none.
* Success: `201` with `{ holdings: [] }`.
* Errors:
    * `409` `{ error: "portfolio already exists" }` when a portfolio already exists.
    * `500` with an `{ error }` body when the save fails.

### POST /buy

Buys shares in a specific account. Holdings are keyed by **symbol + account**; the same symbol may appear in multiple accounts. Buying more of the same symbol **in the same account** updates average cost (weighted average). Currency must match the existing holding in that account.

* Parameters: `symbol`, `shares`, `price`, `currency` (`"CAD"` | `"USD"`), and `account` (`"TFSA"` | `"FHSA"` | `"NON_REGISTERED"`) in the body.
* Success: `200` with `{ holdings: { symbol, shares, avgCostPerShare, currency, account }[] }`.
* Errors:
    * `404` `{ error: "no portfolio" }`.
    * `400` when the body is malformed, `currency` or `account` is missing/invalid, or business rules fail (empty symbol, non-positive shares/price, currency mismatch on an existing holding).
    * `500` on save failure.

### POST /sell

Sells shares from the named account only.

* Parameters: `symbol`, `shares`, and `account` (`"TFSA"` | `"FHSA"` | `"NON_REGISTERED"`) in the body.
* Success: `200` with updated `holdings` (each item includes `account`).
* Errors:
    * `404` `{ error: "no portfolio" }`.
    * `400` when `account` is missing/invalid, shares are invalid, the symbol is not held in that account (error names the account where the symbol is held, if anywhere), or shares exceed the position.
    * `500` on save failure.

### GET /holdings

Returns holdings, each with `account`.

* Parameters: optional `account` query filter (`"TFSA"` | `"FHSA"` | `"NON_REGISTERED"`); invalid values return `400`.
* Success: `200` with `{ holdings: [...] }`.

### GET /holdings?symbol=<symbol>

Returns one holding. If the symbol appears in more than one account, include `account` in the query (same values as above). Without `account` when multiple matches exist: `400` `{ error: "multiple holdings for <symbol>; specify account query parameter" }`.

* Success: `200` with `{ symbol, shares, avgCostPerShare, currency, account }`.
* Errors: `404` when not found.

### GET /value

Total portfolio value in **CAD** (USD converted via `fxRate`). Optional `account` limits the calculation to one account.

* Parameters: per-symbol price query params; optional `fxRate` (CAD per 1 USD, required when any included holding is USD); optional `account` (reserved key, same values as above).
* Success: `200` with `{ totalValue: number }`. When `account` is set and that account has no holdings, `totalValue` is `0` (not an error).
* Errors: `400` when the portfolio has no holdings and `account` is omitted, or for missing price / invalid `fxRate`; `404` without a portfolio.

### GET /weights

Weights by position in **CAD**. Keys are `SYMBOL@ACCOUNT` (e.g. `NVDA@TFSA`). Optional `account` and `fxRate` as for `/value`.

* Success: `200` with `{ weights: Record<string, number> }`. When `account` is set and that account has no holdings, `weights` is `{}`.

### GET /returns

Portfolio return in **CAD** for the selected scope. Optional `account` and `fxRate` as for `/value`.

* Success: `200` with `{ dollarReturn, percentReturn }`. When `account` is set and that account has no holdings, both return fields are `0`.

### GET /returns/per-holding

Per-position returns in each holding's **own currency** (not converted). Not filtered by `account`; returns every symbol+account pair.

* Parameters: per-symbol prices only (`fxRate` and `account` are ignored if present).
* Success: `200` with a JSON **array** of `{ symbol, account, currency, dollarReturn, percentReturn }`.

### GET /transactions

Transaction history in order. Every entry includes `account`. Buys include `price` and `currency`; sells omit `price` and `currency`.

* Success: `200` with an array of transaction objects.

### GET /history

Hypothetical portfolio value in **CAD** over a selected range: today's share counts valued at each past trading day's adjusted close (not reconstructed from dated transactions). Holdings are read **server-side**; the client must not send holdings.

* Query parameters:
  * `range` (required): `1M`, `3M`, `6M`, `YTD`, `1Y`, or `5Y`.
  * `benchmark` (optional): ticker for the comparison line, default `XEQT.TO`. The benchmark series is normalized to the same starting value as the portfolio.
  * `account` (optional): `TFSA`, `FHSA`, or `NON_REGISTERED` to limit holdings to one account.
* Success: `200` with `dates`, `portfolioValues`, `benchmarkValues`, `effectiveStartDate`, `chartStartNote`, `stats` (total/benchmark/excess return %, annualized volatility, max drawdown %, best/worst day), `holdings` (per-symbol contribution to total return %), `range`, `benchmark`, and `dividendsNote`.
* Provider routing per symbol (sequential fetch list, no parallel requests): fresh **history cache** (6 hours per `SYMBOL|range`); then **Twelve Data** daily `time_series` with `adjust=all` when `TWELVE_DATA_API_KEY` is set, the symbol is not a Canadian listing (`.TO`/`.V`), and the Twelve Data credit window allows one more call; otherwise **Yahoo** chart history (including all Canadian listings and fallbacks). Failures are not cached. If any required symbol cannot be loaded, the whole request fails with `400` and an `{ error }` body naming the problem (missing history is never treated as a zero price).
* Errors: `400` for invalid `range` or missing history; `404` without a portfolio.

### GET /prices

Fetches delayed market quotes for comma-separated tickers (`symbols=NVDA,MSFT`, `COPP.TO`, or `USDCAD=X`). Symbols are deduplicated server-side. Successful quotes are cached in memory (30 minutes for `.TO`/`.V`, five minutes for other symbols).

Quotes are resolved per symbol in order: fresh cache, Twelve Data (when `TWELVE_DATA_API_KEY` is set), Yahoo Finance, then stale cache. **TSX/TSXV symbols** (suffix `.TO` or `.V`) skip Twelve Data and use Yahoo only. Yahoo requests run sequentially; a `429` response starts a per-symbol cooldown (at least 15 minutes, longer when `Retry-After` is present). Canadian listings cache successful Yahoo quotes for 30 minutes; other symbols use a 5-minute cache. The server logs which source served each symbol (`cache`, `twelve-data`, `yahoo`, or `stale`).

* Success: `200` with `{ prices: Record<string, number> }` and an optional `errors` object mapping any symbols that could not be quoted to a short message. Partial success is normal when one ticker fails.
* Errors: `400` when `symbols` is missing or the list is empty after parsing.

### Unknown routes

`404` with `{ error: "no route matches METHOD /path" }`.