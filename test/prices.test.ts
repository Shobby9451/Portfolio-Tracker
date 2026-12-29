import { afterEach, beforeEach, describe, expect, test } from "vitest";
import {
	clearQuoteCacheForTests,
	dedupeRequestedSymbols,
	fetchLivePrices,
	mapSymbolToTwelveData,
	type QuoteFetch,
} from "../src/server/prices";

const CACHE_TTL_MS = 5 * 60 * 1000;
const originalApiKey: string | undefined = process.env.TWELVE_DATA_API_KEY;

afterEach(() => {
	clearQuoteCacheForTests();
	if (originalApiKey === undefined) {
		delete process.env.TWELVE_DATA_API_KEY;
	} else {
		process.env.TWELVE_DATA_API_KEY = originalApiKey;
	}
});

function yahooBody(price: number): unknown {
	return {
		chart: {
			result: [{ meta: { regularMarketPrice: price } }],
		},
	};
}

function twelveDataBody(price: number | Record<string, { price: string }>): unknown {
	if (typeof price === "number") {
		return { price: String(price) };
	}
	return price;
}

describe("symbol mapping", () => {
	test("maps TSX, TSXV, US, and forex symbols", () => {
		expect(mapSymbolToTwelveData("COPP.TO")).toEqual({
			clientKey: "COPP.TO",
			symbol: "COPP",
			exchange: "TSX",
		});
		expect(mapSymbolToTwelveData("ABC.V")).toEqual({
			clientKey: "ABC.V",
			symbol: "ABC",
			exchange: "TSXV",
		});
		expect(mapSymbolToTwelveData("NVDA")).toEqual({ clientKey: "NVDA", symbol: "NVDA" });
		expect(mapSymbolToTwelveData("USDCAD=X")).toEqual({
			clientKey: "USDCAD=X",
			symbol: "USD/CAD",
			forexPair: "USD/CAD",
		});
	});

	test("dedupes symbols case-insensitively", () => {
		expect(dedupeRequestedSymbols(["nvda", "NVDA", " MSFT "])).toEqual([
			{ clientKey: "NVDA", requested: "nvda" },
			{ clientKey: "MSFT", requested: "MSFT" },
		]);
	});
});

describe("fetchLivePrices", () => {
	test("returns validated prices for multiple symbols via Yahoo", async () => {
		delete process.env.TWELVE_DATA_API_KEY;
		const fetch: QuoteFetch = (url: string): Promise<Response> => {
			const symbol = decodeURIComponent(url.split("/chart/")[1]?.split("?")[0] ?? "");
			const quotes: Record<string, number> = { NVDA: 250.5, MSFT: 400 };
			const price = quotes[symbol];
			if (price === undefined) {
				return Promise.resolve(new Response("not found", { status: 404 }));
			}
			return Promise.resolve(new Response(JSON.stringify(yahooBody(price)), { status: 200 }));
		};
		const result = await fetchLivePrices(["NVDA", "MSFT"], fetch);
		expect(result.ok).toBe(true);
		if (result.ok) {
			expect(result.value.prices).toEqual({ NVDA: 250.5, MSFT: 400 });
		}
	});

	test("rejects empty symbol list", async () => {
		const result = await fetchLivePrices([], (): Promise<Response> => Promise.resolve(new Response()));
		expect(result.ok).toBe(false);
	});

	test("returns partial prices and errors when a symbol fails", async () => {
		delete process.env.TWELVE_DATA_API_KEY;
		const fetch: QuoteFetch = (url: string): Promise<Response> => {
			const symbol = decodeURIComponent(url.split("/chart/")[1]?.split("?")[0] ?? "");
			if (symbol === "NVDA") {
				return Promise.resolve(new Response(JSON.stringify(yahooBody(100)), { status: 200 }));
			}
			return Promise.resolve(new Response("missing", { status: 404 }));
		};
		const result = await fetchLivePrices(["NVDA", "NOPE"], fetch);
		expect(result).toEqual({
			ok: true,
			value: {
				prices: { NVDA: 100 },
				errors: { NOPE: expect.stringContaining("NOPE") },
			},
		});
	});

	test("cache hit avoids a second upstream fetch", async () => {
		delete process.env.TWELVE_DATA_API_KEY;
		let calls = 0;
		const fetch: QuoteFetch = (): Promise<Response> => {
			calls = calls + 1;
			return Promise.resolve(new Response(JSON.stringify(yahooBody(100)), { status: 200 }));
		};
		await fetchLivePrices(["NVDA"], fetch, 0);
		await fetchLivePrices(["NVDA"], fetch, 1_000);
		expect(calls).toBe(1);
	});

	test("stale cache triggers refetch after ttl", async () => {
		delete process.env.TWELVE_DATA_API_KEY;
		let calls = 0;
		const fetch: QuoteFetch = (): Promise<Response> => {
			calls = calls + 1;
			return Promise.resolve(new Response(JSON.stringify(yahooBody(100)), { status: 200 }));
		};
		await fetchLivePrices(["NVDA"], fetch, 0);
		await fetchLivePrices(["NVDA"], fetch, CACHE_TTL_MS + 1);
		expect(calls).toBe(2);
	});

	test("uses stale cache when live providers fail", async () => {
		delete process.env.TWELVE_DATA_API_KEY;
		let calls = 0;
		const fetch: QuoteFetch = (): Promise<Response> => {
			calls = calls + 1;
			if (calls === 1) {
				return Promise.resolve(new Response(JSON.stringify(yahooBody(42)), { status: 200 }));
			}
			return Promise.resolve(new Response("fail", { status: 500 }));
		};
		await fetchLivePrices(["NVDA"], fetch, 0);
		const later = await fetchLivePrices(["NVDA"], fetch, CACHE_TTL_MS + 1);
		expect(later).toEqual({ ok: true, value: { prices: { NVDA: 42 } } });
	});

	describe("with Twelve Data configured", () => {
		beforeEach(() => {
			process.env.TWELVE_DATA_API_KEY = "test-key";
		});

		test("prefers Twelve Data and preserves requested symbol keys", async () => {
			let yahooCalls = 0;
			const fetch: QuoteFetch = (url: string): Promise<Response> => {
				if (url.includes("twelvedata.com")) {
					expect(url).toContain("symbol=NVDA");
					return Promise.resolve(new Response(JSON.stringify(twelveDataBody(111)), { status: 200 }));
				}
				yahooCalls = yahooCalls + 1;
				return Promise.resolve(new Response(JSON.stringify(yahooBody(99)), { status: 200 }));
			};
			const result = await fetchLivePrices(["Nvda"], fetch);
			expect(result).toEqual({ ok: true, value: { prices: { Nvda: 111 } } });
			expect(yahooCalls).toBe(0);
		});

		test("falls back to Yahoo when Twelve Data fails", async () => {
			const fetch: QuoteFetch = (url: string): Promise<Response> => {
				if (url.includes("twelvedata.com")) {
					return Promise.resolve(new Response("fail", { status: 500 }));
				}
				return Promise.resolve(new Response(JSON.stringify(yahooBody(88)), { status: 200 }));
			};
			const result = await fetchLivePrices(["NVDA"], fetch);
			expect(result).toEqual({ ok: true, value: { prices: { NVDA: 88 } } });
		});

		test("skips Twelve Data when the API key is missing", async () => {
			delete process.env.TWELVE_DATA_API_KEY;
			let twelveCalls = 0;
			const fetch: QuoteFetch = (url: string): Promise<Response> => {
				if (url.includes("twelvedata.com")) {
					twelveCalls = twelveCalls + 1;
				}
				return Promise.resolve(new Response(JSON.stringify(yahooBody(50)), { status: 200 }));
			};
			await fetchLivePrices(["NVDA"], fetch);
			expect(twelveCalls).toBe(0);
		});
	});
});
