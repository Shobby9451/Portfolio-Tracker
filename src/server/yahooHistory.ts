import { type HistoryRange, yahooChartRangeParam } from "../historyRange";
import type { HistoryPoint } from "../historyTypes";
import type { Result } from "../result";
import { isYahooOnCooldown, type QuoteFetch, registerYahooHttp429 } from "./priceProviders";
import { parseYahooHistoryChartBody } from "./yahooHistoryParse";

export type { HistoryPoint } from "../historyTypes";

export const HISTORY_CACHE_TTL_MS = 6 * 60 * 60 * 1000;

type CacheEntry = { fetchedAt: number; points: HistoryPoint[] };

const historyCache = new Map<string, CacheEntry>();

export function historyCacheKey(symbol: string, range: HistoryRange): string {
	return symbol.toUpperCase() + "|" + range;
}

export function clearHistoryCacheForTests(): void {
	historyCache.clear();
}

function chartHistoryUrl(symbol: string, range: HistoryRange): string {
	const encoded = encodeURIComponent(symbol);
	return (
		"https://query1.finance.yahoo.com/v8/finance/chart/" + encoded + "?interval=1d&range=" + yahooChartRangeParam(range)
	);
}

export function parseYahooHistoryChart(body: unknown, symbol: string): Result<HistoryPoint[], string> {
	return parseYahooHistoryChartBody(body, symbol);
}

async function fetchYahooHistoryUncached(
	symbol: string,
	range: HistoryRange,
	quoteFetch: QuoteFetch,
	now: number,
): Promise<Result<HistoryPoint[], string>> {
	if (isYahooOnCooldown(symbol, now)) {
		return { ok: false, error: "yahoo cooldown active for " + symbol };
	}
	try {
		const response = await quoteFetch(chartHistoryUrl(symbol, range), {
			headers: { "User-Agent": "portfolio-tracker/1.0 (education)" },
		});
		if (response.status === 429) {
			registerYahooHttp429(symbol, now, response.headers.get("Retry-After"));
			return { ok: false, error: "history request for " + symbol + " failed with status 429" };
		}
		if (response.ok === false) {
			return { ok: false, error: "history request for " + symbol + " failed with status " + response.status };
		}
		const body: unknown = await response.json();
		return parseYahooHistoryChart(body, symbol);
	} catch (error) {
		return { ok: false, error: "could not fetch history for " + symbol + ": " + String(error) };
	}
}

export async function fetchYahooHistory(
	symbol: string,
	range: HistoryRange,
	quoteFetch: QuoteFetch,
	now: number = Date.now(),
): Promise<Result<HistoryPoint[], string>> {
	const key = historyCacheKey(symbol, range);
	const cached = historyCache.get(key);
	if (cached !== undefined && now - cached.fetchedAt < HISTORY_CACHE_TTL_MS) {
		return { ok: true, value: cached.points.map((point) => ({ ...point })) };
	}
	const fetched = await fetchYahooHistoryUncached(symbol, range, quoteFetch, now);
	if (fetched.ok === false) {
		return fetched;
	}
	historyCache.set(key, { fetchedAt: now, points: fetched.value.map((point) => ({ ...point })) });
	return fetched;
}

export async function fetchYahooHistorySequential(
	symbols: string[],
	range: HistoryRange,
	quoteFetch: QuoteFetch,
	now: number,
	index = 0,
	accumulator: Map<string, HistoryPoint[]> = new Map(),
): Promise<Result<Map<string, HistoryPoint[]>, string>> {
	if (index >= symbols.length) {
		return { ok: true, value: accumulator };
	}
	const symbol = symbols[index];
	const fetched = await fetchYahooHistory(symbol, range, quoteFetch, now);
	if (fetched.ok === false) {
		return fetched;
	}
	accumulator.set(symbol, fetched.value);
	return await fetchYahooHistorySequential(symbols, range, quoteFetch, now, index + 1, accumulator);
}
