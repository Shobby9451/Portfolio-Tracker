import { describe, expect, test } from "vitest";
import { Holding, Portfolio, Prices } from "../src/portfolio";

describe("Holding Constructor tests", () => {
	test("constructor successfully makes a new HoldingClass", () => {
		const holding = new Holding("NVDA", 10, 200);
		expect(holding.symbol).toEqual("NVDA");
		expect(holding.shares).toEqual(10);
		expect(holding.avgCostPerShare).toEqual(200);
	});
	test("throws error when symbol is empty", () =>
		expect(() => new Holding("", 100, 100)).toThrow("symbol cannot be empty"));
	test("throws error when shares is zero", () =>
		expect(() => new Holding("NVDA", 0, 100)).toThrow("shares cannot be zero or negative"));
	test("throws error when shares is negative", () =>
		expect(() => new Holding("NVDA", -1, 100)).toThrow("shares cannot be zero or negative"));
	test("throws error when average cost is zero", () =>
		expect(() => new Holding("NVDA", 10, 0)).toThrow("average cost per share cannot be zero or negative"));
	test("returns error when average cost is negative", () =>
		expect(() => new Holding("NVDA", 10, -1)).toThrow("average cost per share cannot be zero or negative"));
});

describe("Portfolio constructor tests", () => {
	test("constructor successfully makes a new portfolio", () => {
		const portfolio = new Portfolio([new Holding("NVDA", 10, 200), new Holding("MSFT", 10, 300)]);
		expect(portfolio.holdings).toEqual([new Holding("NVDA", 10, 200), new Holding("MSFT", 10, 300)]);
	});
	test("returns error when there is a duplicate stock in our holdings list", () => {
		expect(() => new Portfolio([new Holding("NVDA", 10, 200), new Holding("NVDA", 10, 300)])).to.throw(
			"portfolio cannot have duplicate securities",
		);
	});
});
// Holdings lookup

describe("getHoldings method tests", () => {
	test("getHoldings succesfully creates fresh array of holdings under portfolio", () => {
		const portfolio = new Portfolio([new Holding("NVDA", 10, 200), new Holding("MSFT", 10, 300)]);
		expect(portfolio.holdings).toEqual([new Holding("NVDA", 10, 200), new Holding("MSFT", 10, 300)]);
	});
	test("returns an empty holdings list if portfolio is empty", () => {
		const portfolio = new Portfolio([]);
		expect(portfolio.holdings).toEqual([]);
	});
});

describe("findHolding method tests", () => {
	test("findHolding successfully finds an existing holding in our portfolio", () => {
		const portfolio = new Portfolio([new Holding("NVDA", 10, 200), new Holding("MSFT", 10, 300)]);
		const result = portfolio.findHolding("NVDA"); // returns result with value of HoldingClass
		expect(result.ok).toEqual(true);
		if (result.ok === true) {
			expect(result.value.symbol).toEqual("NVDA");
			expect(result.value.shares).toEqual(10);
			expect(result.value.avgCostPerShare).toEqual(200);
		}
	});
	test("returns error when stock we are trying to find is not in our portfolio", () => {
		const portfolio = new Portfolio([new Holding("NVDA", 10, 200), new Holding("MSFT", 10, 300)]);
		expect(portfolio.findHolding("TSLA")).toEqual({
			ok: false,
			error: "stock does not exist in current portfolio",
		});
	});
});

// Buying shares

const portfolio1 = new Portfolio([new Holding("NVDA", 10, 200), new Holding("MSFT", 10, 300)]);

const emptyPortfolio = new Portfolio([]);

describe("buyShares method tests", () => {
	test("buying more shares of an existing holding", () => {
		const result = portfolio1.buyShares("NVDA", 10, 300, "CAD");
		expect(result.ok).toEqual(true);
		if (result.ok === true) {
			expect(
				result.value.holdings.map((h) => ({
					symbol: h.symbol,
					shares: h.shares,
					avgCostPerShare: h.avgCostPerShare,
				})),
			).toEqual([
				{ symbol: "NVDA", shares: 20, avgCostPerShare: 250 },
				{ symbol: "MSFT", shares: 10, avgCostPerShare: 300 },
			]);
		}
	});
	test("buying shares into an empty portfolio", () => {
		const result = emptyPortfolio.buyShares("NVDA", 10, 300, "CAD");
		expect(result.ok).toEqual(true);
		if (result.ok === true) {
			expect(result.value.holdings).toEqual([new Holding("NVDA", 10, 300)]);
		}
	});
	test("buying shares of a new stock position", () => {
		const result = portfolio1.buyShares("TSLA", 10, 350, "CAD");
		expect(result.ok).toEqual(true);
		if (result.ok === true) {
			expect(
				result.value.holdings.map((h) => ({
					symbol: h.symbol,
					shares: h.shares,
					avgCostPerShare: h.avgCostPerShare,
				})),
			).toEqual([
				{ symbol: "NVDA", shares: 10, avgCostPerShare: 200 },
				{ symbol: "MSFT", shares: 10, avgCostPerShare: 300 },
				{ symbol: "TSLA", shares: 10, avgCostPerShare: 350 },
			]);
		}
	});
	test("returns error message when symbol is empty", () =>
		expect(portfolio1.buyShares("", 10, 200, "CAD")).toEqual({ ok: false, error: "symbol cannot be empty" }));
	test("returns error message when number of shares is zero", () =>
		expect(portfolio1.buyShares("NVDA", 0, 200, "CAD")).toEqual({
			ok: false,
			error: "number of shares cannot be zero or negative",
		}));
	test("returns error message when number of shares is negative", () =>
		expect(portfolio1.buyShares("NVDA", -1, 200, "CAD")).toEqual({
			ok: false,
			error: "number of shares cannot be zero or negative",
		}));
	test("returns error message when price is zero", () =>
		expect(portfolio1.buyShares("NVDA", 10, 0, "CAD")).toEqual({
			ok: false,
			error: "price cannot be zero or negative",
		}));
	test("returns error message when price is negative", () =>
		expect(portfolio1.buyShares("NVDA", 10, -1, "CAD")).toEqual({
			ok: false,
			error: "price cannot be zero or negative",
		}));
});

// Selling shares

describe("sellShares methods tests", () => {
	test("selling all shares of an existing holding", () => {
		const result = portfolio1.sellShares("NVDA", 10);
		expect(result.ok).toBe(true);
		if (result.ok === true) {
			expect(
				result.value.holdings.map((h) => ({
					symbol: h.symbol,
					shares: h.shares,
					avgCostPerShare: h.avgCostPerShare,
				})),
			).toEqual([{ symbol: "MSFT", shares: 10, avgCostPerShare: 300 }]);
		}
	});
	test("selling a partial amount of shares of an existing holding", () => {
		const result = portfolio1.sellShares("NVDA", 4);
		expect(result.ok).toBe(true);
		if (result.ok === true) {
			expect(
				result.value.holdings.map((h) => ({
					symbol: h.symbol,
					shares: h.shares,
					avgCostPerShare: h.avgCostPerShare,
				})),
			).toEqual([
				{ symbol: "NVDA", shares: 6, avgCostPerShare: 200 },
				{ symbol: "MSFT", shares: 10, avgCostPerShare: 300 },
			]);
		}
	});
	test("selling more shares than you own ", () =>
		expect(portfolio1.sellShares("NVDA", 100)).toEqual({
			ok: false,
			error: "cannot sell more shares than you own",
		}));
	test("selling zero shares", () =>
		expect(portfolio1.sellShares("NVDA", 0)).toEqual({
			ok: false,
			error: "cannot sell zero or negative shares",
		}));
	test("selling a negative amount of shares", () =>
		expect(portfolio1.sellShares("NVDA", -1)).toEqual({
			ok: false,
			error: "cannot sell zero or negative shares",
		}));
	test("selling shares from a security you don't own", () =>
		expect(portfolio1.sellShares("TSLA", 10)).toEqual({
			ok: false,
			error: "cannot sell shares from a security you do not own",
		}));
});

// Weights and returns

const currentPrices1: Prices = { NVDA: 250, MSFT: 400 };

describe("getTotalValue tests", () => {
	test("calculates the total value of a portfolio", () =>
		expect(portfolio1.getTotalValue({ NVDA: 250, MSFT: 350 })).toEqual({ ok: true, value: 6000 }));
	test("returns error when portfolio holdings are empty", () =>
		expect(emptyPortfolio.getTotalValue({ NVDA: 250 })).toEqual({
			ok: false,
			error: "portfolio holdings cannot be empty",
		}));
	test("returns error when a current price is missing", () =>
		expect(portfolio1.getTotalValue({ NVDA: 250 })).toEqual({
			ok: false,
			error: "missing current price for MSFT",
		}));
});

describe("getWeights tests", () => {
	test("obtain weights of portfolio1", () => {
		const result = portfolio1.getWeights(currentPrices1);
		expect(result.ok).toBe(true);
		if (result.ok) {
			expect(result.value.NVDA).toBeCloseTo(2500 / 6500);
			expect(result.value.MSFT).toBeCloseTo(4000 / 6500);
		}
	});
	test("error occurs when portfolio is empty", () =>
		expect(emptyPortfolio.getWeights(currentPrices1)).toEqual({
			ok: false,
			error: "portfolio holdings cannot be empty",
		}));
	test("error occurs when stock symbol in our portfolio is missing in prices", () =>
		expect(portfolio1.getWeights({ NVDA: 250 })).toEqual({ ok: false, error: "missing current price for MSFT" }));
});

describe("getPortfolioReturns tests", () => {
	test("successfully obtain porfolio returns from portfolio1", () => {
		const result = portfolio1.getPortfolioReturns(currentPrices1);
		expect(result.ok).toBe(true);
		if (result.ok) {
			expect(result.value.dollarReturn).toBeCloseTo(6500 - 5000);
			expect(result.value.percentReturn).toBeCloseTo((6500 - 5000) / 5000);
		}
	});
	test("error occurs when portfolio is empty", () =>
		expect(emptyPortfolio.getPortfolioReturns(currentPrices1)).toEqual({
			ok: false,
			error: "portfolio holdings cannot be empty",
		}));
	test("error occurs when stock symbol in our portfolio is missing in prices", () =>
		expect(portfolio1.getPortfolioReturns({ NVDA: 250 })).toEqual({
			ok: false,
			error: "missing current price for MSFT",
		}));
});

// Per-holding returns

describe("getPerHoldingReturns tests", () => {
	test("successfully obtain per-holding returns from portfolio1", () => {
		const result = portfolio1.getPerHoldingReturns(currentPrices1);
		expect(result.ok).toBe(true);
		if (result.ok) {
			expect(result.value.NVDA.dollarReturn).toBeCloseTo(500);
			expect(result.value.NVDA.percentReturn).toBeCloseTo(0.25);
			expect(result.value.MSFT.dollarReturn).toBeCloseTo(1000);
			expect(result.value.MSFT.percentReturn).toBeCloseTo(1 / 3);
		}
	});
	test("successfully obtain per-holding returns for two holdings", () => {
		const result = portfolio1.getPerHoldingReturns({ NVDA: 250, MSFT: 360 });
		expect(result.ok).toBe(true);
		if (result.ok) {
			expect(result.value.NVDA).toEqual({ dollarReturn: 500, percentReturn: 0.25, currency: "CAD" });
			expect(result.value.MSFT).toEqual({ dollarReturn: 600, percentReturn: 0.2, currency: "CAD" });
		}
	});
	test("error occurs when portfolio is empty", () =>
		expect(emptyPortfolio.getPerHoldingReturns(currentPrices1)).toEqual({
			ok: false,
			error: "portfolio holdings cannot be empty",
		}));
	test("error occurs when stock symbol in our portfolio is missing in prices", () =>
		expect(portfolio1.getPerHoldingReturns({ NVDA: 250 })).toEqual({
			ok: false,
			error: "Missing price for holding MSFT",
		}));
});

// Transaction history

describe("transaction history tests", () => {
	test("buy then sell records entries in order", () => {
		const bought = emptyPortfolio.buyShares("NVDA", 10, 200, "CAD");
		expect(bought.ok).toBe(true);
		if (bought.ok) {
			const sold = bought.value.sellShares("NVDA", 4);
			expect(sold.ok).toBe(true);
			if (sold.ok) {
				expect(sold.value.transactions).toEqual([
					{ type: "buy", symbol: "NVDA", shares: 10, price: 200, currency: "CAD" },
					{ type: "sell", symbol: "NVDA", shares: 4 },
				]);
			}
		}
	});
	test("empty portfolio has no transactions", () => {
		expect(emptyPortfolio.transactions).toEqual([]);
	});
	test("failed buy records no transaction", () => {
		const result = emptyPortfolio.buyShares("NVDA", -5, 200, "CAD");
		expect(result).toEqual({ ok: false, error: "number of shares cannot be zero or negative" });
		expect(emptyPortfolio.transactions).toEqual([]);
	});
});

describe("Currency support", () => {
	test("buy creates a USD holding and records currency on the transaction", () => {
		const portfolio = new Portfolio([]);
		const bought = portfolio.buyShares("NVDA", 10, 100, "USD");
		expect(bought.ok).toBe(true);
		if (bought.ok === true) {
			expect(bought.value.holdings[0]?.currency).toBe("USD");
			expect(bought.value.transactions).toEqual([
				{ type: "buy", symbol: "NVDA", shares: 10, price: 100, currency: "USD" },
			]);
		}
	});

	test("buying more in the same currency averages cost", () => {
		const first = new Portfolio([]).buyShares("NVDA", 10, 100, "USD");
		expect(first.ok).toBe(true);
		if (first.ok === false) {
			return;
		}
		const second = first.value.buyShares("NVDA", 10, 120, "USD");
		expect(second.ok).toBe(true);
		if (second.ok === true) {
			expect(second.value.holdings[0]?.avgCostPerShare).toBe(110);
			expect(second.value.holdings[0]?.currency).toBe("USD");
		}
	});

	test("buying the same symbol in a different currency is rejected", () => {
		const cad = new Portfolio([]).buyShares("NVDA", 5, 200, "CAD");
		expect(cad.ok).toBe(true);
		if (cad.ok === false) {
			return;
		}
		const usd = cad.value.buyShares("NVDA", 5, 100, "USD");
		expect(usd).toEqual({
			ok: false,
			error: "cannot buy shares in a different currency than the existing holding",
		});
	});

	test("USD value and portfolio return convert with fxRate", () => {
		const portfolio = new Portfolio([]);
		const bought = portfolio.buyShares("NVDA", 10, 100, "USD");
		expect(bought.ok).toBe(true);
		if (bought.ok === false) {
			return;
		}
		const prices: Prices = { NVDA: 150 };
		const value = bought.value.getTotalValue(prices, 1.36);
		expect(value).toEqual({ ok: true, value: 2040 });
		const returns = bought.value.getPortfolioReturns(prices, 1.36);
		expect(returns).toEqual({ ok: true, value: { dollarReturn: 680, percentReturn: 0.5 } });
	});

	test("value without fxRate errors when USD is held", () => {
		const portfolio = new Portfolio([]);
		const bought = portfolio.buyShares("NVDA", 1, 100, "USD");
		expect(bought.ok).toBe(true);
		if (bought.ok === false) {
			return;
		}
		const value = bought.value.getTotalValue({ NVDA: 110 });
		expect(value.ok).toBe(false);
		if (value.ok === false) {
			expect(value.error).toBe("fxRate query parameter is required when the portfolio holds USD securities");
		}
	});
});
