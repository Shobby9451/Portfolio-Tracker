import type { HistoryRange } from "./historyRange";

function pad2(value: number): string {
	return String(value).padStart(2, "0");
}

export function formatUtcDateYmd(year: number, month: number, day: number): string {
	return String(year) + "-" + pad2(month) + "-" + pad2(day);
}

export function utcTodayFromMs(now: number): string {
	const date = new Date(now);
	return formatUtcDateYmd(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

export function historyRangeStartDate(range: HistoryRange, now: number): string {
	const date = new Date(now);
	switch (range) {
		case "YTD":
			return formatUtcDateYmd(date.getUTCFullYear(), 1, 1);
		case "1M":
			date.setUTCMonth(date.getUTCMonth() - 1);
			break;
		case "3M":
			date.setUTCMonth(date.getUTCMonth() - 3);
			break;
		case "6M":
			date.setUTCMonth(date.getUTCMonth() - 6);
			break;
		case "1Y":
			date.setUTCFullYear(date.getUTCFullYear() - 1);
			break;
		case "5Y":
			date.setUTCFullYear(date.getUTCFullYear() - 5);
			break;
	}
	return formatUtcDateYmd(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}
