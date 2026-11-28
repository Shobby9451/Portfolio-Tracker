# CPSC 210 Project: Creating a Stock Portfolio Tracker
## Beginner-friendly portfolio tracking, without an annoying spreadsheet!

What this application does:

This is a software application meant for those who are unfamiliar with stock and portfolio mechanics. The user can input their holdings and historical cost, then the application helps the user calculate useful metrics such as current unrealized returns, total porfolio value, portfolio weights, and other useful functions. Again, this software application is meant to be easy to use, with simple but important functions to help the user make investment decisions with real insights.

Who is this application for: 

This application is mainly targeted towards beginner investors as well as investors that have a more sophisticated understanding of portfolio mechanics. While there are several existing applications that help provide portfolio overviews and statistics, this application is meant to be customizable and gives the user direct control over the portfolio math, appealing to investors that don't want to take a brokerages's bundled 
dashboard as a black box.

Why is this application useful:

Investing is a terribly misunderstood life-long skill that many people still believe requires a major in finance to begin. This application serves as easy-to-use alternative to many existing portfolio apps without all the complex data, charts, and information overload. 

## User Interview Section

Interviewee: 3rd year Computer Engineering Student at UBC

What I learned: 

My friend was largely unaware of what investing really is and how to get started. After explaining a rundown of what this application does, he asked a questions about the capabilities of the software. These questions were about knowing the if he made or lost money overall, what he actually owns, if it is bad if he puts all his money into one stock, etc. This helped me learn that my application had to be simple to understand and include explanations on what the functions do itself in plain english, not financial jargon. As a wrote my stories and use cases of my functions in plain and easy to understand language.

## User Stories 

### Story 1: Viewing the Holdings in My Portfolio

#### Statement: 

> As a beginner investor, I want to be able to see the symbols, share counts, and average prices, so I can see what I own at a quick glance

#### Success Criteria 

- Given a portfolio with 10 shares of NVDA with an average cost of $200 dollars and 5 shares of MSFT with an average cost of $300 dollars, when I view my holdings, I see both holdings with the correct symbol, share count, and average price.

- Given a empty portfolio, when I view my holdings, I see an empty list.

#### Error Criteria 

- Given a portfolio with only NVDA, when I view my holdings for TSLA, I get an error and a message that TSLA does not exist in my porfolio.
 
### Story 2: Buying Shares

#### Statement 

> As a beginner investor, I want to record the buying of new shares, either shares of a security I already own, or securities that I do not own yet, so that my porfolio will then reflect what I own. 

#### Success Criteria

- Given a holding a 10 NVDA shares at the average costs of $200 dollars, when I purchase 10 more shares at the average cost of $300 dollars, my porfolio holdings show 20 shares at the average cost of $250 dollars.

- Given a porfolio with no holdings, when I purchase 5 shares of MSFT at the average cost of $400 dollars, my porfolio shows my new MSFT holding with 5 shares at the average cost of $400 dollars.

#### Error Criteria

- Given any portfolio, when I purchase zero or a negative number of shares, an error message is returned, the purchase is rejected, and my portfolio is unchanged.

- Given any porfolio, when I purchase securities at a negative price, an error message is returned, the purchase is rejected, and my portfolio is unchanged.

### Story 3: Selling Shares

#### Statement

> As a beginner investor, I want to record selling shares, so my porfolio is accurate when I reduce my stock positions.

#### Success Criteria

- Given a holding of 10 NVDA shares, when I sell 4 shares, then the holding shows 6 shares with the average cost unchanged.

- Given a holding of 10 NVDA shares, when I sell all 10 shares, then the holding is removed from the portfolio.

#### Error Criteria

- Given a holding of 10 NVDA shares, when I try to sell 15 shares, then the sale is rejected and the holding still shows 10 shares.

- Given a portfolio with no TSLA holding, when I try to sell TSLA shares, then the sale is rejected with an unknown-symbol error.

### Story 4: Viewing Weights and Returns

#### Statement

> As a beginner investor, I want to see each holding's weight and my overall return explained in plain language, so that I can tell whether I'm making money and how concentrated I am.

#### Success Criteria

- Given 10 NVDA shares (avg cost $200) and 10 MSFT shares (avg cost $300), with current prices of $250 for NVDA and $400 for MSFT, when I view my portfolio summary, then the total value is $6,500, the NVDA weight is 0.38, the MSFT weight is 0.62, and the weights sum to 1.

- Given the same portfolio, when I view my returns, then the dollar return is $1500 and the percentage return is 0.3 (30%).

#### Error Criteria

- Given a portfolio where a holding is missing its current price, when I view the summary, then the calculation is rejected with a missing-price error instead of silently treating the price as zero.

### Story 5: Saving Portfolio Holdings

#### Statement 

> As an investor that uses this software, I would like to save my holdings and my overall portfolio so I can continue to add/remove/calculate returns to my existing portfolio when I return.

#### Success Criteria 

- Given a portfolio that I have created or added/removed holdings from, the saved data reflects the changes that I have made.

- Saving my portfolio requires no extra steps from me. The save occurs as part of the change itself.

- After I restart the server, my portfolios and holdings are exactly the same as I left them.

#### Error Criteria

- If the data cannot be written, the server responds with a 500 error so I know that the save will not survive a restart instead of silently pretending that the data saved. 

### Story 6: Loading and Restoring Portfolio Holdings 

#### Statement 

> As an investor using this software, I would like for my saved portfolios and holdings to be restored when the servers starts, so I can easily pick up where I left off.

#### Success Criteria

- On server startup with an existing save file, all portfolios and holdings are restored exactly how it was saved. This includes having the same tickers, shares, and accounts. 

- On startup with no existing save file, my portfolios and holdings start empty instead of failing. 

- Values such as returns, weights, and totals, are recalculated from the restored portfolios and holdings after loading. 

#### Error Criteria

- If the save file is unreadable, the server reports an error and does not start up with partial or corrupt the data.

- If the save file we are reading in holds data that would break portfolio or holding invariants, the file is refused with an error and will not be loaded in.

### Story 7: Viewing Per-Holding Returns

#### Statement: 

> As an investor, I also want to be able to see my per-holding return so I know which individual holding is doing better or worse.

#### Success Criteria 

- Given a portfolio with 10 shares of NVDA at average cost $200 and 10 shares of MSFT at average cost $300; with current prices NVDA $250 and MSFT $360, viewing per-holding returns shows NVDA with dollar return $500 and percent return 0.25, and MSFT with dollar return $600 and percent return 0.2.

- Given a portfolio with 10 shares of NVDA at average cost of $200; with current price being $150, viewing per-holding return shows NVDA with dollar return -$500 and percent return -0.25. 

#### Error Criteria 

- Given a portfolio with NVDA and MSFT shares, supplying a current price for only NVDA returns an error naming MSFT as the missing symbol.

### Story 8: Viewing Transaction History

#### Statement: 

> As an investor, I also want to be able to see my past buying and selling activity so I know which holdings I have bought and sold before.

#### Success Criteria 

- Given an empty portfolio, after buying 10 shares of NVDA and selling 4 shares of NVDA, I can view my transaction history with the entries in the order they occurred.

- Given an empty portfolio with no transactions, viewing its transaction history returns an empty list.

#### Error Criteria 

- If I try to purchase -5 shares, the purchase is rejected and no entry appears in the transaction history. Only valid transactions are recorded.

## Final Design

### Server Side

An HTTP request arrives from the browser and `dispatch` matches each endpoint using the routing table in the `routes.ts` file. The handler functions get the portfolio object in memory created by `startService` on startup. The handler functions return 404 if there is no portfolio, otherwise, the functions parse and validate the request inputs (400 if invalid). The handler functions then call its respective model function from `portfolio.ts` and map the returned `Result` to a status code and JSON body.

Invariants (rules that must always be true) live in the model (portfolio.ts). `Holding` validates its symbol, shares, and average cost invariants. `Portfolio` objects return a new immutable `Portfolio` when executing its `buyShares` and `sellShares` methods. The `getTotalValue`, `getWeights`, `getPortfolioReturns`, and `getPerHoldingReturns` rely on the `Portfolio` invariants when computing results from the holdings. The service loads and saves through `persistence.ts`. The `persistence.ts` file only reads and writes JSON and does not know anything about the model. The service maps each `Portfolio` object to plain holdings and transactions in JSON when saving and validates the saved JSON file and rebuilds the data into TypeScript objects when loading.

### Browser Side

On the browser side, `browser.ts` calls `wire(document, fetch)`, which creates a `PortfolioPage` and starts it. The `PortfolioPage` class contains the page's elements and wires the elements to two separate layers. The first layer is `src/client/api.ts` that contains the code that talks to the backend server. The file has one function per endpoint (`getHoldings`, `getHolding`, `getTransactions`, `getTotalValue`, `getWeights`, `getPortfolioReturns`, `getPerHoldingReturns`, `createPortfolio`, `buyShares`, `sellShares`). These endpoint functions rely on the `getJson` and `postJson` helpers, which send the request, handle failure, and parse the JSON from the response body on success.

The second layer is `src/client/view.ts`. This layer contains functions that turn the checked data into HTML (`holdingsHtml`, `transactionsHtml`, `valueHtml`, `perHoldingReturnsHtml`, `pricesHtml`). The HTML string is then assigned to the `innerHTML` of the element held in the `PortfolioPage`'s field (for example `holdingsElement`). The view functions never touch the DOM and the `PortfolioPage` class never talks to the server directly. Instead, the `PortfolioPage` class calls a client function in `src/client/api.ts` and obtains a `Result`. The `Result`'s value is rendered through a view function, or, on error, the message goes to `#message`. `requireElement` in `src/dom.ts` finds each element by id or throws, so the constructor establishes that every needed element exists.

The dependencies run one way. Routes depend on the service and model. The service depends on the model and persistence file. The page class depends on the client, the view file, and the DOM file. The view file depends only on the data types from the client. The client depends on `fetch` and `Result`. Nothing on the frontend imports anything from the backend model and nothing in the backend server knows about anything on the frontend page.

### Strengths

1. **Each layer can change on its own.** Because the frontend and backend meet only at the HTTP contract, the whole page can be restyled by changing `index.html`, `styles.css`, and the HTML shape returned by two view functions, without touching `api.ts`, `routes.ts`, or the model. The same boundary meant Stories 7 and 8 were added as one new model method, one new handler, and one new client function each, with no changes to existing endpoints.

2. **Every boundary validates what crosses it, and failures are values, not crashes.** The service validates saved data before rebuilding it, handlers validate requests before calling the model, and the client shape-checks every response body before returning a typed value. A bad value anywhere becomes a `Result` error with a message, which the page shows in `#message` while the old display stays. This is why a missing price, a bad share count, or a corrupt save file all produce a readable message instead of a blank page.

3. **The view layer is pure and therefore cheap to test and change.** View functions take checked data and return a string, so they can be tested with made-up data and no browser, no server, and no DOM. That ids also what made the styling work possible: changing how a holding looks meant changing `holdingsHtml` alone, and the page class, the client, and the server never noticed.

### Weaknesses

1. **There is only one portfolio, and it has no identity.** The service holds a single portfolio, routes carry no portfolio id, and every client function assumes the one portfolio. Adding a second portfolio, or one portfolio per user, would mean changes in four places: the service (an array or map keyed by id instead of one portfolio), the routes (an id in the URL), the persistence shape (a map instead of a list), and every client function plus the page class (which would have to hold the current id). Improvement: introduce a `PortfolioId` type, key the service by it, and put the id in the route paths (`/portfolios/:id/holdings`), so adding a portfolio means adding an entry, not editing every layer.

2. **The client duplicates the API contract by hand.** Each of the ten endpoint functions hand-builds its URL and hand-checks its response shape, so adding an endpoint means writing a new function, a new checker, and new wiring, and if the server renames a field the client only fails at runtime when the shape check rejects the body. Improvement: describe the contract once in a shared schema (for example a Zod schema both sides import) and derive the client checks from it, so a server change that breaks the client is caught at build time instead of in the browser.

## Demo Video

[Demo video](https://youtu.be/9CfcRXqhs1k)


### Project Specification

The project specifications can be found in [ELMS](https://elms.ltic.ubc.ca/#/2026w1/cpsc-210/project).

### Repository Mechanics

The mechanics of working with this repository can be found in [DEV.md](DEV.md).

For Phase 1 you will mainly edit this file and add new model files to your `src/` directory and test files in your `test/` directory.Most of the provided files will be used in Phase 2 and Phase 3 (specifically the Framework files, described in [FRAMEWORK.md](FRAMEWORK.md)). 

