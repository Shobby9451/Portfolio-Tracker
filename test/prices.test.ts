import { afterEach, describe, expect, test } from "vitest";
import { clearQuoteCacheForTests, fetchLivePrices, type QuoteFetch } from "../src/server/prices";

afterEach(() => {
	clearQuoteCacheForTests();
});

function yahooBody(price: number): unknown {
	return {
		chart: {
			result: [{ meta: { regularMarketPrice: price } }],
		},
	};
}

function mockFetchBySymbol(quotes: Record<string, number>): QuoteFetch {
	return (url: string): Promise<Response> => {
		const symbol = decodeURIComponent(url.split("/chart/")[1]?.split("?")[0] ?? "");
		const price = quotes[symbol];
		if (price === undefined) {
			return Promise.resolve(new Response("not found", { status: 404 }));
		}
		return Promise.resolve(new Response(JSON.stringify(yahooBody(price)), { status: 200 }));
	};
}

describe("fetchLivePrices", () => {
	test("returns validated prices for multiple symbols", async () => {
		const result = await fetchLivePrices(["NVDA", "MSFT"], mockFetchBySymbol({ NVDA: 250.5, MSFT: 400 }));
		expect(result).toEqual({ ok: true, value: { NVDA: 250.5, MSFT: 400 } });
	});

	test("rejects empty symbol list", async () => {
		const result = await fetchLivePrices([], mockFetchBySymbol({}));
		expect(result.ok).toBe(false);
		if (result.ok === false) {
			expect(result.error).toContain("at least one symbol");
		}
	});

	test("rejects invalid price in response", async () => {
		const badFetch: QuoteFetch = (): Promise<Response> =>
			Promise.resolve(new Response(JSON.stringify(yahooBody(0)), { status: 200 }));
		const result = await fetchLivePrices(["NVDA"], badFetch);
		expect(result.ok).toBe(false);
		if (result.ok === false) {
			expect(result.error).toContain("invalid price");
		}
	});

	test("rejects upstream HTTP failure", async () => {
		const result = await fetchLivePrices(["NVDA"], mockFetchBySymbol({}));
		expect(result.ok).toBe(false);
		if (result.ok === false) {
			expect(result.error).toContain("NVDA");
		}
	});

	test("uses cache for repeated requests", async () => {
		let calls = 0;
		const countingFetch: QuoteFetch = (): Promise<Response> => {
			calls = calls + 1;
			return Promise.resolve(new Response(JSON.stringify(yahooBody(100)), { status: 200 }));
		};
		await fetchLivePrices(["NVDA"], countingFetch);
		await fetchLivePrices(["NVDA"], countingFetch);
		expect(calls).toBe(1);
	});
});
