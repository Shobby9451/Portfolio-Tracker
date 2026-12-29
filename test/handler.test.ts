import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { dispatch } from "../src/server/framework/router";
import { clearQuoteCacheForTests } from "../src/server/prices";
import { routes } from "../src/server/routes";
import { type AppService, startService } from "../src/server/service";

/**
 * Helper function to create a fresh service with empty portfolio
 *
 */
async function serviceWithPortfolio(): Promise<{ service: AppService; path: string }> {
	const dir = await mkdtemp(join(tmpdir(), "portfolios-"));
	const path = join(dir, "portfolios.json");
	const service = await startService(path);
	await dispatch(routes, service, "POST", "/portfolios", undefined);
	return { service, path };
}

/**
 * Helper function to create a service with no portfolio.
 * Users must first create an empty portfolio with POST /portfolios,
 * otherwise later requests return 404 "no portfolio".
 */
async function bareService(): Promise<{ service: AppService; path: string }> {
	const dir = await mkdtemp(join(tmpdir(), "portfolios-"));
	const path = join(dir, "portfolios.json");
	const service = await startService(path); // absence of dispatch means no empty Portfolio in portfolios:
	return { service, path };
}

describe("Viewing the holdings in my portfolio", () => {
	test("shows holdings with correct symbol, shares, and average price", async () => {
		const { service } = await serviceWithPortfolio(); // pull service from result of serviceWithPortfolio
		await dispatch(routes, service, "POST", "/buy", {
			symbol: "NVDA",
			shares: 10,
			price: 200,
			currency: "CAD",
			account: "NON_REGISTERED",
		});
		await dispatch(routes, service, "POST", "/buy", {
			symbol: "MSFT",
			shares: 5,
			price: 300,
			currency: "CAD",
			account: "NON_REGISTERED",
		});
		const res = await dispatch(routes, service, "GET", "/holdings", undefined);
		expect(res.status).toBe(200);
		expect(res.body).toEqual({
			holdings: [
				{ symbol: "NVDA", shares: 10, avgCostPerShare: 200, currency: "CAD", account: "NON_REGISTERED" },
				{ symbol: "MSFT", shares: 5, avgCostPerShare: 300, currency: "CAD", account: "NON_REGISTERED" },
			],
		});
	});

	test("empty portfolio shows an empty list", async () => {
		const { service } = await serviceWithPortfolio();
		const res = await dispatch(routes, service, "GET", "/holdings", undefined);
		expect(res.status).toBe(200);
		expect(res.body).toEqual({ holdings: [] });
	});

	test("unknown symbol returns 404 with an error body", async () => {
		const { service } = await serviceWithPortfolio();
		await dispatch(routes, service, "POST", "/buy", {
			symbol: "NVDA",
			shares: 10,
			price: 200,
			currency: "CAD",
			account: "NON_REGISTERED",
		});
		const res = await dispatch(routes, service, "GET", "/holdings?symbol=TSLA", undefined);
		expect(res.status).toBe(404);
		expect(res.body).toEqual({ error: "TSLA does not exist in your portfolio" });
	});
});

describe("Buying shares", () => {
	test("buying more of a held security updates the weighted average", async () => {
		const { service } = await serviceWithPortfolio();
		await dispatch(routes, service, "POST", "/buy", {
			symbol: "NVDA",
			shares: 10,
			price: 200,
			currency: "CAD",
			account: "NON_REGISTERED",
		});
		const res = await dispatch(routes, service, "POST", "/buy", {
			symbol: "NVDA",
			shares: 10,
			price: 300,
			currency: "CAD",
			account: "NON_REGISTERED",
		}); // we buy 10 more shares in our portfolio
		expect(res.status).toBe(200);
		expect(res.body).toEqual({
			holdings: [{ symbol: "NVDA", shares: 20, avgCostPerShare: 250, currency: "CAD", account: "NON_REGISTERED" }], // updates to 250 per share cost
		});
	});

	test("buying a new security adds a holding", async () => {
		const { service } = await serviceWithPortfolio();
		const res = await dispatch(routes, service, "POST", "/buy", {
			symbol: "MSFT",
			shares: 5,
			price: 400,
			currency: "CAD",
			account: "NON_REGISTERED",
		});
		expect(res.status).toBe(200);
		expect(res.body).toEqual({
			holdings: [{ symbol: "MSFT", shares: 5, avgCostPerShare: 400, currency: "CAD", account: "NON_REGISTERED" }],
		});
	});

	test("zero shares is rejected and the portfolio is unchanged", async () => {
		const { service } = await serviceWithPortfolio();
		await dispatch(routes, service, "POST", "/buy", {
			symbol: "NVDA",
			shares: 10,
			price: 200,
			currency: "CAD",
			account: "NON_REGISTERED",
		});
		const res = await dispatch(routes, service, "POST", "/buy", {
			symbol: "NVDA",
			shares: 0,
			price: 200,
			currency: "CAD",
			account: "NON_REGISTERED",
		});
		expect(res.status).toBe(400);
		expect(res.body).toEqual({ error: "number of shares cannot be zero or negative" });
		const after = await dispatch(routes, service, "GET", "/holdings", undefined);
		expect(after.body).toEqual({
			holdings: [{ symbol: "NVDA", shares: 10, avgCostPerShare: 200, currency: "CAD", account: "NON_REGISTERED" }], // after rejecting, holdings is still the same as first buy
		});
	});

	test("negative price is rejected", async () => {
		const { service } = await serviceWithPortfolio();
		const res = await dispatch(routes, service, "POST", "/buy", {
			symbol: "NVDA",
			shares: 10,
			price: -50,
			currency: "CAD",
			account: "NON_REGISTERED",
		});
		expect(res.status).toBe(400);
		expect(res.body).toEqual({ error: "price cannot be zero or negative" });
	});

	test("buy with no portfolio returns 404", async () => {
		const { service } = await bareService();
		const res = await dispatch(routes, service, "POST", "/buy", {
			symbol: "NVDA",
			shares: 10,
			price: 200,
			currency: "CAD",
			account: "NON_REGISTERED",
		});
		expect(res.status).toBe(404);
		expect(res.body).toEqual({ error: "no portfolio" });
	});
});

describe("Selling shares", () => {
	test("partial sell reduces shares and leaves average cost unchanged", async () => {
		const { service } = await serviceWithPortfolio();
		await dispatch(routes, service, "POST", "/buy", {
			symbol: "NVDA",
			shares: 10,
			price: 200,
			currency: "CAD",
			account: "NON_REGISTERED",
		});
		const res = await dispatch(routes, service, "POST", "/sell", {
			symbol: "NVDA",
			shares: 4,
			account: "NON_REGISTERED",
		});
		expect(res.status).toBe(200);
		expect(res.body).toEqual({
			holdings: [{ symbol: "NVDA", shares: 6, avgCostPerShare: 200, currency: "CAD", account: "NON_REGISTERED" }],
		});
	});

	test("selling all shares removes the holding", async () => {
		const { service } = await serviceWithPortfolio();
		await dispatch(routes, service, "POST", "/buy", {
			symbol: "NVDA",
			shares: 10,
			price: 200,
			currency: "CAD",
			account: "NON_REGISTERED",
		});
		const res = await dispatch(routes, service, "POST", "/sell", {
			symbol: "NVDA",
			shares: 10,
			account: "NON_REGISTERED",
		});
		expect(res.status).toBe(200);
		expect(res.body).toEqual({ holdings: [] });
	});

	test("oversell is rejected and the holding is unchanged", async () => {
		const { service } = await serviceWithPortfolio();
		await dispatch(routes, service, "POST", "/buy", {
			symbol: "NVDA",
			shares: 10,
			price: 200,
			currency: "CAD",
			account: "NON_REGISTERED",
		});
		const res = await dispatch(routes, service, "POST", "/sell", {
			symbol: "NVDA",
			shares: 15,
			account: "NON_REGISTERED",
		});
		expect(res.status).toBe(400);
		expect(res.body).toEqual({ error: "cannot sell more shares than you own" });
		const after = await dispatch(routes, service, "GET", "/holdings", undefined);
		expect(after.body).toEqual({
			holdings: [{ symbol: "NVDA", shares: 10, avgCostPerShare: 200, currency: "CAD", account: "NON_REGISTERED" }],
		});
	});

	test("selling an unheld symbol is rejected", async () => {
		const { service } = await serviceWithPortfolio();
		const res = await dispatch(routes, service, "POST", "/sell", {
			symbol: "TSLA",
			shares: 5,
			account: "NON_REGISTERED",
		});
		expect(res.status).toBe(400);
		expect(res.body).toEqual({ error: "cannot sell shares from a security you do not own" });
	});
});

describe("Viewing weights and returns", () => {
	async function serviceWithTwoHoldings(): Promise<AppService> {
		const { service } = await serviceWithPortfolio();
		await dispatch(routes, service, "POST", "/buy", {
			symbol: "NVDA",
			shares: 10,
			price: 200,
			currency: "CAD",
			account: "NON_REGISTERED",
		});
		await dispatch(routes, service, "POST", "/buy", {
			symbol: "MSFT",
			shares: 10,
			price: 300,
			currency: "CAD",
			account: "NON_REGISTERED",
		});
		return service;
	}

	test("total value is the sum of shares times price", async () => {
		const service = await serviceWithTwoHoldings();
		const res = await dispatch(routes, service, "GET", "/value?NVDA=250&MSFT=400", undefined);
		expect(res.status).toBe(200);
		expect(res.body).toEqual({ totalValue: 6500 });
	});

	test("weights are proportional to value and sum to 1", async () => {
		const service = await serviceWithTwoHoldings();
		const res = await dispatch(routes, service, "GET", "/weights?NVDA=250&MSFT=400", undefined);
		expect(res.status).toBe(200);
		const body = res.body as { weights: Record<string, number> };
		expect(body.weights["NVDA@NON_REGISTERED"]).toBeCloseTo(2500 / 6500);
		expect(body.weights["MSFT@NON_REGISTERED"]).toBeCloseTo(4000 / 6500);
		expect(body.weights["NVDA@NON_REGISTERED"] + body.weights["MSFT@NON_REGISTERED"]).toBeCloseTo(1);
	});

	test("returns are dollar and percent gain over cost", async () => {
		const service = await serviceWithTwoHoldings();
		const res = await dispatch(routes, service, "GET", "/returns?NVDA=250&MSFT=400", undefined);
		expect(res.status).toBe(200);
		expect(res.body).toEqual({ dollarReturn: 1500, percentReturn: 0.3 });
	});

	test("missing price is rejected instead of treated as zero", async () => {
		const service = await serviceWithTwoHoldings();
		const res = await dispatch(routes, service, "GET", "/value?NVDA=250", undefined);
		expect(res.status).toBe(400);
		expect(res.body).toEqual({ error: "missing current price for MSFT" });
	});
});

describe("Currency API", () => {
	test("buy without currency returns 400", async () => {
		const { service } = await serviceWithPortfolio();
		const res = await dispatch(routes, service, "POST", "/buy", { symbol: "NVDA", shares: 10, price: 200 });
		expect(res.status).toBe(400);
		expect(res.body).toEqual({ error: 'currency is required and must be "CAD" or "USD"' });
	});

	test("value with USD holding and no fxRate returns 400", async () => {
		const { service } = await serviceWithPortfolio();
		await dispatch(routes, service, "POST", "/buy", {
			symbol: "NVDA",
			shares: 10,
			price: 100,
			currency: "USD",
			account: "NON_REGISTERED",
		});
		const res = await dispatch(routes, service, "GET", "/value?NVDA=150", undefined);
		expect(res.status).toBe(400);
		expect(res.body).toEqual({
			error: "fxRate query parameter is required when the portfolio holds USD securities",
		});
	});

	test("value with fxRate converts USD holdings to CAD", async () => {
		const { service } = await serviceWithPortfolio();
		await dispatch(routes, service, "POST", "/buy", {
			symbol: "NVDA",
			shares: 10,
			price: 100,
			currency: "USD",
			account: "NON_REGISTERED",
		});
		const res = await dispatch(routes, service, "GET", "/value?NVDA=150&fxRate=1.36", undefined);
		expect(res.status).toBe(200);
		expect(res.body).toEqual({ totalValue: 2040 });
		const returns = await dispatch(routes, service, "GET", "/returns?NVDA=150&fxRate=1.36", undefined);
		expect(returns.status).toBe(200);
		expect(returns.body).toEqual({ dollarReturn: 680, percentReturn: 0.5 });
	});

	test("holdings saved without currency load as CAD", async () => {
		const dir = await mkdtemp(join(tmpdir(), "portfolios-"));
		const path = join(dir, "portfolios.json");
		await writeFile(
			path,
			JSON.stringify([
				{
					holdings: [{ symbol: "NVDA", shares: 10, avgCostPerShare: 200 }],
					transactions: [{ type: "buy", symbol: "NVDA", shares: 10, price: 200 }],
				},
			]),
		);
		const service = await startService(path);
		const res = await dispatch(routes, service, "GET", "/holdings", undefined);
		expect(res.status).toBe(200);
		expect(res.body).toEqual({
			holdings: [{ symbol: "NVDA", shares: 10, avgCostPerShare: 200, currency: "CAD", account: "NON_REGISTERED" }],
		});
	});
});

describe("Creating a portfolio", () => {
	test("creates an empty portfolio with 201", async () => {
		const { service } = await bareService();
		const res = await dispatch(routes, service, "POST", "/portfolios", undefined);
		expect(res.status).toBe(201);
		expect(res.body).toEqual({ holdings: [] });
	});

	test("second create returns 409", async () => {
		const { service } = await serviceWithPortfolio();
		const res = await dispatch(routes, service, "POST", "/portfolios", undefined);
		expect(res.status).toBe(409);
		expect(res.body).toEqual({ error: "portfolio already exists" });
	});
});

describe("Stories 5/6: Saving and loading", () => {
	test("change via dispatch survives a fresh service", async () => {
		const { service, path } = await serviceWithPortfolio();
		const bought = await dispatch(routes, service, "POST", "/buy", {
			symbol: "NVDA",
			shares: 10,
			price: 200,
			currency: "CAD",
			account: "NON_REGISTERED",
		});
		expect(bought.status).toBe(200);
		const fresh = await startService(path);
		const back = await dispatch(routes, fresh, "GET", "/holdings", undefined);
		expect(back.status).toBe(200);
		expect(back.body).toEqual({
			holdings: [{ symbol: "NVDA", shares: 10, avgCostPerShare: 200, currency: "CAD", account: "NON_REGISTERED" }],
		});
	});

	test("corrupt file is refused with an error", async () => {
		const { path } = await bareService();
		await writeFile(path, "this is not json");
		await expect(startService(path)).rejects.toThrow("is not valid JSON");
	});

	test("no file starts empty instead of failing", async () => {
		const { service } = await bareService();
		expect(service.portfolios).toEqual([]);
	});

	test("invariant-breaking file is refused", async () => {
		const { path } = await bareService();
		await writeFile(path, JSON.stringify([{ holdings: [{ symbol: "NVDA", shares: -5, avgCostPerShare: 200 }] }]));
		await expect(startService(path)).rejects.toThrow("shares cannot be zero or negative");
	});

	test("invalid holding currency is refused", async () => {
		const { path } = await bareService();
		await writeFile(
			path,
			JSON.stringify([{ holdings: [{ symbol: "NVDA", shares: 10, avgCostPerShare: 200, currency: "EUR" }] }]),
		);
		await expect(startService(path)).rejects.toThrow("saved holding has invalid field types");
	});
});

describe("Routing", () => {
	test("unknown route returns 404", async () => {
		const { service } = await serviceWithPortfolio();
		const res = await dispatch(routes, service, "GET", "/nope", undefined);
		expect(res.status).toBe(404);
		expect(res.body).toEqual({ error: "no route matches GET /nope" });
	});
});

describe("Viewing per-holding returns", () => {
	async function serviceWithReturnHoldings(): Promise<AppService> {
		const { service } = await serviceWithPortfolio();
		await dispatch(routes, service, "POST", "/buy", {
			symbol: "NVDA",
			shares: 10,
			price: 200,
			currency: "CAD",
			account: "NON_REGISTERED",
		});
		await dispatch(routes, service, "POST", "/buy", {
			symbol: "MSFT",
			shares: 10,
			price: 300,
			currency: "CAD",
			account: "NON_REGISTERED",
		});
		return service;
	}

	test("shows each holding's dollar and percent return", async () => {
		const service = await serviceWithReturnHoldings();
		const res = await dispatch(routes, service, "GET", "/returns/per-holding?NVDA=250&MSFT=360", undefined);
		expect(res.status).toBe(200);
		expect(res.body).toEqual([
			{
				symbol: "NVDA",
				account: "NON_REGISTERED",
				dollarReturn: 500,
				percentReturn: 0.25,
				currency: "CAD",
			},
			{
				symbol: "MSFT",
				account: "NON_REGISTERED",
				dollarReturn: 600,
				percentReturn: 0.2,
				currency: "CAD",
			},
		]);
	});

	test("missing price is rejected and names the missing symbol", async () => {
		const service = await serviceWithReturnHoldings();
		const res = await dispatch(routes, service, "GET", "/returns/per-holding?NVDA=250", undefined);
		expect(res.status).toBe(400);
		expect(res.body).toEqual({ error: "Missing price for holding MSFT" });
	});
});

describe("Viewing transaction history", () => {
	test("buy then sell shows entries in order", async () => {
		const { service } = await serviceWithPortfolio();
		await dispatch(routes, service, "POST", "/buy", {
			symbol: "NVDA",
			shares: 10,
			price: 200,
			currency: "CAD",
			account: "NON_REGISTERED",
		});
		await dispatch(routes, service, "POST", "/sell", { symbol: "NVDA", shares: 4, account: "NON_REGISTERED" });
		const res = await dispatch(routes, service, "GET", "/transactions", undefined);
		expect(res.status).toBe(200);
		expect(res.body).toEqual([
			{ type: "buy", symbol: "NVDA", shares: 10, price: 200, currency: "CAD", account: "NON_REGISTERED" },
			{ type: "sell", symbol: "NVDA", shares: 4, account: "NON_REGISTERED" },
		]);
	});

	test("empty portfolio shows an empty list", async () => {
		const { service } = await serviceWithPortfolio();
		const res = await dispatch(routes, service, "GET", "/transactions", undefined);
		expect(res.status).toBe(200);
		expect(res.body).toEqual([]);
	});

	test("rejected buy records no transaction", async () => {
		const { service } = await serviceWithPortfolio();
		const res = await dispatch(routes, service, "POST", "/buy", {
			symbol: "NVDA",
			shares: -5,
			price: 200,
			currency: "CAD",
			account: "NON_REGISTERED",
		});
		expect(res.status).toBe(400);
		expect(res.body).toEqual({ error: "number of shares cannot be zero or negative" });
		const after = await dispatch(routes, service, "GET", "/transactions", undefined);
		expect(after.status).toBe(200);
		expect(after.body).toEqual([]);
	});

	test("no portfolio returns 404", async () => {
		const { service } = await bareService();
		const res = await dispatch(routes, service, "GET", "/transactions", undefined);
		expect(res.status).toBe(404);
		expect(res.body).toEqual({ error: "no portfolio" });
	});

	test("history survives a fresh service", async () => {
		const { service, path } = await serviceWithPortfolio();
		await dispatch(routes, service, "POST", "/buy", {
			symbol: "NVDA",
			shares: 10,
			price: 200,
			currency: "CAD",
			account: "NON_REGISTERED",
		});
		await dispatch(routes, service, "POST", "/sell", { symbol: "NVDA", shares: 4, account: "NON_REGISTERED" });
		const fresh = await startService(path);
		const res = await dispatch(routes, fresh, "GET", "/transactions", undefined);
		expect(res.status).toBe(200);
		expect(res.body).toEqual([
			{ type: "buy", symbol: "NVDA", shares: 10, price: 200, currency: "CAD", account: "NON_REGISTERED" },
			{ type: "sell", symbol: "NVDA", shares: 4, account: "NON_REGISTERED" },
		]);
	});
});

describe("Account API", () => {
	test("buy without account returns 400", async () => {
		const { service } = await serviceWithPortfolio();
		const res = await dispatch(routes, service, "POST", "/buy", {
			symbol: "NVDA",
			shares: 10,
			price: 200,
			currency: "CAD",
		});
		expect(res.status).toBe(400);
		expect(res.body).toEqual({
			error: 'account is required and must be "TFSA", "FHSA", or "NON_REGISTERED"',
		});
	});

	test("holdings filter by account returns only that account", async () => {
		const { service } = await serviceWithPortfolio();
		await dispatch(routes, service, "POST", "/buy", {
			symbol: "NVDA",
			shares: 5,
			price: 200,
			currency: "CAD",
			account: "TFSA",
		});
		await dispatch(routes, service, "POST", "/buy", {
			symbol: "NVDA",
			shares: 3,
			price: 200,
			currency: "CAD",
			account: "FHSA",
		});
		const res = await dispatch(routes, service, "GET", "/holdings?account=TFSA", undefined);
		expect(res.status).toBe(200);
		expect(res.body).toEqual({
			holdings: [{ symbol: "NVDA", shares: 5, avgCostPerShare: 200, currency: "CAD", account: "TFSA" }],
		});
	});

	test("per-holding returns has one entry per symbol and account", async () => {
		const { service } = await serviceWithPortfolio();
		await dispatch(routes, service, "POST", "/buy", {
			symbol: "NVDA",
			shares: 5,
			price: 100,
			currency: "CAD",
			account: "TFSA",
		});
		await dispatch(routes, service, "POST", "/buy", {
			symbol: "NVDA",
			shares: 5,
			price: 120,
			currency: "CAD",
			account: "FHSA",
		});
		const res = await dispatch(routes, service, "GET", "/returns/per-holding?NVDA=150", undefined);
		expect(res.status).toBe(200);
		expect(res.body).toHaveLength(2);
		expect(res.body).toEqual(
			expect.arrayContaining([
				expect.objectContaining({ symbol: "NVDA", account: "TFSA", dollarReturn: 250 }),
				expect.objectContaining({ symbol: "NVDA", account: "FHSA", dollarReturn: 150 }),
			]),
		);
	});

	test("filtered-empty account returns zero value weights and returns", async () => {
		const { service } = await serviceWithPortfolio();
		await dispatch(routes, service, "POST", "/buy", {
			symbol: "NVDA",
			shares: 10,
			price: 100,
			currency: "CAD",
			account: "TFSA",
		});
		const value = await dispatch(routes, service, "GET", "/value?NVDA=150&account=FHSA", undefined);
		expect(value.status).toBe(200);
		expect(value.body).toEqual({ totalValue: 0 });
		const weights = await dispatch(routes, service, "GET", "/weights?NVDA=150&account=FHSA", undefined);
		expect(weights.status).toBe(200);
		expect(weights.body).toEqual({ weights: {} });
		const returns = await dispatch(routes, service, "GET", "/returns?NVDA=150&account=FHSA", undefined);
		expect(returns.status).toBe(200);
		expect(returns.body).toEqual({ dollarReturn: 0, percentReturn: 0 });
	});

	test("holdings saved without account load as NON_REGISTERED", async () => {
		const dir = await mkdtemp(join(tmpdir(), "portfolios-"));
		const path = join(dir, "portfolios.json");
		await writeFile(
			path,
			JSON.stringify([
				{
					holdings: [{ symbol: "NVDA", shares: 10, avgCostPerShare: 200, currency: "CAD" }],
					transactions: [],
				},
			]),
		);
		const service = await startService(path);
		const res = await dispatch(routes, service, "GET", "/holdings", undefined);
		expect(res.body).toEqual({
			holdings: [{ symbol: "NVDA", shares: 10, avgCostPerShare: 200, currency: "CAD", account: "NON_REGISTERED" }],
		});
	});
});

describe("Live market prices", () => {
	beforeEach(() => {
		vi.stubGlobal("fetch", (url: string): Promise<Response> => {
			const symbol = decodeURIComponent(url.split("/chart/")[1]?.split("?")[0] ?? "");
			const quotes: Record<string, number> = { NVDA: 250.5, MSFT: 400 };
			const price = quotes[symbol];
			if (price === undefined) {
				return Promise.resolve(new Response("missing", { status: 404 }));
			}
			return Promise.resolve(
				new Response(JSON.stringify({ chart: { result: [{ meta: { regularMarketPrice: price } }] } }), {
					status: 200,
				}),
			);
		});
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		clearQuoteCacheForTests();
	});

	test("returns prices for requested symbols", async () => {
		const { service } = await bareService();
		const res = await dispatch(routes, service, "GET", "/prices?symbols=NVDA,MSFT", undefined);
		expect(res.status).toBe(200);
		expect(res.body).toEqual({ prices: { NVDA: 250.5, MSFT: 400 } });
	});

	test("missing symbols parameter is rejected", async () => {
		const { service } = await bareService();
		const res = await dispatch(routes, service, "GET", "/prices", undefined);
		expect(res.status).toBe(400);
		expect(res.body).toEqual({ error: "query parameter symbols is required (for example symbols=NVDA,MSFT)" });
	});
});
