import type { HistoryRange } from "../historyRange";
import type { HistoryPoint } from "../historyTypes";
import type { Result } from "../result";
import {
	clearHistoryCacheForTests,
	HISTORY_CACHE_TTL_MS,
	historyCacheKey,
	readExpiredHistoryCache,
	readHistoryCache,
	writeHistoryCache,
} from "./historyCache";
import {
	type QuoteFetch,
	readTwelveDataApiKey,
	recordTwelveDataCredits,
	twelveDataCreditsAvailable,
} from "./priceProviders";
import { fetchTwelveDataHistoryUncached, shouldAttemptTwelveDataHistory } from "./twelveDataHistory";
import { fetchYahooHistoryNetwork } from "./yahooHistory";

export { clearHistoryCacheForTests, HISTORY_CACHE_TTL_MS, historyCacheKey };

type HistoryProvider = "cache" | "stale" | "twelve-data" | "yahoo";

function logHistorySource(clientKey: string, provider: HistoryProvider): void {
	process.stdout.write("history " + clientKey + ": " + provider + "\n");
}

async function fetchHistoryNetwork(
	clientKey: string,
	range: HistoryRange,
	quoteFetch: QuoteFetch,
	now: number,
): Promise<Result<HistoryPoint[], string>> {
	const apiKey = readTwelveDataApiKey();
	const tryTwelve = shouldAttemptTwelveDataHistory(clientKey, apiKey !== undefined, twelveDataCreditsAvailable(1, now));
	if (tryTwelve && apiKey !== undefined) {
		recordTwelveDataCredits(1, now);
		const twelve = await fetchTwelveDataHistoryUncached(clientKey, range, apiKey, quoteFetch, now);
		if (twelve.ok) {
			logHistorySource(clientKey, "twelve-data");
			return twelve;
		}
	}
	const yahoo = await fetchYahooHistoryNetwork(clientKey, range, quoteFetch, now);
	if (yahoo.ok) {
		logHistorySource(clientKey, "yahoo");
	}
	return yahoo;
}

export async function fetchSymbolHistory(
	symbol: string,
	range: HistoryRange,
	quoteFetch: QuoteFetch,
	now: number,
): Promise<Result<HistoryPoint[], string>> {
	const clientKey = symbol.toUpperCase();
	const cached = readHistoryCache(clientKey, range, now);
	if (cached !== undefined) {
		logHistorySource(clientKey, "cache");
		return { ok: true, value: cached };
	}
	const fetched = await fetchHistoryNetwork(clientKey, range, quoteFetch, now);
	if (fetched.ok === false) {
		const stale = readExpiredHistoryCache(clientKey, range);
		if (stale !== undefined) {
			logHistorySource(clientKey, "stale");
			return { ok: true, value: stale };
		}
		return fetched;
	}
	writeHistoryCache(clientKey, range, now, fetched.value);
	return fetched;
}

export async function fetchHistorySequential(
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
	const fetched = await fetchSymbolHistory(symbol, range, quoteFetch, now);
	if (fetched.ok === false) {
		return fetched;
	}
	accumulator.set(symbol, fetched.value);
	return await fetchHistorySequential(symbols, range, quoteFetch, now, index + 1, accumulator);
}
