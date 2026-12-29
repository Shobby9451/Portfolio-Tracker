# Portfolio Tracker API

### POST /portfolios

Creates the portfolio. The portfolio starts empty.

* Parameters: none.
* Success: `201` with `{ holdings: [] }`.
* Errors:
    * `409` `{ error: "portfolio already exists" }` when a portfolio already exists.
    * `500` with an `{ error }` body when the save fails.

### POST /buy

Buys shares, adding to an existing holding or creating a new one. Buying
more of a held symbol updates its average cost to the weighted average of
the old and new shares. The purchase currency is stored on the holding and
must match on later buys of the same symbol.

* Parameters: `symbol` (body), the symbol to buy; `shares` (body), the number of shares, must be greater than zero; `price` (body), the price per share in the purchase currency, must be greater than zero; `currency` (body), `"CAD"` or `"USD"`.
* Success: `200` with `{ holdings: { symbol: string, shares: number, avgCostPerShare: number, currency: "CAD" | "USD" }[] }`, the updated holdings.
* Errors:
    * `404` `{ error: "no portfolio" }` when no portfolio exists yet.
    * `400` with an `{ error }` body when the request body is malformed (not an object, or a field has the wrong type).
    * `400` `{ error: 'currency is required and must be "CAD" or "USD"' }` when `currency` is missing.
    * `400` `{ error: 'currency must be "CAD" or "USD"' }` when `currency` is invalid.
    * `400` `{ error: "cannot buy shares in a different currency than the existing holding" }` when the symbol is already held in another currency.
    * `400` `{ error: "symbol cannot be empty" }` when the symbol is empty.
    * `400` `{ error: "number of shares cannot be zero or negative" }` when shares are zero or negative.
    * `400` `{ error: "price cannot be zero or negative" }` when the price is zero or negative.
    * `500` with an `{ error }` body when the save fails.

### POST /sell

Sells shares of a held symbol. Selling all shares of a symbol removes that
holding; a partial sale keeps the same average cost. No price is sent: a
sale does not change average cost.

* Parameters: `symbol` (body), the symbol to sell; `shares` (body), the number of shares to sell.
* Success: `200` with `{ holdings: { symbol: string, shares: number, avgCostPerShare: number, currency: "CAD" | "USD" }[] }`, the updated holdings.
* Errors:
    * `404` `{ error: "no portfolio" }` when no portfolio exists yet.
    * `400` with an `{ error }` body when the request body is malformed.
    * `400` `{ error: "cannot sell zero or negative shares" }` when shares are zero or negative.
    * `400` `{ error: "cannot sell shares from a security you do not own" }` when the symbol is not held.
    * `400` `{ error: "cannot sell more shares than you own" }` when shares exceed the holding.
    * `500` with an `{ error }` body when the save fails.

### GET /holdings

Returns all holdings in the portfolio.

* Parameters: none.
* Success: `200` with `{ holdings: { symbol: string, shares: number, avgCostPerShare: number, currency: "CAD" | "USD" }[] }`. An empty portfolio returns `{ holdings: [] }`.
* Errors:
    * `404` `{ error: "no portfolio" }` when no portfolio exists yet.

### GET /holdings?symbol=<symbol>

Returns one holding.

* Parameters: `symbol` (query), the symbol to look up.
* Success: `200` with `{ symbol: string, shares: number, avgCostPerShare: number, currency: "CAD" | "USD" }`.
* Errors:
    * `404` `{ error: "no portfolio" }` when no portfolio exists yet.
    * `404` `{ error: "<symbol> does not exist in your portfolio" }` when the symbol is not held.

### GET /value

Returns the total current value of the portfolio in **CAD**. USD holdings are converted using `fxRate`.

* Parameters: one query parameter per held symbol, named by the symbol, whose value is its current price in the holding's currency, e.g. `GET /value?NVDA=250&MSFT=400`. Optional `fxRate` (query), CAD per 1 USD (e.g. `1.36`). Required when any holding is USD; must be a positive number.
* Success: `200` with `{ totalValue: number }` (CAD).
* Errors:
    * `404` `{ error: "no portfolio" }` when no portfolio exists yet.
    * `400` `{ error: "price for <symbol> must be a number" }` when a price query value is not numeric.
    * `400` `{ error: "missing current price for <symbol>" }` when a held symbol has no price query parameter.
    * `400` `{ error: "fxRate query parameter is required when the portfolio holds USD securities" }` when a USD holding exists and `fxRate` is omitted.
    * `400` `{ error: "fxRate must be a positive number" }` when `fxRate` is not positive.
    * `400` `{ error: "portfolio holdings cannot be empty" }` when the portfolio has no holdings.

### GET /weights

Returns the weight of each holding in the portfolio: each holding's current
value in **CAD** divided by the total CAD value. Weights sum to 1. USD holdings use `fxRate` as for `/value`.

* Parameters: symbol price query parameters as for `/value`, and optional `fxRate` with the same rules.
* Success: `200` with `{ weights: Record<string, number> }`.
* Errors: same price and `fxRate` errors as `/value`, plus empty-portfolio errors.

### GET /returns

Returns the dollar and percentage return of the portfolio versus its total cost, both in **CAD**. USD cost and value use `fxRate` as for `/value`.

* Parameters: symbol price query parameters as for `/value`, and optional `fxRate` with the same rules.
* Success: `200` with `{ dollarReturn: number, percentReturn: number }` (dollar amount in CAD).
* Errors: same price and `fxRate` errors as `/value`, plus empty-portfolio errors.

### GET /returns/per-holding

Returns the dollar and percentage return of each holding versus its own cost, in each holding's **own currency** (not converted).

* Parameters: one query parameter per held symbol, named by the symbol, whose value is its current price, e.g. `GET /returns/per-holding?NVDA=250&MSFT=360`. `fxRate` is not used for per-holding math (only accepted and ignored if present).
* Success: `200` with `Record<string, { dollarReturn: number, percentReturn: number, currency: "CAD" | "USD" }>`, keyed by symbol.
* Errors:
    * `404` `{ error: "no portfolio" }` when no portfolio exists yet.
    * `400` `{ error: "price for <symbol> must be a number" }` when a price query value is not numeric.
    * `400` `{ error: "Missing price for holding <symbol>" }` when a held symbol has no price query parameter.
    * `400` `{ error: "portfolio holdings cannot be empty" }` when the portfolio has no holdings.

### GET /transactions

Returns the history of buys and sells in the order they occurred. Only valid transactions are recorded.

* Parameters: none.
* Success: `200` with `{ type: "buy" | "sell", symbol: string, shares: number, price?: number, currency?: "CAD" | "USD" }[]`. Buys include `price` and `currency`; sells include neither `price` nor `currency`. An empty portfolio returns `[]`.
* Errors:
    * `404` `{ error: "no portfolio" }` when no portfolio exists yet.

### GET /prices

Fetches delayed market quotes for a comma-separated list of tickers.

* Parameters: `symbols` (query), for example `symbols=NVDA,MSFT` or `symbols=USDCAD=X` for the USD/CAD rate.
* Success: `200` with `{ prices: Record<string, number> }`. Keys are uppercase symbols; values are latest prices from the quote provider.
* Errors:
    * `400` when `symbols` is missing or empty.
    * `502` with an `{ error }` body when a quote cannot be fetched or validated (no price is treated as zero).

Manual price entry in the UI still works if live quotes fail.

### Unknown routes

A method and path combination with no matching route returns `404` with
`{ error: "no route matches METHOD /path" }`, e.g.
`{ error: "no route matches GET /nope" }`.