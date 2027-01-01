import type { HistoryPoint } from "../historyTypes";
import type { Result } from "../result";

const USD_CAD_SYMBOL = "USDCAD=X";

function utcDateFromUnix(seconds: number): string {
	const date = new Date(seconds * 1000);
	const year = date.getUTCFullYear();
	const month = String(date.getUTCMonth() + 1).padStart(2, "0");
	const day = String(date.getUTCDate()).padStart(2, "0");
	return `${year}-${month}-${day}`;
}

function quoteCloseSeries(indicators: Record<string, unknown>): number[] | undefined {
	const quote = indicators.quote;
	if (!Array.isArray(quote) || quote.length === 0) {
		return undefined;
	}
	const close = (quote[0] as { close?: unknown }).close;
	if (!Array.isArray(close)) {
		return undefined;
	}
	return close as number[];
}

function adjustedCloseSeries(indicators: Record<string, unknown>): number[] | undefined {
	const adjclose = indicators.adjclose;
	if (!Array.isArray(adjclose) || adjclose.length === 0) {
		return undefined;
	}
	const values = (adjclose[0] as { adjclose?: unknown }).adjclose;
	if (!Array.isArray(values)) {
		return undefined;
	}
	return values as number[];
}

function resolveClosePrices(symbol: string, indicators: Record<string, unknown>): Result<number[], string> {
	const adjusted = adjustedCloseSeries(indicators);
	if (adjusted !== undefined) {
		return { ok: true, value: adjusted };
	}
	if (symbol.toUpperCase() === USD_CAD_SYMBOL) {
		const quote = quoteCloseSeries(indicators);
		if (quote !== undefined) {
			return { ok: true, value: quote };
		}
		return { ok: false, error: "missing quote close for " + symbol };
	}
	return { ok: false, error: "missing adjusted close for " + symbol };
}

export function pointsFromYahooChartResult(
	timestamps: number[],
	prices: number[],
	symbol: string,
): Result<HistoryPoint[], string> {
	const points: HistoryPoint[] = [];
	for (let i = 0; i < timestamps.length; i = i + 1) {
		const ts = timestamps[i];
		const price = prices[i];
		if (typeof ts !== "number" || typeof price !== "number" || Number.isFinite(price) === false || price <= 0) {
			continue;
		}
		points.push({ date: utcDateFromUnix(ts), adjClose: price });
	}
	if (points.length === 0) {
		return { ok: false, error: "no usable prices for " + symbol };
	}
	return { ok: true, value: points };
}

export function parseYahooHistoryChartBody(body: unknown, symbol: string): Result<HistoryPoint[], string> {
	if (typeof body !== "object" || body === null) {
		return { ok: false, error: "invalid history response for " + symbol };
	}
	const chart = (body as { chart?: unknown }).chart;
	if (typeof chart !== "object" || chart === null) {
		return { ok: false, error: "invalid history response for " + symbol };
	}
	const results = (chart as { result?: unknown }).result;
	if (!Array.isArray(results) || results.length === 0) {
		return { ok: false, error: "no history data for " + symbol };
	}
	const first = results[0];
	if (typeof first !== "object" || first === null) {
		return { ok: false, error: "invalid history data for " + symbol };
	}
	const timestamps = (first as { timestamp?: unknown }).timestamp;
	const indicators = (first as { indicators?: unknown }).indicators;
	if (!Array.isArray(timestamps) || typeof indicators !== "object" || indicators === null) {
		return { ok: false, error: "missing timestamps for " + symbol };
	}
	const pricesResult = resolveClosePrices(symbol, indicators as Record<string, unknown>);
	if (pricesResult.ok === false) {
		return pricesResult;
	}
	return pointsFromYahooChartResult(timestamps, pricesResult.value, symbol);
}
