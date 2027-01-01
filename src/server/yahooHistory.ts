import { type HistoryRange, yahooChartRangeParam } from "../historyRange";
import type { HistoryPoint } from "../historyTypes";
import type { Result } from "../result";
import { isYahooOnCooldown, type QuoteFetch, registerYahooHttp429 } from "./priceProviders";
import { parseYahooHistoryChartBody } from "./yahooHistoryParse";

export type { HistoryPoint } from "../historyTypes";

function chartHistoryUrl(symbol: string, range: HistoryRange): string {
	const encoded = encodeURIComponent(symbol);
	return (
		"https://query1.finance.yahoo.com/v8/finance/chart/" + encoded + "?interval=1d&range=" + yahooChartRangeParam(range)
	);
}

export function parseYahooHistoryChart(body: unknown, symbol: string): Result<HistoryPoint[], string> {
	return parseYahooHistoryChartBody(body, symbol);
}

export async function fetchYahooHistoryNetwork(
	symbol: string,
	range: HistoryRange,
	quoteFetch: QuoteFetch,
	now: number,
): Promise<Result<HistoryPoint[], string>> {
	if (isYahooOnCooldown(symbol, now)) {
		return { ok: false, error: "yahoo cooldown active for " + symbol };
	}
	try {
		const response = await quoteFetch(chartHistoryUrl(symbol, range), {
			headers: { "User-Agent": "portfolio-tracker/1.0 (education)" },
		});
		if (response.status === 429) {
			registerYahooHttp429(symbol, now, response.headers.get("Retry-After"));
			return { ok: false, error: "history request for " + symbol + " failed with status 429" };
		}
		if (response.ok === false) {
			return { ok: false, error: "history request for " + symbol + " failed with status " + response.status };
		}
		const body: unknown = await response.json();
		return parseYahooHistoryChart(body, symbol);
	} catch (error) {
		return { ok: false, error: "could not fetch history for " + symbol + ": " + String(error) };
	}
}
