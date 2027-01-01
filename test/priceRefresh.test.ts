import { describe, expect, test } from "vitest";
import {
	AUTO_PRICE_REFRESH_INTERVAL_MS,
	isPriceFetchStale,
	livePricesRespectingManual,
	PRICE_FETCH_STALE_MS,
} from "../src/client/priceRefresh";

describe("isPriceFetchStale", () => {
	test("treats missing last fetch as stale", () => {
		expect(isPriceFetchStale(null, 0)).toBe(true);
	});

	test("is fresh inside five minutes", () => {
		const now = 1_000_000;
		expect(isPriceFetchStale(now - PRICE_FETCH_STALE_MS + 1, now)).toBe(false);
	});

	test("is stale after five minutes", () => {
		const now = 1_000_000;
		expect(isPriceFetchStale(now - PRICE_FETCH_STALE_MS, now)).toBe(true);
	});
});

describe("livePricesRespectingManual", () => {
	test("skips symbols marked manual", () => {
		const fetched = { NVDA: 100, "COPP.TO": 12 };
		const manual = new Set<string>(["COPP.TO"]);
		expect(livePricesRespectingManual(fetched, manual)).toEqual({ NVDA: 100 });
	});

	test("matches manual keys case-insensitively", () => {
		const fetched = { nvda: 50 };
		expect(livePricesRespectingManual(fetched, new Set(["NVDA"]))).toEqual({});
	});
});

describe("auto refresh interval", () => {
	test("uses five minutes and ten seconds", () => {
		expect(AUTO_PRICE_REFRESH_INTERVAL_MS).toBe(310_000);
	});
});
