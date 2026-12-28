# Architecture

## Request flow

An HTTP request arrives from the browser and `dispatch` matches each endpoint using the routing table in `src/server/routes.ts`. Handlers load the in-memory portfolio created by `startService` on startup. They return 404 if there is no portfolio, parse and validate inputs (400 if invalid), call the matching model function in `src/portfolio.ts`, and map the returned `Result` to a status code and JSON body.

Invariants live in the model. `Holding` validates symbol, shares, and average cost. `Portfolio` returns a new immutable `Portfolio` from `buyShares` and `sellShares`. Value, weight, and return calculations rely on those invariants. The service loads and saves through `persistence.ts`, which only reads and writes JSON. The service maps each `Portfolio` to plain holdings and transactions when saving, then validates the saved JSON and rebuilds TypeScript objects when loading.

## Browser

`browser.ts` calls `wire(document, fetch)`, which creates a `PortfolioPage` and starts it. `PortfolioPage` holds the page elements and talks to two layers:

1. `src/client/api.ts` — one function per endpoint. Shared `getJson` and `postJson` helpers send the request, handle failure, and parse JSON on success.
2. `src/client/view.ts` — functions that turn checked data into HTML. The page assigns that HTML to the matching element.

View functions never touch the DOM. `PortfolioPage` never talks to the server directly. It calls a client function, then either renders the `Result` value or shows the error in `#message`. `requireElement` in `src/dom.ts` finds each element by id or throws, so the constructor establishes that every needed element exists.

Dependencies run one way. Routes depend on the service and model. The service depends on the model and persistence. The page depends on the client, the view, and the DOM helper. The view depends only on client data types. The client depends on `fetch` and `Result`. The frontend does not import the backend model, and the server does not know about the page.

## Strengths

1. **Each layer can change on its own.** The frontend and backend meet only at the HTTP contract, so the page can be restyled without touching handlers or the model. Per-holding returns and transaction history were added as one model method, one handler, and one client function each.

2. **Boundaries validate what crosses them, and failures are values.** The service validates saved data before rebuilding it, handlers validate requests before calling the model, and the client shape-checks every response body. A bad value becomes a `Result` error with a message, which the page shows while the old display stays.

3. **The view layer is pure.** View functions take checked data and return a string, so they can be tested with made-up data and no browser, server, or DOM.

## Limits and next improvements

1. **There is only one portfolio, and it has no identity.** The service holds a single portfolio, routes carry no portfolio id, and every client function assumes that one portfolio. A next step is a `PortfolioId` type, a service keyed by id, and routes such as `/portfolios/:id/holdings`.

2. **The client duplicates the API contract by hand.** Each endpoint function builds its URL and checks its response shape. A shared schema would catch a server field rename at build time instead of in the browser.

3. **Prices are manual.** A later version could pull current prices from a market-data API while keeping the same value, weight, and return math.
