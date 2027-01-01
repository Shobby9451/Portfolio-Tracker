# Portfolio Tracker

A beginner-friendly stock portfolio tracker. Record buys and sells, then see holdings, weights, returns, and transaction history in plain language.

**Demo:** [YouTube walkthrough](https://youtu.be/9CfcRXqhs1k)

## Why this exists

Many portfolio dashboards bury the math. This app keeps the core questions visible:

- What do I own?
- Did I make or lose money?
- Am I concentrated in one name?
- Which holding is helping or hurting?

You can enter current prices yourself or pull delayed quotes through the server, so the calculations stay inspectable.

## Features

- Create a portfolio and record buys and sells
- Track share count and average cost, including weighted-average cost after additional buys
- Look up a single holding
- Compute total value, position weights, portfolio return, and per-holding return from current prices
- Keep a chronological buy/sell history
- Save holdings and transactions to disk and restore them on restart
- Fetch delayed live quotes for your holdings (`GET /prices`) and fill the price fields in one click
- Chart **hypothetical** history: today's share counts valued at past adjusted closes (CAD), with benchmark comparison (`GET /history`). This is not actual performance because trades have no dates. History uses **Twelve Data** adjusted daily bars for US listings when `TWELVE_DATA_API_KEY` is set, **Yahoo** for Canadian (`.TO`/`.V`) symbols and as fallback, with a 6-hour server cache per symbol and range.

## How the numbers work

For a holding with `shares` and `avgCostPerShare`, given a current `price`:

- Market value = `shares * price`
- Cost basis = `shares * avgCostPerShare`
- Dollar return = market value − cost basis
- Percent return = dollar return / cost basis
- Weight = holding market value / total portfolio value

A buy of more shares of the same symbol updates average cost to the weighted average of the old and new lots. A partial sell reduces shares and leaves average cost unchanged. Selling the full position removes the holding.

If a held symbol is missing a current price, value, weight, and return calculations fail with an error instead of treating the price as zero.

## Run locally

Requirements: Node.js 24, pnpm 10.

```bash
pnpm install
pnpm test
pnpm start
```

Optional: set `TWELVE_DATA_API_KEY` to your [Twelve Data](https://twelvedata.com/) API key before `pnpm start` so live quotes use Twelve Data first (Yahoo remains the fallback). If the variable is unset, quotes use Yahoo only.

Then open [http://localhost:3000](http://localhost:3000).

Useful commands:

| Command | What it does |
|---|---|
| `pnpm start` | Start the server on port 3000 (`PORT=3100 pnpm start` for another port) |
| `pnpm test` | Run the test suite |
| `pnpm test:cover` | Run tests with coverage |
| `pnpm lint` | Lint `src/` and `test/` |
| `pnpm build` | Type-check the project |

Saved data lives in `data/portfolios.json`. That file is local runtime state and is not meant to be committed.

## Deploy on Render

[Render](https://render.com) runs this app on a public URL so you do not need your laptop online for a demo.

1. Push the repo to GitHub (if it is not there already).
2. In Render: **New** → **Web Service** → connect the repo (or **Blueprint** and point at `render.yaml` in the repo root).
3. Confirm settings (or use the blueprint defaults):
   - **Build command:** `pnpm install --frozen-lockfile && pnpm run build:client && pnpm run build`
   - **Start command:** `pnpm start`
   - **Environment:** `NODE_ENV=production` (Render sets `PORT` automatically.)
4. Deploy. Open the `https://….onrender.com` URL when the service is live.

**Notes for demos**

- On the **free** plan the service may **sleep** after idle time; the first visit can take ~30 seconds to wake up.
- Portfolio data is stored on the instance disk (`data/portfolios.json`). Redeploys or disk resets can clear it—fine for a sample portfolio, not for long-term storage.
- Live quote requests go from Render to Yahoo’s public chart API; if quotes fail, try again later (see `GET /prices` in [API.md](API.md)).

After deploy, add your live URL next to the YouTube demo link at the top of this README.

## Project layout

```
src/portfolio.ts              Portfolio model and return math
src/server/                   HTTP handlers, persistence, REST framework
src/client/                   Browser API client and HTML rendering
src/app.ts                    Page wiring
public/                       Static UI
test/                         Model and handler tests
API.md                        Endpoint contract
ARCHITECTURE.md               Design notes
```

## Design

The browser and server meet only at the HTTP API. Handlers validate requests, call the portfolio model, and map results to status codes. The model owns the invariants: non-empty symbols, positive share counts and prices, no duplicate holdings, and immutable updates on buy and sell.

See [ARCHITECTURE.md](ARCHITECTURE.md) for the layering, strengths, and current limits. See [API.md](API.md) for the endpoint contract.

## Current limits

- One portfolio per running server
- Live quotes use a public chart API on the server; manual entry still works if quotes fail
- The client checks API response shapes by hand

## Background

The HTTP routing layer started from a small starter framework. The portfolio model, API, persistence, tests, and UI were built on top of that.
