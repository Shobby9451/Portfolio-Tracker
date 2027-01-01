import { afterEach, describe, expect, test } from "vitest";
import {
	clearHistoryCacheForTests,
	fetchHistorySequential,
	fetchSymbolHistory,
	HISTORY_CACHE_TTL_MS,
} from "../src/server/historyProviders";
import {
	clearTwelveDataRateLimitForTests,
	clearYahooCooldownForTests,
	type QuoteFetch,
	recordTwelveDataCredits,
} from "../src/server/priceProviders";

const originalApiKey: string | undefined = process.env.TWELVE_DATA_API_KEY;
const NOW = Date.parse("2026-06-15T12:00:00Z");

function yahooChart(timestamps: number[], prices: number[]): string {
	return JSON.stringify({
		chart: {
			result: [{ timestamp: timestamps, indicators: { adjclose: [{ adjclose: prices }] } }],
		},
	});
}

function twelveSeries(): string {
	return JSON.stringify({
		status: "ok",
		values: [
			{ datetime: "2026-06-01", close: "100" },
			{ datetime: "2026-06-10", close: "110" },
		],
	});
}

afterEach(() => {
	clearHistoryCacheForTests();
	clearYahooCooldownForTests();
	clearTwelveDataRateLimitForTests();
	if (originalApiKey === undefined) {
		delete process.env.TWELVE_DATA_API_KEY;
	} else {
		process.env.TWELVE_DATA_API_KEY = originalApiKey;
	}
});

describe("fetchSymbolHistory routing", () => {
	test("US symbol with API key uses Twelve Data only", async () => {
		process.env.TWELVE_DATA_API_KEY = "test-key";
		let yahooCalled = false;
		let tdUrl = "";
		const fetch: QuoteFetch = (url: string): Promise<Response> => {
			if (url.includes("twelvedata.com")) {
				tdUrl = url;
				return Promise.resolve(new Response(twelveSeries(), { status: 200 }));
			}
			yahooCalled = true;
			return Promise.resolve(new Response(yahooChart([1], [1]), { status: 200 }));
		};
		const result = await fetchSymbolHistory("NVDA", "1Y", fetch, NOW);
		expect(result.ok).toBe(true);
		expect(yahooCalled).toBe(false);
		expect(tdUrl).toContain("adjust=all");
		expect(tdUrl).toContain("outputsize=5000");
	});

	test("COPP.TO skips Twelve Data when key is set", async () => {
		process.env.TWELVE_DATA_API_KEY = "test-key";
		let tdCalls = 0;
		const fetch: QuoteFetch = (url: string): Promise<Response> => {
			if (url.includes("twelvedata.com")) {
				tdCalls = tdCalls + 1;
				return Promise.resolve(new Response(twelveSeries(), { status: 200 }));
			}
			return Promise.resolve(new Response(yahooChart([1_704_192_000], [50]), { status: 200 }));
		};
		clearHistoryCacheForTests();
		const result = await fetchSymbolHistory("COPP.TO", "3M", fetch, NOW);
		expect(result.ok).toBe(true);
		expect(tdCalls).toBe(0);
	});

	test("XEQT.TO skips Twelve Data when key is set", async () => {
		process.env.TWELVE_DATA_API_KEY = "test-key";
		let tdCalls = 0;
		const fetch: QuoteFetch = (url: string): Promise<Response> => {
			if (url.includes("twelvedata.com")) {
				tdCalls = tdCalls + 1;
				return Promise.resolve(new Response(twelveSeries(), { status: 200 }));
			}
			return Promise.resolve(new Response(yahooChart([1_704_192_000], [50]), { status: 200 }));
		};
		clearHistoryCacheForTests();
		const result = await fetchSymbolHistory("XEQT.TO", "3M", fetch, NOW);
		expect(result.ok).toBe(true);
		expect(tdCalls).toBe(0);
	});

	test("USDCAD=X Twelve Data request uses USD/CAD symbol", async () => {
		process.env.TWELVE_DATA_API_KEY = "test-key";
		let tdUrl = "";
		const fetch: QuoteFetch = (url: string): Promise<Response> => {
			if (url.includes("twelvedata.com")) {
				tdUrl = url;
				return Promise.resolve(new Response(twelveSeries(), { status: 200 }));
			}
			return Promise.resolve(new Response("{}", { status: 404 }));
		};
		await fetchSymbolHistory("USDCAD=X", "1M", fetch, NOW);
		expect(tdUrl).toContain("symbol=USD%2FCAD");
	});
});

describe("Twelve Data history fallback", () => {
	test("error body, HTTP failure, missing key, and exhausted credits fall back to Yahoo", async () => {
		const runFallback = async (symbol: string, setup: () => void, tdResponse: () => Response): Promise<void> => {
			setup();
			clearHistoryCacheForTests();
			let yahooCalled = false;
			const fetch: QuoteFetch = (url: string): Promise<Response> => {
				if (url.includes("twelvedata.com")) {
					return Promise.resolve(tdResponse());
				}
				yahooCalled = true;
				return Promise.resolve(new Response(yahooChart([1_704_192_000], [12]), { status: 200 }));
			};
			const result = await fetchSymbolHistory(symbol, "1M", fetch, NOW);
			expect(result.ok).toBe(true);
			expect(yahooCalled).toBe(true);
		};
		await runFallback(
			"META",
			() => {
				process.env.TWELVE_DATA_API_KEY = "test-key";
			},
			() => new Response(JSON.stringify({ status: "error" }), { status: 200 }),
		);
		await runFallback(
			"AMZN",
			() => {
				delete process.env.TWELVE_DATA_API_KEY;
			},
			() => new Response("{}", { status: 200 }),
		);
		process.env.TWELVE_DATA_API_KEY = "test-key";
		for (let i = 0; i < 8; i = i + 1) {
			recordTwelveDataCredits(1, NOW);
		}
		await runFallback(
			"MSFT",
			() => undefined,
			() => new Response(twelveSeries(), { status: 200 }),
		);
		clearTwelveDataRateLimitForTests();
		process.env.TWELVE_DATA_API_KEY = "test-key";
		await runFallback(
			"GOOG",
			() => undefined,
			() => new Response("", { status: 429 }),
		);
	});
});

describe("history cache", () => {
	test("second call within TTL avoids network and Twelve Data credit", async () => {
		process.env.TWELVE_DATA_API_KEY = "test-key";
		let calls = 0;
		const fetch: QuoteFetch = (url: string): Promise<Response> => {
			calls = calls + 1;
			if (url.includes("twelvedata.com")) {
				return Promise.resolve(new Response(twelveSeries(), { status: 200 }));
			}
			return Promise.resolve(new Response(yahooChart([1], [1]), { status: 200 }));
		};
		await fetchSymbolHistory("NVDA", "1Y", fetch, NOW);
		await fetchSymbolHistory("NVDA", "1Y", fetch, NOW + HISTORY_CACHE_TTL_MS - 1);
		expect(calls).toBe(1);
	});

	test("duplicate benchmark symbol fetches once", async () => {
		delete process.env.TWELVE_DATA_API_KEY;
		let calls = 0;
		const fetch: QuoteFetch = (): Promise<Response> => {
			calls = calls + 1;
			return Promise.resolve(new Response(yahooChart([1_704_192_000], [50]), { status: 200 }));
		};
		await fetchHistorySequential(["XEQT.TO", "XEQT.TO"], "1M", fetch, NOW);
		expect(calls).toBe(1);
	});

	test("serves stale cache when TTL expired and providers fail", async () => {
		delete process.env.TWELVE_DATA_API_KEY;
		const good = (): Promise<Response> =>
			Promise.resolve(new Response(yahooChart([1_704_192_000], [42]), { status: 200 }));
		const fail: QuoteFetch = (): Promise<Response> => Promise.resolve(new Response("err", { status: 500 }));
		const first = await fetchSymbolHistory("STALE", "1Y", good, NOW);
		expect(first.ok).toBe(true);
		if (first.ok === false) {
			return;
		}
		expect(first.value[0].adjClose).toBe(42);
		const second = await fetchSymbolHistory("STALE", "1Y", fail, NOW + HISTORY_CACHE_TTL_MS + 1);
		expect(second.ok).toBe(true);
		if (second.ok === false) {
			return;
		}
		expect(second.value[0].adjClose).toBe(42);
		await fetchSymbolHistory("STALE", "1Y", fail, NOW + HISTORY_CACHE_TTL_MS + 2);
	});

	test("propagates error when providers fail and no cache exists", async () => {
		delete process.env.TWELVE_DATA_API_KEY;
		const fail: QuoteFetch = (): Promise<Response> => Promise.resolve(new Response("err", { status: 500 }));
		const result = await fetchSymbolHistory("NOCACHE", "1M", fail, NOW);
		expect(result.ok).toBe(false);
	});
});
