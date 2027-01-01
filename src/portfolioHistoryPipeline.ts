import type { HistoryPoint } from "./historyTypes";
import {
	aggregateHoldings,
	buildPriceLookups,
	buildTradingDays,
	firstDate,
	forwardPrice,
	resolveEffectiveStart,
	seriesToMap,
} from "./portfolioHistoryAlign";
import { buildBenchmarkValues, buildPortfolioValues } from "./portfolioHistorySeries";
import { computeContributionRows, computeHistoryStats } from "./portfolioHistoryStats";
import type { HistoryHoldingInput, PortfolioHistoryResult } from "./portfolioHistoryTypes";
import type { Result } from "./result";

type AlignedHistory = {
	dates: string[];
	effectiveStart: string;
	aggregated: Map<string, { shares: number; currency: import("./portfolioTypes").Currency }>;
	priceMaps: ReturnType<typeof buildPriceLookups>;
	fxMap: Map<string, number>;
	fxSorted: string[];
	fxFirstDate: string | undefined;
	portfolioValues: number[];
	benchmarkValues: number[];
};

export function runPortfolioHistoryPipeline(
	holdings: HistoryHoldingInput[],
	priceBySymbol: Map<string, HistoryPoint[]>,
	fxPoints: HistoryPoint[],
	benchmarkPoints: HistoryPoint[],
): Result<PortfolioHistoryResult, string> {
	const aligned = alignHistoryInputs(holdings, priceBySymbol, fxPoints, benchmarkPoints);
	if (aligned.ok === false) {
		return aligned;
	}
	return finalizeHistoryResult(aligned.value, benchmarkPoints);
}

function alignHistoryInputs(
	holdings: HistoryHoldingInput[],
	priceBySymbol: Map<string, HistoryPoint[]>,
	fxPoints: HistoryPoint[],
	benchmarkPoints: HistoryPoint[],
): Result<AlignedHistory, string> {
	const aggregatedResult = aggregateHoldings(holdings);
	if (aggregatedResult.ok === false) {
		return aggregatedResult;
	}
	const aggregated = aggregatedResult.value;
	const effectiveResult = resolveEffectiveStart(aggregated, priceBySymbol, fxPoints);
	if (effectiveResult.ok === false) {
		return effectiveResult;
	}
	const dates = buildTradingDays(benchmarkPoints, effectiveResult.value);
	if (dates.length < 2) {
		return { ok: false, error: "not enough trading days in range" };
	}
	const priceMaps = buildPriceLookups(aggregated, priceBySymbol);
	const fxMap = seriesToMap(fxPoints);
	const fxSorted = fxPoints.map((point) => point.date).sort((a, b) => a.localeCompare(b));
	const fxFirstDate = firstDate(fxPoints);
	const valuesResult = buildPortfolioValues(dates, aggregated, priceMaps, fxMap, fxSorted, fxFirstDate);
	if (valuesResult.ok === false) {
		return valuesResult;
	}
	const benchResult = buildBenchmarkValues(dates, valuesResult.value[0], benchmarkPoints);
	if (benchResult.ok === false) {
		return benchResult;
	}
	return {
		ok: true,
		value: {
			dates,
			effectiveStart: effectiveResult.value,
			aggregated,
			priceMaps,
			fxMap,
			fxSorted,
			fxFirstDate,
			portfolioValues: valuesResult.value,
			benchmarkValues: benchResult.value,
		},
	};
}

function finalizeHistoryResult(
	aligned: AlignedHistory,
	benchmarkPoints: HistoryPoint[],
): Result<PortfolioHistoryResult, string> {
	const benchSorted = benchmarkPoints.map((point) => point.date).sort((a, b) => a.localeCompare(b));
	const benchMap = seriesToMap(benchmarkPoints);
	const benchFirst = firstDate(benchmarkPoints);
	const benchStart = forwardPrice(benchSorted, benchMap, benchFirst, aligned.dates[0]) as number;
	const benchEnd = forwardPrice(benchSorted, benchMap, benchFirst, aligned.dates[aligned.dates.length - 1]) as number;
	const contributions = computeContributionRows(
		aligned.dates,
		aligned.aggregated,
		aligned.priceMaps,
		aligned.fxMap,
		aligned.fxSorted,
		aligned.fxFirstDate,
		aligned.portfolioValues[0],
	);
	if (contributions.ok === false) {
		return contributions;
	}
	return {
		ok: true,
		value: {
			dates: aligned.dates,
			portfolioValues: aligned.portfolioValues,
			benchmarkValues: aligned.benchmarkValues,
			effectiveStartDate: aligned.dates[0],
			chartStartNote: chartStartNote(aligned.effectiveStart, benchmarkPoints[0].date),
			stats: computeHistoryStats(aligned.portfolioValues, benchStart, benchEnd),
			holdings: contributions.value,
		},
	};
}

function chartStartNote(effectiveStart: string, benchmarkFirstDate: string): string {
	if (effectiveStart > benchmarkFirstDate) {
		return (
			"Chart starts " +
			effectiveStart +
			" when all holdings had price history (range begins earlier for the benchmark)."
		);
	}
	return "";
}
