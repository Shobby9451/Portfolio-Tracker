import { afterEach, describe, expect, test } from "vitest";
import { parseHistoryRange } from "../src/historyRange";
import type { QuoteFetch } from "../src/server/priceProviders";
import { clearYahooCooldownForTests, isYahooOnCooldown, YAHOO_COOLDOWN_MS } from "../src/server/priceProviders";
import {
	clearHistoryCacheForTests,
	fetchYahooHistory,
	HISTORY_CACHE_TTL_MS,
	historyCacheKey,
	parseYahooHistoryChart,
} from "../src/server/yahooHistory";

afterEach(() => {
	clearHistoryCacheForTests();
	clearYahooCooldownForTests();
});

function chartBody(timestamps: number[], adjcloses: number[]): unknown {
	return {
		chart: {
			result: [
				{
					timestamp: timestamps,
					indicators: { adjclose: [{ adjclose: adjcloses }] },
				},
			],
		},
	};
}

function fxQuoteOnlyBody(timestamps: number[], closes: number[]): unknown {
	return {
		chart: {
			result: [
				{
					timestamp: timestamps,
					indicators: { quote: [{ close: closes }] },
				},
			],
		},
	};
}

describe("parseYahooHistoryChart", () => {
	test("parses adjusted close series", () => {
		const parsed = parseYahooHistoryChart(chartBody([1_704_192_000, 1_704_278_400], [100, 101]), "TEST");
		expect(parsed.ok).toBe(true);
		if (parsed.ok) {
			expect(parsed.value).toHaveLength(2);
			expect(parsed.value[0].adjClose).toBe(100);
		}
	});

	test("rejects invalid payload", () => {
		expect(parseYahooHistoryChart(null, "BAD").ok).toBe(false);
		expect(parseYahooHistoryChart({ chart: {} }, "BAD").ok).toBe(false);
	});

	test("USDCAD=X may use quote close when adjclose is missing", () => {
		const parsed = parseYahooHistoryChart(fxQuoteOnlyBody([1_704_192_000], [1.35]), "USDCAD=X");
		expect(parsed.ok).toBe(true);
		if (parsed.ok === false) {
			return;
		}
		expect(parsed.value[0].adjClose).toBe(1.35);
	});

	test("stocks still require adjclose", () => {
		const parsed = parseYahooHistoryChart(fxQuoteOnlyBody([1_704_192_000], [100]), "NVDA");
		expect(parsed.ok).toBe(false);
	});
});

describe("fetchYahooHistory", () => {
	test("uses cache within TTL and keys by symbol and range", async () => {
		let calls = 0;
		const fetch: QuoteFetch = (): Promise<Response> => {
			calls = calls + 1;
			return Promise.resolve(new Response(JSON.stringify(chartBody([1_704_192_000], [42])), { status: 200 }));
		};
		const now = 1_000_000;
		expect(historyCacheKey("nvda", "1Y")).toBe("NVDA|1Y");
		const first = await fetchYahooHistory("NVDA", "1Y", fetch, now);
		const second = await fetchYahooHistory("NVDA", "1Y", fetch, now + HISTORY_CACHE_TTL_MS - 1);
		expect(first.ok && second.ok).toBe(true);
		expect(calls).toBe(1);
		const third = await fetchYahooHistory("NVDA", "1Y", fetch, now + HISTORY_CACHE_TTL_MS + 1);
		expect(third.ok).toBe(true);
		expect(calls).toBe(2);
	});

	test("429 sets cooldown and surfaces error", async () => {
		const now = 5_000_000;
		const fetch: QuoteFetch = (): Promise<Response> => Promise.resolve(new Response("", { status: 429 }));
		const result = await fetchYahooHistory("NVDA", "3M", fetch, now);
		expect(result.ok).toBe(false);
		if (result.ok) {
			return;
		}
		expect(result.error).toContain("429");
		expect(isYahooOnCooldown("NVDA", now + 1)).toBe(true);
		expect(isYahooOnCooldown("NVDA", now + YAHOO_COOLDOWN_MS + 1)).toBe(false);
	});

	test("failed symbol history is not treated as zero prices", async () => {
		const fetch: QuoteFetch = (): Promise<Response> => Promise.resolve(new Response("gone", { status: 404 }));
		const result = await fetchYahooHistory("NOPE", "1M", fetch);
		expect(result.ok).toBe(false);
	});
});

describe("parseHistoryRange", () => {
	test("accepts valid ranges and rejects bad values", () => {
		expect(parseHistoryRange("1Y").ok).toBe(true);
		const ytd = parseHistoryRange("ytd");
		if (ytd.ok === false) {
			expect.fail("expected ytd to parse");
			return;
		}
		expect(ytd.value).toBe("YTD");
		expect(parseHistoryRange("").ok).toBe(false);
		expect(parseHistoryRange("2Y").ok).toBe(false);
	});
});
