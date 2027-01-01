import { describe, expect, test } from "vitest";
import { computePortfolioHistory } from "../src/portfolioHistory";

function points(entries: [string, number][]): { date: string; adjClose: number }[] {
	return entries.map(([date, adjClose]) => ({ date, adjClose }));
}

describe("computePortfolioHistory", () => {
	test("values CAD and USD holdings with per-day FX, benchmark scale, and contributions", () => {
		const dates = ["2024-01-02", "2024-01-03", "2024-01-04"];
		const vcn = points([
			["2024-01-02", 100],
			["2024-01-03", 110],
			["2024-01-04", 105],
		]);
		const aapl = points([
			["2024-01-02", 150],
			["2024-01-03", 160],
			["2024-01-04", 140],
		]);
		const fx = points([
			["2024-01-02", 1.35],
			["2024-01-03", 1.36],
			["2024-01-04", 1.34],
		]);
		const bench = points([
			["2024-01-02", 50],
			["2024-01-03", 52],
			["2024-01-04", 51],
		]);
		const priceBySymbol = new Map([
			["VCN.TO", vcn],
			["AAPL", aapl],
		]);
		const result = computePortfolioHistory(
			[
				{ symbol: "VCN.TO", shares: 10, currency: "CAD" },
				{ symbol: "AAPL", shares: 5, currency: "USD" },
			],
			priceBySymbol,
			fx,
			bench,
		);
		expect(result.ok).toBe(true);
		if (result.ok === false) {
			return;
		}
		const start = 10 * 100 + 5 * 150 * 1.35;
		const end = 10 * 105 + 5 * 140 * 1.34;
		expect(result.value.portfolioValues[0]).toBeCloseTo(start, 2);
		expect(result.value.portfolioValues[2]).toBeCloseTo(end, 2);
		expect(result.value.benchmarkValues[0]).toBeCloseTo(start, 2);
		expect(result.value.benchmarkValues[2]).toBeCloseTo((51 / 50) * start, 2);
		expect(result.value.stats.totalReturnPct).toBeCloseTo((end / start - 1) * 100, 2);
		expect(result.value.stats.benchmarkReturnPct).toBeCloseTo(2, 2);
		const contribSum = result.value.holdings.reduce((sum, row) => sum + row.contributionPct, 0);
		expect(contribSum).toBeCloseTo(result.value.stats.totalReturnPct, 1);
		expect(result.value.dates).toEqual(dates);
	});

	test("computes volatility and max drawdown on a known return series", () => {
		const prices = points([
			["2024-01-02", 100],
			["2024-01-03", 110],
			["2024-01-04", 99],
			["2024-01-05", 108],
		]);
		const bench = points([
			["2024-01-02", 10],
			["2024-01-03", 10],
			["2024-01-04", 10],
			["2024-01-05", 10],
		]);
		const fx = points([
			["2024-01-02", 1],
			["2024-01-03", 1],
			["2024-01-04", 1],
			["2024-01-05", 1],
		]);
		const result = computePortfolioHistory(
			[{ symbol: "ETF", shares: 1, currency: "CAD" }],
			new Map([["ETF", prices]]),
			fx,
			bench,
		);
		expect(result.ok).toBe(true);
		if (result.ok === false) {
			return;
		}
		const values = result.value.portfolioValues;
		const daily = [values[1] / values[0] - 1, values[2] / values[1] - 1, values[3] / values[2] - 1];
		const mean = daily.reduce((a, b) => a + b, 0) / daily.length;
		const variance =
			daily.reduce((sum, r) => {
				const d = r - mean;
				return sum + d * d;
			}, 0) /
			(daily.length - 1);
		const expectedVol = Math.sqrt(variance) * Math.sqrt(252) * 100;
		expect(result.value.stats.annualizedVolatilityPct).toBeCloseTo(Math.round(expectedVol * 100) / 100, 2);
		expect(result.value.stats.maxDrawdownPct).toBeCloseTo(10, 1);
	});

	test("rejects missing symbol history instead of using zero", () => {
		const bench = points([
			["2024-01-02", 50],
			["2024-01-03", 51],
		]);
		const result = computePortfolioHistory(
			[{ symbol: "MISSING", shares: 1, currency: "CAD" }],
			new Map(),
			points([["2024-01-02", 1]]),
			bench,
		);
		expect(result.ok).toBe(false);
		if (result.ok) {
			return;
		}
		expect(result.error).toContain("MISSING");
	});
});
