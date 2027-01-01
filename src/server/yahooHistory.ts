import { yahooChartRangeParam, type HistoryRange } from "../historyRange";
import type { HistoryPoint } from "../historyTypes";
import type { Result } from "../result";
import { isYahooOnCooldown, registerYahooHttp429, type QuoteFetch } from "./priceProviders";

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
		"https://query1.finance.yahoo.com/v8/finance/chart/" +
		encoded +
		"?interval=1d&range=" +
		yahooChartRangeParam(range)
	);
}

function utcDateFromUnix(seconds: number): string {
	const date = new Date(seconds * 1000);
	const year = date.getUTCFullYear();
	const month = String(date.getUTCMonth() + 1).padStart(2, "0");
	const day = String(date.getUTCDate()).padStart(2, "0");
	return `${year}-${month}-${day}`;
}

export function parseYahooHistoryChart(body: unknown, symbol: string): Result<HistoryPoint[], string> {
	if (typeof body !== "object" || body === null) {
		return { ok: false, error: "invalid history response for " + symbol };
	}
	const chart = (body as { chart?: unknown }).chart;
	if (typeof chart !== "object" || chart === null) {
		return { ok: false, error: "invalid history response for " + symbol };
	}
	const results = (chart as { result?: unknown }).result;
	if (!Array.isArray(results) || results.length === 0) {
		return { ok: false, error: "no history data for " + symbol };
	}
	const first = results[0];
	if (typeof first !== "object" || first === null) {
		return { ok: false, error: "invalid history data for " + symbol };
	}
	const timestamps = (first as { timestamp?: unknown }).timestamp;
	const indicators = (first as { indicators?: unknown }).indicators;
	if (!Array.isArray(timestamps) || typeof indicators !== "object" || indicators === null) {
		return { ok: false, error: "missing timestamps for " + symbol };
	}
	const adjclose = (indicators as { adjclose?: unknown }).adjclose;
	if (!Array.isArray(adjclose) || adjclose.length === 0) {
		return { ok: false, error: "missing adjusted close for " + symbol };
	}
	const values = (adjclose[0] as { adjclose?: unknown }).adjclose;
	if (!Array.isArray(values)) {
		return { ok: false, error: "invalid adjusted close for " + symbol };
	}
	const points: HistoryPoint[] = [];
	for (let i = 0; i < timestamps.length; i = i + 1) {
		const ts = timestamps[i];
		const price = values[i];
		if (typeof ts !== "number" || typeof price !== "number" || Number.isFinite(price) === false || price <= 0) {
			continue;
		}
		points.push({ date: utcDateFromUnix(ts), adjClose: price });
	}
	if (points.length === 0) {
		return { ok: false, error: "no usable adjusted close for " + symbol };
	}
	return { ok: true, value: points };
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