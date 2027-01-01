import type { HistoryRange } from "../historyRange";
import type { HistoryPoint } from "../historyTypes";

export const HISTORY_CACHE_TTL_MS = 6 * 60 * 60 * 1000;

type CacheEntry = { fetchedAt: number; points: HistoryPoint[] };

const historyCache = new Map<string, CacheEntry>();

export function historyCacheKey(symbol: string, range: HistoryRange): string {
	return symbol.toUpperCase() + "|" + range;
}

export function clearHistoryCacheForTests(): void {
	historyCache.clear();
}

export function readHistoryCache(symbol: string, range: HistoryRange, now: number): HistoryPoint[] | undefined {
	const key = historyCacheKey(symbol, range);
	const cached = historyCache.get(key);
	if (cached === undefined || now - cached.fetchedAt >= HISTORY_CACHE_TTL_MS) {
		return undefined;
	}
	return cached.points.map((point) => ({ ...point }));
}

export function writeHistoryCache(symbol: string, range: HistoryRange, now: number, points: HistoryPoint[]): void {
	const key = historyCacheKey(symbol, range);
	historyCache.set(key, {
		fetchedAt: now,
		points: points.map((point) => ({ ...point })),
	});
}
