import type { HistoryRange } from "../historyRange";
import type { PortfolioHistoryStats } from "../portfolioHistory";
import type { Result } from "../result";
import { fieldsOf, numberField, stringField, toList } from "./apiSupport";
export type HoldingContributionRow = { symbol: string; contributionPct: number };

export type PortfolioHistoryData = {
	range: HistoryRange;
	benchmark: string;
	dividendsNote: string;
	dates: string[];
	portfolioValues: number[];
	benchmarkValues: number[];
	effectiveStartDate: string;
	chartStartNote: string;
	stats: PortfolioHistoryStats;
	holdings: HoldingContributionRow[];
};

function toHistoryStats(value: unknown): Result<PortfolioHistoryStats, string> {
	const fields = fieldsOf(value);
	if (fields === undefined) {
		return { ok: false, error: "expected stats object" };
	}
	const keys = [
		"totalReturnPct",
		"benchmarkReturnPct",
		"excessReturnPct",
		"annualizedVolatilityPct",
		"maxDrawdownPct",
		"bestDayPct",
		"worstDayPct",
	] as const;
	const stats = {} as PortfolioHistoryStats;
	for (const key of keys) {
		const num = numberField(fields, key);
		if (num.ok === false) {
			return num;
		}
		stats[key] = num.value;
	}
	return { ok: true, value: stats };
}

function toContributionRow(value: unknown): Result<HoldingContributionRow, string> {
	const fields = fieldsOf(value);
	if (fields === undefined) {
		return { ok: false, error: "expected contribution row" };
	}
	const symbol = stringField(fields, "symbol");
	const contributionPct = numberField(fields, "contributionPct");
	if (symbol.ok === false) {
		return symbol;
	}
	if (contributionPct.ok === false) {
		return contributionPct;
	}
	return { ok: true, value: { symbol: symbol.value, contributionPct: contributionPct.value } };
}

function parseHistoryRangeField(value: unknown): Result<HistoryRange, string> {
	if (typeof value !== "string") {
		return { ok: false, error: "expected range string" };
	}
	const range = value.toUpperCase() as HistoryRange;
	const allowed: HistoryRange[] = ["1M", "3M", "6M", "YTD", "1Y", "5Y"];
	if (allowed.includes(range) === false) {
		return { ok: false, error: "invalid range in response" };
	}
	return { ok: true, value: range };
}

function parseNumberList(value: unknown, label: string): Result<number[], string> {
	return toList(value, (item) => {
		if (typeof item !== "number" || Number.isFinite(item) === false) {
			return { ok: false, error: "expected " + label };
		}
		return { ok: true, value: item };
	});
}

type HistoryMeta = {
	range: HistoryRange;
	benchmark: string;
	dividendsNote: string;
	effectiveStartDate: string;
	chartStartNote: string;
};

function parseHistoryMeta(fields: Record<string, unknown>): Result<HistoryMeta, string> {
	const range = parseHistoryRangeField(fields.range);
	const benchmark = stringField(fields, "benchmark");
	const dividendsNote = stringField(fields, "dividendsNote");
	const effectiveStartDate = stringField(fields, "effectiveStartDate");
	const chartStartNote = stringField(fields, "chartStartNote");
	if (range.ok === false) {
		return range;
	}
	if (benchmark.ok === false) {
		return benchmark;
	}
	if (dividendsNote.ok === false) {
		return dividendsNote;
	}
	if (effectiveStartDate.ok === false) {
		return effectiveStartDate;
	}
	if (chartStartNote.ok === false) {
		return chartStartNote;
	}
	return {
		ok: true,
		value: {
			range: range.value,
			benchmark: benchmark.value,
			dividendsNote: dividendsNote.value,
			effectiveStartDate: effectiveStartDate.value,
			chartStartNote: chartStartNote.value,
		},
	};
}

function parseHistorySeries(
	fields: Record<string, unknown>,
): Result<Pick<PortfolioHistoryData, "dates" | "portfolioValues" | "benchmarkValues" | "stats" | "holdings">, string> {
	const dates = toList(fields.dates, (item) => {
		if (typeof item !== "string") {
			return { ok: false, error: "expected date strings" };
		}
		return { ok: true, value: item };
	});
	const portfolioList = parseNumberList(fields.portfolioValues, "portfolio value numbers");
	const benchmarkList = parseNumberList(fields.benchmarkValues, "benchmark value numbers");
	const stats = toHistoryStats(fields.stats);
	const holdings = toList(fields.holdings, toContributionRow);
	if (dates.ok === false) {
		return dates;
	}
	if (portfolioList.ok === false) {
		return portfolioList;
	}
	if (benchmarkList.ok === false) {
		return benchmarkList;
	}
	if (stats.ok === false) {
		return stats;
	}
	if (holdings.ok === false) {
		return holdings;
	}
	if (dates.value.length !== portfolioList.value.length || dates.value.length !== benchmarkList.value.length) {
		return { ok: false, error: "history series length mismatch" };
	}
	return {
		ok: true,
		value: {
			dates: dates.value,
			portfolioValues: portfolioList.value,
			benchmarkValues: benchmarkList.value,
			stats: stats.value,
			holdings: holdings.value,
		},
	};
}

export function parsePortfolioHistoryBody(body: unknown): Result<PortfolioHistoryData, string> {
	const fields = fieldsOf(body);
	if (fields === undefined) {
		return { ok: false, error: "expected history response object" };
	}
	const meta = parseHistoryMeta(fields);
	if (meta.ok === false) {
		return meta;
	}
	const series = parseHistorySeries(fields);
	if (series.ok === false) {
		return series;
	}
	return { ok: true, value: { ...meta.value, ...series.value } };
}
