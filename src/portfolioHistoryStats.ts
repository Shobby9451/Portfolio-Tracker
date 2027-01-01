import { forwardPrice, type PriceLookup } from "./portfolioHistoryAlign";
import type { HoldingContributionRow, PortfolioHistoryStats } from "./portfolioHistoryTypes";
import type { Currency } from "./portfolioTypes";
import type { Result } from "./result";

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

export function computeHistoryStats(
	portfolioValues: number[],
	benchStart: number,
	benchEnd: number,
): PortfolioHistoryStats {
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
	return {
		totalReturnPct: Math.round(totalReturnPct * 100) / 100,
		benchmarkReturnPct: Math.round(benchmarkReturnPct * 100) / 100,
		excessReturnPct: Math.round((totalReturnPct - benchmarkReturnPct) * 100) / 100,
		annualizedVolatilityPct: Math.round(sampleStdDev(returns) * Math.sqrt(252) * 10000) / 100,
		maxDrawdownPct: Math.round(Math.abs(maxDrawdown) * 10000) / 100,
		bestDayPct: Math.round(bestDay * 10000) / 100,
		worstDayPct: Math.round(worstDay * 10000) / 100,
	};
}

export function computeContributionRows(
	dates: string[],
	aggregated: Map<string, { shares: number; currency: Currency }>,
	priceMaps: Map<string, PriceLookup>,
	fxMap: Map<string, number>,
	fxSorted: string[],
	fxFirstDate: string | undefined,
	startValue: number,
): Result<HoldingContributionRow[], string> {
	const rows: HoldingContributionRow[] = [];
	for (const [symbol, position] of aggregated) {
		const priced = priceMaps.get(symbol);
		if (priced === undefined) {
			return { ok: false, error: "missing price history for " + symbol };
		}
		const startPrice = forwardPrice(priced.sortedDates, priced.map, priced.first, dates[0]);
		const endPrice = forwardPrice(priced.sortedDates, priced.map, priced.first, dates[dates.length - 1]);
		if (startPrice === undefined || endPrice === undefined) {
			return { ok: false, error: "missing prices for " + symbol };
		}
		let fxStart = 1;
		let fxEnd = 1;
		if (position.currency === "USD") {
			const fs = forwardPrice(fxSorted, fxMap, fxFirstDate, dates[0]);
			const fe = forwardPrice(fxSorted, fxMap, fxFirstDate, dates[dates.length - 1]);
			if (fs === undefined || fe === undefined) {
				return { ok: false, error: "missing USD/CAD for " + symbol };
			}
			fxStart = fs;
			fxEnd = fe;
		}
		const startH = position.shares * startPrice * fxStart;
		const endH = position.shares * endPrice * fxEnd;
		rows.push({
			symbol,
			contributionPct: Math.round(((endH - startH) / startValue) * 10000) / 100,
		});
	}
	rows.sort((a, b) => b.contributionPct - a.contributionPct);
	return { ok: true, value: rows };
}
