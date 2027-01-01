import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { YAHOO_COOLDOWN_MS } from "../src/server/priceProviders";
import {
	CACHE_TTL_MS,
	clearQuoteCacheForTests,
	dedupeRequestedSymbols,
	fetchLivePrices,
	isCanadianListing,
	mapSymbolToTwelveData,
	type QuoteFetch,
	TSX_CACHE_TTL_MS,
} from "../src/server/prices";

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
		expect(isCanadianListing("COPP.TO")).toBe(true);
		expect(isCanadianListing("ABC.V")).toBe(true);
		expect(isCanadianListing("NVDA")).toBe(false);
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

	test("COPP.TO does not call Twelve Data and can succeed via Yahoo", async () => {
		process.env.TWELVE_DATA_API_KEY = "test-key";
		let twelveCalls = 0;
		const fetch: QuoteFetch = (url: string): Promise<Response> => {
			if (url.includes("twelvedata.com")) {
				twelveCalls = twelveCalls + 1;
				return Promise.resolve(new Response(JSON.stringify(twelveDataBody(1)), { status: 200 }));
			}
			const symbol = decodeURIComponent(url.split("/chart/")[1]?.split("?")[0] ?? "");
			if (symbol === "COPP.TO") {
				return Promise.resolve(new Response(JSON.stringify(yahooBody(12.5)), { status: 200 }));
			}
			return Promise.resolve(new Response("missing", { status: 404 }));
		};
		const result = await fetchLivePrices(["COPP.TO"], fetch);
		expect(twelveCalls).toBe(0);
		expect(result).toEqual({ ok: true, value: { prices: { "COPP.TO": 12.5 } } });
	});

	test("tsx cache stays fresh after five minutes but expires after thirty", async () => {
		delete process.env.TWELVE_DATA_API_KEY;
		let calls = 0;
		const fetch: QuoteFetch = (): Promise<Response> => {
			calls = calls + 1;
			return Promise.resolve(new Response(JSON.stringify(yahooBody(9)), { status: 200 }));
		};
		await fetchLivePrices(["COPP.TO"], fetch, 0);
		await fetchLivePrices(["COPP.TO"], fetch, CACHE_TTL_MS + 1);
		expect(calls).toBe(1);
		await fetchLivePrices(["COPP.TO"], fetch, TSX_CACHE_TTL_MS + 1);
		expect(calls).toBe(2);
	});

	test("yahoo 429 starts cooldown and blocks the next yahoo request", async () => {
		delete process.env.TWELVE_DATA_API_KEY;
		let yahooCalls = 0;
		const fetch: QuoteFetch = (): Promise<Response> => {
			yahooCalls = yahooCalls + 1;
			return Promise.resolve(new Response("rate limited", { status: 429, headers: { "Retry-After": "120" } }));
		};
		const first = await fetchLivePrices(["COPP.TO"], fetch, 0);
		expect(first.ok).toBe(true);
		if (first.ok) {
			expect(first.value.errors?.["COPP.TO"]).toContain("429");
		}
		expect(yahooCalls).toBe(1);
		const second = await fetchLivePrices(["COPP.TO"], fetch, YAHOO_COOLDOWN_MS - 1);
		expect(second.ok).toBe(true);
		expect(yahooCalls).toBe(1);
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

		test("returns partial success when US Twelve Data works and TSX Yahoo fails", async () => {
			const fetch: QuoteFetch = (url: string): Promise<Response> => {
				if (url.includes("twelvedata.com")) {
					return Promise.resolve(new Response(JSON.stringify(twelveDataBody(111)), { status: 200 }));
				}
				if (url.includes("COPP.TO")) {
					return Promise.resolve(new Response("rate limited", { status: 429 }));
				}
				return Promise.resolve(new Response("missing", { status: 404 }));
			};
			const result = await fetchLivePrices(["NVDA", "COPP.TO"], fetch, 0);
			expect(result.ok).toBe(true);
			if (result.ok) {
				expect(result.value.prices).toEqual({ NVDA: 111 });
				expect(result.value.errors?.["COPP.TO"]).toContain("429");
			}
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
