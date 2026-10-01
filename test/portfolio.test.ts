import { describe, expect, test } from "vitest";
import { Holding, makeHolding, Result } from "../src/portfolio";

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
