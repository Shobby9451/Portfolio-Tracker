import type { Currency } from "./portfolioTypes";
import type { HistoryPoint } from "./historyTypes";
import type { Result } from "./result";

export type HistoryHoldingInput = { symbol: string; shares: number; currency: Currency };

export type PortfolioHistoryStats = {
	totalReturnPct: number;
	benchmarkReturnPct: number;
	excessReturnPct: number;
	annualizedVolatilityPct: number;
	maxDrawdownPct: number;
	bestDayPct: number;
	worstDayPct: number;
};

export type HoldingContributionRow = { symbol: string; contributionPct: number };

export type PortfolioHistoryResult = {
	dates: string[];
	portfolioValues: number[];
	benchmarkValues: number[];
	effectiveStartDate: string;
	chartStartNote: string;
	stats: PortfolioHistoryStats;
	holdings: HoldingContributionRow[];
};

function seriesToMap(points: HistoryPoint[]): Map<string, number> {
	const map = new Map<string, number>();
	for (const point of points) {
		map.set(point.date, point.adjClose);
	}
	return map;
}

function firstDate(points: HistoryPoint[]): string | undefined {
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

function forwardPrice(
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

function buildTradingDays(benchmark: HistoryPoint[], effectiveStart: string): string[] {
	const days: string[] = [];
	for (const point of benchmark) {
		if (point.date >= effectiveStart) {
			days.push(point.date);
		}
	}
	return days;
}

function dailyReturns(values: number[]): number[] {
	const returns: number[] = [];
	for (let i = 1; i < values.length; i = i + 1) {
		const prev = values[i - 1];
		if (prev <= 0) {
			return [];
		}
		returns.push(values[i] / prev - 1);
	}
	return returns;
}

function mean(values: number[]): number {
	if (values.length === 0) {
		return 0;
	}
	let sum = 0;
	for (const value of values) {
		sum = sum + value;
	}
	return sum / values.length;
}

function sampleStdDev(values: number[]): number {
	if (values.length < 2) {
		return 0;
	}
	const avg = mean(values);
	let sumSq = 0;
	for (const value of values) {
		const diff = value - avg;
		sumSq = sumSq + diff * diff;
	}
	return Math.sqrt(sumSq / (values.length - 1));
}

function aggregateHoldings(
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

export function computePortfolioHistory(
	holdings: HistoryHoldingInput[],
	priceBySymbol: Map<string, HistoryPoint[]>,
	fxPoints: HistoryPoint[],
	benchmarkPoints: HistoryPoint[],
): Result<PortfolioHistoryResult, string> {
	if (holdings.length === 0) {
		return { ok: false, error: "portfolio holdings cannot be empty" };
	}
	const aggregatedResult = aggregateHoldings(holdings);
	if (aggregatedResult.ok === false) {
		return aggregatedResult;
	}
	const aggregated = aggregatedResult.value;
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
	const dates = buildTradingDays(benchmarkPoints, effectiveStart);
	if (dates.length < 2) {
		return { ok: false, error: "not enough trading days in range" };
	}
	const fxMap = seriesToMap(fxPoints);
	const fxFirstDate = firstDate(fxPoints);
	const priceMaps = new Map<
		string,
		{ map: Map<string, number>; sortedDates: string[]; first: string | undefined }
	>();
	for (const symbol of aggregated.keys()) {
		const series = priceBySymbol.get(symbol) as HistoryPoint[];
		const sortedDates = series.map((point) => point.date).sort((a, b) => a.localeCompare(b));
		priceMaps.set(symbol, { map: seriesToMap(series), sortedDates, first: firstDate(series) });
	}
	const fxSorted = fxPoints.map((point) => point.date).sort((a, b) => a.localeCompare(b));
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
	const benchMap = seriesToMap(benchmarkPoints);
	const benchFirst = firstDate(benchmarkPoints);
	const benchSorted = benchmarkPoints.map((point) => point.date).sort((a, b) => a.localeCompare(b));
	const benchStart = forwardPrice(benchSorted, benchMap, benchFirst, dates[0]);
	const benchEnd = forwardPrice(benchSorted, benchMap, benchFirst, dates[dates.length - 1]);
	if (benchStart === undefined || benchEnd === undefined || benchStart <= 0) {
		return { ok: false, error: "invalid benchmark history" };
	}
	const benchmarkValues: number[] = [];
	const scale = portfolioValues[0];
	for (const date of dates) {
		const raw = forwardPrice(benchSorted, benchMap, benchFirst, date);
		if (raw === undefined) {
			return { ok: false, error: "missing benchmark price on " + date };
		}
		benchmarkValues.push(Math.round((raw / benchStart) * scale * 100) / 100);
	}
	const returns = dailyReturns(portfolioValues);
	const totalReturnPct = (portfolioValues[portfolioValues.length - 1] / portfolioValues[0] - 1) * 100;
	const benchmarkReturnPct = (benchEnd / benchStart - 1) * 100;
	let peak = portfolioValues[0];
	let maxDrawdown = 0;
	for (const value of portfolioValues) {
		if (value > peak) {
			peak = value;
		}
		const drawdown = value / peak - 1;
		if (drawdown < maxDrawdown) {
			maxDrawdown = drawdown;
		}
	}
	let bestDay = returns.length === 0 ? 0 : returns[0];
	let worstDay = returns.length === 0 ? 0 : returns[0];
	for (const day of returns) {
		if (day > bestDay) {
			bestDay = day;
		}
		if (day < worstDay) {
			worstDay = day;
		}
	}
	const startValue = portfolioValues[0];
	const contributionRows: HoldingContributionRow[] = [];
	for (const [symbol, position] of aggregated) {
		const priced = priceMaps.get(symbol) as {
			map: Map<string, number>;
			sortedDates: string[];
			first: string | undefined;
		};
		const startPrice = forwardPrice(priced.sortedDates, priced.map, priced.first, dates[0]) as number;
		const endPrice = forwardPrice(priced.sortedDates, priced.map, priced.first, dates[dates.length - 1]) as number;
		let fxStart = 1;
		let fxEnd = 1;
		if (position.currency === "USD") {
			fxStart = forwardPrice(fxSorted, fxMap, fxFirstDate, dates[0]) as number;
			fxEnd = forwardPrice(fxSorted, fxMap, fxFirstDate, dates[dates.length - 1]) as number;
		}
		const startH = position.shares * startPrice * fxStart;
		const endH = position.shares * endPrice * fxEnd;
		contributionRows.push({
			symbol,
			contributionPct: Math.round(((endH - startH) / startValue) * 10000) / 100,
		});
	}
	contributionRows.sort((a, b) => b.contributionPct - a.contributionPct);
	const chartStartNote =
		effectiveStart > benchmarkPoints[0].date
			? "Chart starts " +
				effectiveStart +
				" when all holdings had price history (range begins earlier for the benchmark)."
			: "";
	return {
		ok: true,
		value: {
			dates,
			portfolioValues,
			benchmarkValues,
			effectiveStartDate: dates[0],
			chartStartNote,
			stats: {
				totalReturnPct: Math.round(totalReturnPct * 100) / 100,
				benchmarkReturnPct: Math.round(benchmarkReturnPct * 100) / 100,
				excessReturnPct: Math.round((totalReturnPct - benchmarkReturnPct) * 100) / 100,
				annualizedVolatilityPct: Math.round(sampleStdDev(returns) * Math.sqrt(252) * 10000) / 100,
				maxDrawdownPct: Math.round(Math.abs(maxDrawdown) * 10000) / 100,
				bestDayPct: Math.round(bestDay * 10000) / 100,
				worstDayPct: Math.round(worstDay * 10000) / 100,
			},
			holdings: contributionRows,
		},
	};
}