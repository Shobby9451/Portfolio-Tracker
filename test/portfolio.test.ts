import { describe, expect, test } from "vitest";
import { findHolding, getHoldings, Holding, makeHolding, makePortfolio, Result } from "../src/portfolio";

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

describe("makePorfolio tests", () => {
	test("makePortfolio successfully makes a new portfolio", () =>
		expect(
			makePortfolio([
				{ symbol: "NVDA", shares: 10, avgCostPerShare: 200 },
				{ symbol: "MSFT", shares: 10, avgCostPerShare: 300 },
			]),
		).toEqual({
			ok: true,
			value: {
				holdings: [
					{ symbol: "NVDA", shares: 10, avgCostPerShare: 200 },
					{ symbol: "MSFT", shares: 10, avgCostPerShare: 300 },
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

describe("getHoldings tests", () => {
	test("getHoldings succesfully creates fresh array of holdings under portfolio", () =>
		expect(
			getHoldings({
				holdings: [
					{ symbol: "NVDA", shares: 10, avgCostPerShare: 200 },
					{ symbol: "MSFT", shares: 10, avgCostPerShare: 300 },
				],
			}),
		).toEqual([
			{ symbol: "NVDA", shares: 10, avgCostPerShare: 200 },
			{ symbol: "MSFT", shares: 10, avgCostPerShare: 300 },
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
		).toEqual({ ok: false, error: "stock does not exist in current porfolio" }));
});
