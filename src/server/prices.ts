import type { Prices } from "../portfolio";
import type { Result } from "../result";

/** Injectable HTTP client for quote requests (real `fetch` in production, fakes in tests). */
export type QuoteFetch = (url: string, init?: RequestInit) => Promise<Response>;

const CACHE_TTL_MS = 60_000;
const quoteCache = new Map<string, { expiresAt: number; prices: Prices }>();

function normalizedSymbols(symbols: string[]): string[] {
	const unique: string[] = [];
	for (const raw of symbols) {
		const symbol = raw.trim().toUpperCase();
		if (symbol === "") {
			continue;
		}
		if (!unique.includes(symbol)) {
			unique.push(symbol);
		}
	}
	return unique;
}

function cacheKey(symbols: string[]): string {
	return normalizedSymbols(symbols).join(",");
}

function chartUrl(symbol: string): string {
	const encoded = encodeURIComponent(symbol);
	return `https://query1.finance.yahoo.com/v8/finance/chart/${encoded}?interval=1d&range=1d`;
}

function parseYahooChart(body: unknown, symbol: string): Result<number, string> {
	if (typeof body !== "object" || body === null) {
		return { ok: false, error: "invalid quote response for " + symbol };
	}
	const chart = (body as { chart?: unknown }).chart;
	if (typeof chart !== "object" || chart === null) {
		return { ok: false, error: "invalid quote response for " + symbol };
	}
	const results = (chart as { result?: unknown }).result;
	if (!Array.isArray(results) || results.length === 0) {
		return { ok: false, error: "no quote data for " + symbol };
	}
	const first = results[0];
	if (typeof first !== "object" || first === null) {
		return { ok: false, error: "invalid quote data for " + symbol };
	}
	const meta = (first as { meta?: unknown }).meta;
	if (typeof meta !== "object" || meta === null) {
		return { ok: false, error: "invalid quote metadata for " + symbol };
	}
	const price = (meta as { regularMarketPrice?: unknown }).regularMarketPrice;
	if (typeof price !== "number" || Number.isNaN(price) || price <= 0) {
		return { ok: false, error: "invalid price for " + symbol };
	}
	return { ok: true, value: price };
}

async function fetchSymbolPrice(symbol: string, quoteFetch: QuoteFetch): Promise<Result<number, string>> {
	try {
		const response = await quoteFetch(chartUrl(symbol), {
			headers: { "User-Agent": "portfolio-tracker/1.0 (education)" },
		});
		if (response.ok === false) {
			return { ok: false, error: "quote request for " + symbol + " failed with status " + response.status };
		}
		const body: unknown = await response.json();
		return parseYahooChart(body, symbol);
	} catch (error) {
		return { ok: false, error: "could not fetch quote for " + symbol + ": " + String(error) };
	}
}

/**
 * Fetches latest market prices for the given tickers (US symbols such as NVDA).
 * Uses Yahoo's public chart endpoint because Stooq blocks non-browser clients.
 * Results are cached briefly to avoid hammering the upstream service.
 */
export async function fetchLivePrices(
	symbols: string[],
	quoteFetch: QuoteFetch = fetch,
): Promise<Result<Prices, string>> {
	const list = normalizedSymbols(symbols);
	if (list.length === 0) {
		return { ok: false, error: "at least one symbol is required" };
	}

	const key = cacheKey(list);
	const cached = quoteCache.get(key);
	if (cached !== undefined && cached.expiresAt > Date.now()) {
		return { ok: true, value: { ...cached.prices } };
	}

	const outcomes = await Promise.all(
		list.map(async (symbol) => ({ symbol, result: await fetchSymbolPrice(symbol, quoteFetch) })),
	);
	const prices: Prices = {};
	for (const { symbol, result } of outcomes) {
		if (result.ok === false) {
			return result;
		}
		prices[symbol] = result.value;
	}

	quoteCache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, prices: { ...prices } });
	return { ok: true, value: prices };
}

/** Clears the in-memory quote cache (for tests). */
export function clearQuoteCacheForTests(): void {
	quoteCache.clear();
}
