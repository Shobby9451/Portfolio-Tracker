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

function copyPoints(points: HistoryPoint[]): HistoryPoint[] {
	return points.map((point) => ({ ...point }));
}

export function readHistoryCache(symbol: string, range: HistoryRange, now: number): HistoryPoint[] | undefined {
	const key = historyCacheKey(symbol, range);
	const cached = historyCache.get(key);
	if (cached === undefined || now - cached.fetchedAt >= HISTORY_CACHE_TTL_MS) {
		return undefined;
	}
	return copyPoints(cached.points);
}

/** Returns cached points even when past TTL; used only when a fresh network fetch fails. */
export function readExpiredHistoryCache(symbol: string, range: HistoryRange): HistoryPoint[] | undefined {
	const key = historyCacheKey(symbol, range);
	const cached = historyCache.get(key);
	if (cached === undefined) {
		return undefined;
	}
	return copyPoints(cached.points);
}

export function writeHistoryCache(symbol: string, range: HistoryRange, now: number, points: HistoryPoint[]): void {
	const key = historyCacheKey(symbol, range);
	historyCache.set(key, {
		fetchedAt: now,
		points: points.map((point) => ({ ...point })),
	});
}
