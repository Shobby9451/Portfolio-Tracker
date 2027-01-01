import type { Result } from "./result";

export type HistoryRange = "1M" | "3M" | "6M" | "YTD" | "1Y" | "5Y";

const HISTORY_RANGES: HistoryRange[] = ["1M", "3M", "6M", "YTD", "1Y", "5Y"];

export function parseHistoryRange(value: string | undefined): Result<HistoryRange, string> {
	if (value === undefined || value.trim() === "") {
		return { ok: false, error: "query parameter range is required (1M, 3M, 6M, YTD, 1Y, 5Y)" };
	}
	const range = value.trim().toUpperCase() as HistoryRange;
	if (HISTORY_RANGES.includes(range) === false) {
		return { ok: false, error: "range must be one of 1M, 3M, 6M, YTD, 1Y, 5Y" };
	}
	return { ok: true, value: range };
}

export function yahooChartRangeParam(range: HistoryRange): string {
	switch (range) {
		case "1M":
			return "1mo";
		case "3M":
			return "3mo";
		case "6M":
			return "6mo";
		case "YTD":
			return "ytd";
		case "1Y":
			return "1y";
		case "5Y":
			return "5y";
	}
}
