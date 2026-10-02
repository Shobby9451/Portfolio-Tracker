import { describe, expect, test } from "vitest";
import {
	buyShares,
	findHolding,
	getHoldings,
	getPortfolioReturns,
	getTotalValue,
	getWeights,
	makeHolding,
	makePortfolio,
	Portfolio,
	Prices,
	sellShares,
} from "../src/portfolio";

describe("makeHoldings tests", () => {
	test("makeHoldings successfully makes a new holding", () =>
		expect(makeHolding("NVDA", 10, 200)).toEqual({
			ok: true,
			value: { symbol: "NVDA", shares: 10, avgCostPerShare: 200 },
		}));
	test("returns error when symbol is empty", () =>
		expect(makeHolding("", 100, 100)).toEqual({ ok: false, error: "symbol cannot be empty" }));
	test("returns error when shares is zero", () =>
		expect(makeHolding("NVDA", 0, 100)).toEqual({ ok: false, error: "shares cannot be zero or negative" }));
	test("returns error when shares is negative", () =>
		expect(makeHolding("NVDA", -1, 100)).toEqual({ ok: false, error: "shares cannot be zero or negative" }));
	test("returns error when average cost is zero", () =>
		expect(makeHolding("NVDA", 10, 0)).toEqual({
			ok: false,
			error: "average cost per share cannot be zero or negative",
		}));
	test("returns error when average cost is negative", () =>
		expect(makeHolding("NVDA", 10, -1)).toEqual({
			ok: false,
			error: "average cost per share cannot be zero or negative",
		}));
});

describe("makePortfolio tests", () => {
	test("makePortfolio successfully makes a new portfolio", () =>
		expect(
			makePortfolio([
				{ symbol: "NVDA", shares: 10, avgCostPerShare: 200 },
				{ symbol: "MSFT", shares: 5, avgCostPerShare: 300 },
			]),
		).toEqual({
			ok: true,
			value: {
				holdings: [
					{ symbol: "NVDA", shares: 10, avgCostPerShare: 200 },
					{ symbol: "MSFT", shares: 5, avgCostPerShare: 300 },
				],
			},
		}));
	test("returns error when there is a duplicate stock in our holdings list", () =>
		expect(
			makePortfolio([
				{ symbol: "NVDA", shares: 10, avgCostPerShare: 200 },
				{ symbol: "NVDA", shares: 10, avgCostPerShare: 300 },
			]),
		).toEqual({ ok: false, error: "portfolio cannot have duplicate securities" }));
});

// STORY 1 TESTS

describe("getHoldings tests", () => {
	test("getHoldings succesfully creates fresh array of holdings under portfolio", () =>
		expect(
			getHoldings({
				holdings: [
					{ symbol: "NVDA", shares: 10, avgCostPerShare: 200 },
					{ symbol: "MSFT", shares: 5, avgCostPerShare: 300 },
				],
			}),
		).toEqual([
			{ symbol: "NVDA", shares: 10, avgCostPerShare: 200 },
			{ symbol: "MSFT", shares: 5, avgCostPerShare: 300 },
		]));
	test("returns an empty holdings list if portfolio is empty", () => expect(getHoldings({ holdings: [] })).toEqual([]));
});

describe("findHolding tests", () => {
	test("findHolding succesfully finds an existing holding in our portfolio", () =>
		expect(
			findHolding(
				{
					holdings: [
						{ symbol: "NVDA", shares: 10, avgCostPerShare: 200 },
						{ symbol: "MSFT", shares: 10, avgCostPerShare: 300 },
					],
				},
				"NVDA",
			),
		).toEqual({ ok: true, value: { symbol: "NVDA", shares: 10, avgCostPerShare: 200 } }));
	test("returns error when stock we are trying to find is not in our portfolio", () =>
		expect(
			findHolding(
				{
					holdings: [
						{ symbol: "NVDA", shares: 10, avgCostPerShare: 200 },
						{ symbol: "MSFT", shares: 10, avgCostPerShare: 300 },
					],
				},
				"TSLA",
			),
		).toEqual({ ok: false, error: "stock does not exist in current portfolio" }));
});

// STORY 2 TESTS

const portfolio1: Portfolio = {
	holdings: [
		{ symbol: "NVDA", shares: 10, avgCostPerShare: 200 },
		{ symbol: "MSFT", shares: 10, avgCostPerShare: 300 },
	],
};

const emptyportfolio: Portfolio = { holdings: [] };

describe("buyShares tests", () => {
	test("buying more shares of an existing holding", () =>
		expect(buyShares(portfolio1, "NVDA", 10, 300)).toEqual({
			ok: true,
			value: {
				holdings: [
					{ symbol: "NVDA", shares: 20, avgCostPerShare: 250 },
					{ symbol: "MSFT", shares: 10, avgCostPerShare: 300 },
				],
			},
		}));
	test("buying shares into an empty portfolio", () =>
		expect(buyShares(emptyportfolio, "NVDA", 10, 300)).toEqual({
			ok: true,
			value: {
				holdings: [{ symbol: "NVDA", shares: 10, avgCostPerShare: 300 }],
			},
		}));
	test("buying shares of a new stock position", () =>
		expect(buyShares(portfolio1, "TSLA", 10, 350)).toEqual({
			ok: true,
			value: {
				holdings: [
					{ symbol: "NVDA", shares: 10, avgCostPerShare: 200 },
					{ symbol: "MSFT", shares: 10, avgCostPerShare: 300 },
					{ symbol: "TSLA", shares: 10, avgCostPerShare: 350 },
				],
			},
		}));
	test("returns error message when symbol is empty", () =>
		expect(buyShares(portfolio1, "", 10, 200)).toEqual({ ok: false, error: "symbol cannot be empty" }));
	test("returns error message when number of shares is zero", () =>
		expect(buyShares(portfolio1, "NVDA", 0, 200)).toEqual({
			ok: false,
			error: "number of shares cannot be zero or negative",
		}));
	test("returns error message when number of shares is negative", () =>
		expect(buyShares(portfolio1, "NVDA", -1, 200)).toEqual({
			ok: false,
			error: "number of shares cannot be zero or negative",
		}));
	test("returns error message when price is zero", () =>
		expect(buyShares(portfolio1, "NVDA", 10, 0)).toEqual({ ok: false, error: "price cannot be zero or negative" }));
	test("returns error message when price is negative", () =>
		expect(buyShares(portfolio1, "NVDA", 10, -1)).toEqual({ ok: false, error: "price cannot be zero or negative" }));
});

// STORY 3 TESTS

describe("sellShares tests", () => {
	test("selling all shares of an existing holding", () =>
		expect(sellShares(portfolio1, "NVDA", 10)).toEqual({
			ok: true,
			value: {
				holdings: [{ symbol: "MSFT", shares: 10, avgCostPerShare: 300 }],
			},
		}));
	test("selling a partial amount of shares of an existing holding", () =>
		expect(sellShares(portfolio1, "NVDA", 4)).toEqual({
			ok: true,
			value: {
				holdings: [
					{ symbol: "NVDA", shares: 6, avgCostPerShare: 200 },
					{ symbol: "MSFT", shares: 10, avgCostPerShare: 300 },
				],
			},
		}));
	test("selling more shares than you own ", () =>
		expect(sellShares(portfolio1, "NVDA", 100)).toEqual({
			ok: false,
			error: "cannot sell more shares than you own",
		}));
	test("selling zero shares", () =>
		expect(sellShares(portfolio1, "NVDA", 0)).toEqual({
			ok: false,
			error: "cannot sell zero or negative shares",
		}));
	test("selling a negative amount of shares", () =>
		expect(sellShares(portfolio1, "NVDA", -1)).toEqual({
			ok: false,
			error: "cannot sell zero or negative shares",
		}));
	test("selling shares from a security you don't own", () =>
		expect(sellShares(portfolio1, "TSLA", 10)).toEqual({
			ok: false,
			error: "cannot sell shares from a security you do not own",
		}));
});

// STORY 4 TESTS

const currentprices1: Prices = { NVDA: 250, MSFT: 400 };

describe("getTotalValue tests", () => {
	test("obtain total value of porfolio1", () =>
		expect(getTotalValue(portfolio1, currentprices1)).toEqual({ ok: true, value: 6500 }));
	test("error occurs when stock symbol in our portfolio is missing in prices", () =>
		expect(getTotalValue(portfolio1, { NVDA: 250 })).toEqual({ ok: false, error: "missing current price for MSFT" }));
	test("error occurs when portfolio is empty", () =>
		expect(getTotalValue({ holdings: [] }, currentprices1)).toEqual({
			ok: false,
			error: "portfolio holdings cannot be empty",
		}));
});

describe("getWeights tests", () => {
	test("obtain weights of portfolio1", () => {
		const result = getWeights(portfolio1, currentprices1);
		expect(result.ok).toBe(true);
		if (result.ok) {
			expect(result.value["NVDA"]).toBeCloseTo(2500 / 6500);
			expect(result.value["MSFT"]).toBeCloseTo(4000 / 6500);
		}
	});
	test("error occurs when portfolio is empty", () =>
		expect(getWeights({ holdings: [] }, currentprices1)).toEqual({
			ok: false,
			error: "portfolio holdings cannot be empty",
		}));
	test("error occurs when stock symbol in our portfolio is missing in prices", () =>
		expect(getWeights(portfolio1, { NVDA: 250 })).toEqual({ ok: false, error: "missing current price for MSFT" }));
});

describe("getPortfolioReturns tests", () => {
	test("successfully obtain porfolio returns from portfolio1", () => {
		const result = getPortfolioReturns(portfolio1, currentprices1);
		expect(result.ok).toBe(true);
		if (result.ok) {
			expect(result.value["dollarReturn"]).toBeCloseTo(6500 - 5000);
			expect(result.value["percentReturn"]).toBeCloseTo((6500 - 5000) / 5000);
		}
	});
	test("error occurs when portfolio is empty", () =>
		expect(getPortfolioReturns({ holdings: [] }, currentprices1)).toEqual({
			ok: false,
			error: "portfolio holdings cannot be empty",
		}));
	test("error occurs when stock symbol in our portfolio is missing in prices", () =>
		expect(getPortfolioReturns(portfolio1, { NVDA: 250 })).toEqual({
			ok: false,
			error: "missing current price for MSFT",
		}));
});
