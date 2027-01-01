import type { HistoryPoint } from "./historyTypes";
import { firstDate, forwardPrice, type PriceLookup, seriesToMap } from "./portfolioHistoryAlign";
import type { Currency } from "./portfolioTypes";
import type { Result } from "./result";

export function buildPortfolioValues(
	dates: string[],
	aggregated: Map<string, { shares: number; currency: Currency }>,
	priceMaps: Map<string, PriceLookup>,
	fxMap: Map<string, number>,
	fxSorted: string[],
	fxFirstDate: string | undefined,
): Result<number[], string> {
	const portfolioValues: number[] = [];
	for (const date of dates) {
		let total = 0;
		for (const [symbol, position] of aggregated) {
			const priced = priceMaps.get(symbol);
			if (priced === undefined) {
				return { ok: false, error: "missing price history for " + symbol };
			}
			const price = forwardPrice(priced.sortedDates, priced.map, priced.first, date);
			if (price === undefined) {
				return { ok: false, error: "missing price for " + symbol + " on " + date };
			}
			let fx = 1;
			if (position.currency === "USD") {
				const rate = forwardPrice(fxSorted, fxMap, fxFirstDate, date);
				if (rate === undefined) {
					return { ok: false, error: "missing USD/CAD rate on " + date };
				}
				fx = rate;
			}
			total = total + position.shares * price * fx;
		}
		portfolioValues.push(Math.round(total * 100) / 100);
	}
	return { ok: true, value: portfolioValues };
}

export function buildBenchmarkValues(
	dates: string[],
	portfolioStart: number,
	benchmarkPoints: HistoryPoint[],
): Result<number[], string> {
	const benchMap = seriesToMap(benchmarkPoints);
	const benchFirst = firstDate(benchmarkPoints);
	const benchSorted = benchmarkPoints.map((point) => point.date).sort((a, b) => a.localeCompare(b));
	const benchStart = forwardPrice(benchSorted, benchMap, benchFirst, dates[0]);
	if (benchStart === undefined || benchStart <= 0) {
		return { ok: false, error: "invalid benchmark history" };
	}
	const benchmarkValues: number[] = [];
	for (const date of dates) {
		const raw = forwardPrice(benchSorted, benchMap, benchFirst, date);
		if (raw === undefined) {
			return { ok: false, error: "missing benchmark price on " + date };
		}
		benchmarkValues.push(Math.round((raw / benchStart) * portfolioStart * 100) / 100);
	}
	return { ok: true, value: benchmarkValues };
}
