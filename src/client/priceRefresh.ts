import type { Prices } from "./api";

/** Interval between automatic live-price fetches while the tab is visible (5:10). */
export const AUTO_PRICE_REFRESH_INTERVAL_MS = 5 * 60 * 1000 + 10 * 1000;

/** On tab focus, refresh if the last successful fetch is at least this old (5 minutes). */
export const PRICE_FETCH_STALE_MS = 5 * 60 * 1000;

export function normalizePriceSymbol(symbol: string): string {
	return symbol.trim().toUpperCase();
}

export function isPriceFetchStale(lastFetchAt: number | null, now: number): boolean {
	if (lastFetchAt === null) {
		return true;
	}
	return now - lastFetchAt >= PRICE_FETCH_STALE_MS;
}

/** Drops live quotes for symbols the user edited manually. */
export function livePricesRespectingManual(fetched: Prices, manualSymbols: ReadonlySet<string>): Prices {
	const applied: Prices = {};
	for (const [symbol, price] of Object.entries(fetched)) {
		if (!manualSymbols.has(normalizePriceSymbol(symbol))) {
			applied[symbol] = price;
		}
	}
	return applied;
}

export function formatPricesUpdatedTime(date: Date): string {
	return date.toLocaleTimeString("en-CA", { hour: "2-digit", minute: "2-digit", hour12: false });
}
