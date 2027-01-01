import type { HistoryPoint } from "../historyTypes";
import type { Result } from "../result";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/u;

function parseRowDate(raw: unknown): string | undefined {
	if (typeof raw !== "string") {
		return undefined;
	}
	const date = raw.length >= 10 ? raw.slice(0, 10) : raw;
	if (DATE_RE.test(date) === false) {
		return undefined;
	}
	return date;
}

function parseRowClose(raw: unknown): number | undefined {
	if (typeof raw === "number") {
		return Number.isFinite(raw) && raw > 0 ? raw : undefined;
	}
	if (typeof raw !== "string") {
		return undefined;
	}
	const value = Number(raw);
	if (Number.isFinite(value) === false || value <= 0) {
		return undefined;
	}
	return value;
}

function mergeSortedPoints(map: Map<string, number>): HistoryPoint[] {
	const dates = [...map.keys()].sort((a, b) => a.localeCompare(b));
	return dates.map((date) => ({ date, adjClose: map.get(date) as number }));
}

export function parseTwelveDataTimeSeries(
	body: unknown,
	symbol: string,
	startDate: string,
	today: string,
): Result<HistoryPoint[], string> {
	if (typeof body !== "object" || body === null) {
		return { ok: false, error: "invalid Twelve Data history for " + symbol };
	}
	const status = (body as { status?: unknown }).status;
	if (status === "error") {
		return { ok: false, error: "Twelve Data error for " + symbol };
	}
	const values = (body as { values?: unknown }).values;
	if (!Array.isArray(values)) {
		return { ok: false, error: "missing Twelve Data values for " + symbol };
	}
	const byDate = new Map<string, number>();
	for (const row of values) {
		if (typeof row !== "object" || row === null) {
			continue;
		}
		const date = parseRowDate((row as { datetime?: unknown }).datetime);
		const close = parseRowClose((row as { close?: unknown }).close);
		if (date === undefined || close === undefined) {
			continue;
		}
		if (date < startDate || date > today) {
			continue;
		}
		byDate.set(date, close);
	}
	const points = mergeSortedPoints(byDate);
	if (points.length === 0) {
		return { ok: false, error: "no usable Twelve Data history for " + symbol };
	}
	return { ok: true, value: points };
}
