import type { HistoryPoint } from "./historyTypes";
import type { HistoryHoldingInput } from "./portfolioHistoryTypes";
import type { Currency } from "./portfolioTypes";
import type { Result } from "./result";

export function seriesToMap(points: HistoryPoint[]): Map<string, number> {
	const map = new Map<string, number>();
	for (const point of points) {
		map.set(point.date, point.adjClose);
	}
	return map;
}

export function firstDate(points: HistoryPoint[]): string | undefined {
	if (points.length === 0) {
		return undefined;
	}
	let min = points[0].date;
	for (const point of points) {
		if (point.date < min) {
			min = point.date;
		}
	}
	return min;
}

export function forwardPrice(
	sortedDates: string[],
	map: Map<string, number>,
	first: string | undefined,
	date: string,
): number | undefined {
	if (first === undefined || date < first) {
		return undefined;
	}
	let last: number | undefined;
	for (const day of sortedDates) {
		if (day > date) {
			break;
		}
		const price = map.get(day);
		if (price !== undefined) {
			last = price;
		}
	}
	return last;
}

export function buildTradingDays(benchmark: HistoryPoint[], effectiveStart: string): string[] {
	const days: string[] = [];
	for (const point of benchmark) {
		if (point.date >= effectiveStart) {
			days.push(point.date);
		}
	}
	return days;
}

export function aggregateHoldings(
	holdings: HistoryHoldingInput[],
): Result<Map<string, { shares: number; currency: Currency }>, string> {
	const map = new Map<string, { shares: number; currency: Currency }>();
	for (const holding of holdings) {
		const key = holding.symbol.toUpperCase();
		const existing = map.get(key);
		if (existing === undefined) {
			map.set(key, { shares: holding.shares, currency: holding.currency });
			continue;
		}
		if (existing.currency !== holding.currency) {
			return { ok: false, error: "mixed currencies for symbol " + key };
		}
		existing.shares = existing.shares + holding.shares;
	}
	return { ok: true, value: map };
}

export type PriceLookup = {
	map: Map<string, number>;
	sortedDates: string[];
	first: string | undefined;
};

export function buildPriceLookups(
	aggregated: Map<string, { shares: number; currency: Currency }>,
	priceBySymbol: Map<string, HistoryPoint[]>,
): Map<string, PriceLookup> {
	const priceMaps = new Map<string, PriceLookup>();
	for (const symbol of aggregated.keys()) {
		const series = priceBySymbol.get(symbol) as HistoryPoint[];
		const sortedDates = series.map((point) => point.date).sort((a, b) => a.localeCompare(b));
		priceMaps.set(symbol, { map: seriesToMap(series), sortedDates, first: firstDate(series) });
	}
	return priceMaps;
}

export function resolveEffectiveStart(
	aggregated: Map<string, { shares: number; currency: Currency }>,
	priceBySymbol: Map<string, HistoryPoint[]>,
	fxPoints: HistoryPoint[],
): Result<string, string> {
	let effectiveStart = "0000-01-01";
	for (const symbol of aggregated.keys()) {
		const series = priceBySymbol.get(symbol);
		if (series === undefined) {
			return { ok: false, error: "missing price history for " + symbol };
		}
		const first = firstDate(series);
		if (first === undefined) {
			return { ok: false, error: "empty price history for " + symbol };
		}
		if (first > effectiveStart) {
			effectiveStart = first;
		}
	}
	const fxFirst = firstDate(fxPoints);
	if (fxFirst !== undefined && fxFirst > effectiveStart) {
		effectiveStart = fxFirst;
	}
	return { ok: true, value: effectiveStart };
}
