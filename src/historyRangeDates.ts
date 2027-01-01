import type { HistoryRange } from "./historyRange";

function pad2(value: number): string {
	return String(value).padStart(2, "0");
}

export function formatUtcDateYmd(year: number, month: number, day: number): string {
	return String(year) + "-" + pad2(month) + "-" + pad2(day);
}

function daysInUtcMonth(year: number, month: number): number {
	return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function shiftUtcMonths(year: number, month: number, day: number, deltaMonths: number): string {
	let targetYear = year;
	let targetMonth = month + deltaMonths;
	while (targetMonth <= 0) {
		targetMonth = targetMonth + 12;
		targetYear = targetYear - 1;
	}
	while (targetMonth > 12) {
		targetMonth = targetMonth - 12;
		targetYear = targetYear + 1;
	}
	const maxDay = daysInUtcMonth(targetYear, targetMonth);
	const targetDay = Math.min(day, maxDay);
	return formatUtcDateYmd(targetYear, targetMonth, targetDay);
}

function shiftUtcYears(year: number, month: number, day: number, deltaYears: number): string {
	const targetYear = year - deltaYears;
	const maxDay = daysInUtcMonth(targetYear, month);
	const targetDay = Math.min(day, maxDay);
	return formatUtcDateYmd(targetYear, month, targetDay);
}

export function utcTodayFromMs(now: number): string {
	const date = new Date(now);
	return formatUtcDateYmd(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

export function historyRangeStartDate(range: HistoryRange, now: number): string {
	const date = new Date(now);
	const year = date.getUTCFullYear();
	const month = date.getUTCMonth() + 1;
	const day = date.getUTCDate();
	switch (range) {
		case "YTD":
			return formatUtcDateYmd(year, 1, 1);
		case "1M":
			return shiftUtcMonths(year, month, day, -1);
		case "3M":
			return shiftUtcMonths(year, month, day, -3);
		case "6M":
			return shiftUtcMonths(year, month, day, -6);
		case "1Y":
			return shiftUtcYears(year, month, day, 1);
		case "5Y":
			return shiftUtcYears(year, month, day, 5);
	}
}
