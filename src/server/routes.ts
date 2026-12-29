import { type Account, type Currency, type Holding, Portfolio, parseAccount, parseCurrency } from "../portfolio";
import { fail, type HttpRequest, type HttpResponse, type Route, respond } from "./framework/router";
import { fetchLivePrices } from "./prices";
import { AppService, saveService } from "./service";
import { parsePricesAndFx } from "./valueQuery";

function holdingJson(holding: Holding): {
	symbol: string;
	shares: number;
	avgCostPerShare: number;
	currency: Currency;
	account: Account;
} {
	return {
		symbol: holding.symbol,
		shares: holding.shares,
		avgCostPerShare: holding.avgCostPerShare,
		currency: holding.currency,
		account: holding.account,
	};
}

/**
 * The route table mapping routes to handlers. Routes are tried in order
 * and the first match is used.
 */
export const routes: Route<AppService>[] = [
	{ method: "POST", pattern: "/portfolios", handler: createPortfolio },
	{ method: "POST", pattern: "/buy", handler: buyShares },
	{ method: "POST", pattern: "/sell", handler: sellShares },
	{ method: "GET", pattern: "/holdings", handler: getHoldings },
	{ method: "GET", pattern: "/value", handler: getTotalValue },
	{ method: "GET", pattern: "/weights", handler: getWeights },
	{ method: "GET", pattern: "/returns", handler: getPortfolioReturns },
	{ method: "GET", pattern: "/returns/per-holding", handler: getPerHoldingReturns },
	{ method: "GET", pattern: "/transactions", handler: getTransactions },
	{ method: "GET", pattern: "/prices", handler: getLivePrices },
];

/**
 * Creates the portfolio. Only one portfolio is supported for now.
 *
 * @param request the http request
 * @param service the service that contains the portfolios
 * @returns 409 if a portfolio already exists, 500 for save errors, 201 on success
 */
export async function createPortfolio(_request: HttpRequest, service: AppService): Promise<HttpResponse> {
	if (service.portfolios.length > 0) {
		return fail(409, "portfolio already exists");
	}
	service.portfolios.push(new Portfolio([]));
	const saved = await saveService(service);
	if (saved.ok === false) {
		// if saved fail, we remove restore to empty portfolio, and return fail error
		service.portfolios.pop();
		return fail(500, saved.error);
	}
	return respond(201, { holdings: [] });
}

/**
 * Buy shares and updates the service.portfolios with the newly bought shares
 *
 * @param request http request
 * @param service the service that contains the portfolios
 * @returns 404 if cannot find portfolio, 400 if data is malformed, 500 for save error,
 * and or 200 with updated list of holding
 */
export async function buyShares(request: HttpRequest, service: AppService): Promise<HttpResponse> {
	// find the single portfolio, portfolio has to be in service.portfolios[0]
	const portfolio = service.portfolios[0];
	if (portfolio === undefined) {
		return fail(404, "no portfolio");
	}
	// we check that the body ({ symbol: "ticker", shares: number, price: number}) is correctly shaped
	const body = request.body;
	if (typeof body !== "object" || body === null || Array.isArray(body)) {
		return fail(400, "body must be an object with symbol, shares, and price");
	}
	const { symbol, shares, price, currency, account } = body as {
		symbol: unknown;
		shares: unknown;
		price: unknown;
		currency: unknown;
		account: unknown;
	};
	if (typeof symbol !== "string" || typeof shares !== "number" || typeof price !== "number") {
		return fail(400, "body must have a string symbol and number shares and price");
	}
	if (currency === undefined) {
		return fail(400, 'currency is required and must be "CAD" or "USD"');
	}
	const parsedCurrency = parseCurrency(currency);
	if (parsedCurrency.ok === false) {
		return fail(400, parsedCurrency.error);
	}
	if (account === undefined) {
		return fail(400, 'account is required and must be "TFSA", "FHSA", or "NON_REGISTERED"');
	}
	const parsedAccount = parseAccount(account);
	if (parsedAccount.ok === false) {
		return fail(400, parsedAccount.error);
	}
	const result = portfolio.buyShares(symbol, shares, price, parsedCurrency.value, parsedAccount.value);
	if (result.ok === false) {
		// use buyShares error message
		return fail(400, result.error);
	}
	// replace the service's portfolio with new portfolio from buyShares
	service.portfolios[0] = result.value;
	const saved = await saveService(service);
	if (saved.ok === false) {
		// go back to original portfolio if save error
		service.portfolios[0] = portfolio;
		return fail(500, saved.error);
	}
	return respond(200, {
		holdings: result.value.holdings.map((h) => holdingJson(h)),
	});
}

/**
 * Sell shares and updates the service.portfolios with the service after selling
 *
 * @param request http request
 * @param service the service that contains the portfolios
 * @returns 404 if cannot find portfolio, 400 if malformed data in request body,
 * 500 for a save error, or 200 with update holdings
 */
export async function sellShares(request: HttpRequest, service: AppService): Promise<HttpResponse> {
	const portfolio = service.portfolios[0];
	if (portfolio === undefined) {
		return fail(404, "no portfolio");
	} // all similar error checks to buyShares
	const body = request.body;
	if (typeof body !== "object" || body === null || Array.isArray(body)) {
		return fail(400, "body must be an object with symbol and shares");
	}
	const { symbol, shares, account } = body as { symbol: unknown; shares: unknown; account: unknown };
	if (typeof symbol !== "string" || typeof shares !== "number") {
		return fail(400, "body must have a string symbol and number shares");
	}
	if (account === undefined) {
		return fail(400, 'account is required and must be "TFSA", "FHSA", or "NON_REGISTERED"');
	}
	const parsedAccount = parseAccount(account);
	if (parsedAccount.ok === false) {
		return fail(400, parsedAccount.error);
	}
	const result = portfolio.sellShares(symbol, shares, parsedAccount.value);
	if (result.ok === false) {
		return fail(400, result.error);
	}
	service.portfolios[0] = result.value;
	const saved = await saveService(service);
	if (saved.ok === false) {
		service.portfolios[0] = portfolio;
		return fail(500, saved.error);
	}
	return respond(200, {
		holdings: result.value.holdings.map((h) => holdingJson(h)),
	});
}

/**
 * Get holdings that are currently in the portfolio
 *
 * @param request http request
 * @param service the service that contains the portfolios
 * @returns 404 if cannot find portfolio or 200 with holdings that are currently in portfolio
 */
export function getHoldings(request: HttpRequest, service: AppService): HttpResponse {
	const portfolio = service.portfolios[0];
	if (portfolio === undefined) {
		return fail(404, "no portfolio");
	}
	const accountFilter = request.query.account;
	let parsedAccountFilter: Account | undefined;
	if (accountFilter !== undefined) {
		const parsed = parseAccount(accountFilter);
		if (parsed.ok === false) {
			return fail(400, parsed.error);
		}
		parsedAccountFilter = parsed.value;
	}
	const symbol = request.query.symbol;
	if (symbol !== undefined) {
		const accountParam = request.query.account;
		if (accountParam !== undefined) {
			const parsed = parseAccount(accountParam);
			if (parsed.ok === false) {
				return fail(400, parsed.error);
			}
			const result = portfolio.findHolding(symbol, parsed.value);
			if (result.ok === false) {
				return fail(404, symbol + " does not exist in your portfolio");
			}
			return respond(200, holdingJson(result.value));
		}
		const matches = portfolio.holdings.filter((h) => h.symbol === symbol);
		if (matches.length === 0) {
			return fail(404, symbol + " does not exist in your portfolio");
		}
		if (matches.length > 1) {
			return fail(400, "multiple holdings for " + symbol + "; specify account query parameter");
		}
		return respond(200, holdingJson(matches[0]));
	}
	const list =
		parsedAccountFilter === undefined
			? portfolio.holdings
			: portfolio.holdings.filter((h) => h.account === parsedAccountFilter);
	return respond(200, {
		holdings: list.map((h) => holdingJson(h)),
	});
}

/**
 * Get the total value of the current portfolio
 *
 * @param request http request
 * @param service the service that contains the portfolios
 * @returns 404 if cannot find portfolio or 400 with malformed Price data, or
 * 200 with total value of portfolio
 */
export function getTotalValue(request: HttpRequest, service: AppService): HttpResponse {
	const portfolio = service.portfolios[0];
	if (portfolio === undefined) {
		return fail(404, "no portfolio");
	} // cannot find portfolio, same check
	const parsed = parsePricesAndFx(request.query);
	if (parsed.ok === false) {
		return fail(400, parsed.error);
	}
	const result = portfolio.getTotalValue(parsed.value.prices, parsed.value.fxRate, parsed.value.account);
	if (result.ok === false) {
		return fail(400, result.error);
	}
	return respond(200, { totalValue: result.value });
}

/**
 * Get the weights of each holding of the current portfolio
 *
 * @param request http request
 * @param service the service that contains the portfolios
 * @returns 404 if cannot find portfolio or 400 with malformed Price data, or
 * 200 with weights of each holding of the portfolio
 */
export function getWeights(request: HttpRequest, service: AppService): HttpResponse {
	const portfolio = service.portfolios[0];
	if (portfolio === undefined) {
		return fail(404, "no portfolio");
	}
	const parsed = parsePricesAndFx(request.query);
	if (parsed.ok === false) {
		return fail(400, parsed.error);
	}
	const result = portfolio.getWeights(parsed.value.prices, parsed.value.fxRate, parsed.value.account);
	if (result.ok === false) {
		return fail(400, result.error);
	}
	return respond(200, { weights: result.value });
}

/**
 * Get the total return of the current portfolio
 *
 * @param request http request
 * @param service the service that contains the portfolios
 * @returns 404 if cannot find portfolio or 400 with malformed Price data, or
 * 200 with total return of the portfolio
 */
export function getPortfolioReturns(request: HttpRequest, service: AppService): HttpResponse {
	const portfolio = service.portfolios[0];
	if (portfolio === undefined) {
		return fail(404, "no portfolio");
	}
	const parsed = parsePricesAndFx(request.query);
	if (parsed.ok === false) {
		return fail(400, parsed.error);
	}
	const result = portfolio.getPortfolioReturns(parsed.value.prices, parsed.value.fxRate, parsed.value.account);
	if (result.ok === false) {
		return fail(400, result.error);
	}
	return respond(200, result.value);
}

/**
 * Get the returns for each individual holding
 *
 * @param request http request
 * @param service the service that contains the portfolios
 * @returns 404 if cannot find portfolio or 400 with malformed Price data, or
 * 200 with a record of the symbol and dollar/percentage returns of each holding
 */
export function getPerHoldingReturns(request: HttpRequest, service: AppService): HttpResponse {
	const portfolio = service.portfolios[0];
	if (portfolio === undefined) {
		return fail(404, "no portfolio");
	}
	const parsed = parsePricesAndFx(request.query);
	if (parsed.ok === false) {
		return fail(400, parsed.error);
	}
	const result = portfolio.getPerHoldingReturns(parsed.value.prices);
	if (result.ok === false) {
		return fail(400, result.error);
	}
	return respond(200, result.value);
}

/**
 * Get the transaction history of the portofolio
 * @param request http request
 * @param service the service that contains the portfolios
 * @returns 404 if cannot find portfolio or
 * 200 with a list of transactions in the order they occurred
 */
export function getTransactions(request: HttpRequest, service: AppService): HttpResponse {
	const portfolio = service.portfolios[0];
	if (portfolio === undefined) {
		return fail(404, "no portfolio");
	}
	return respond(200, portfolio.transactions);
}

/**
 * Fetches live market prices for comma-separated tickers in `?symbols=NVDA,MSFT`.
 * Does not require a portfolio; holdings on the page supply the symbol list.
 */
export async function getLivePrices(request: HttpRequest, _service: AppService): Promise<HttpResponse> {
	const raw = request.query.symbols;
	if (raw === undefined || raw.trim() === "") {
		return fail(400, "query parameter symbols is required (for example symbols=NVDA,MSFT)");
	}
	const symbols = raw
		.split(",")
		.map((part) => part.trim())
		.filter((part) => part !== "");
	const fetched = await fetchLivePrices(symbols);
	if (fetched.ok === false) {
		return fail(502, fetched.error);
	}
	return respond(200, { prices: fetched.value });
}
