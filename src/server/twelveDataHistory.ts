import type { HistoryRange } from "../historyRange";
import { historyRangeStartDate, utcTodayFromMs } from "../historyRangeDates";
import type { HistoryPoint } from "../historyTypes";
import type { Result } from "../result";
import type { QuoteFetch } from "./priceProviders";
import { isCanadianListing, mapSymbolToTwelveData } from "./prices";
import { parseTwelveDataTimeSeries } from "./twelveDataHistoryParse";

const TIME_SERIES_BASE = "https://api.twelvedata.com/time_series";

export function twelveDataHistorySymbolParam(clientKey: string): string {
	const mapped = mapSymbolToTwelveData(clientKey);
	return mapped.forexPair ?? mapped.symbol;
}

export function buildTwelveDataHistoryUrl(clientKey: string, range: HistoryRange, apiKey: string, now: number): string {
	const startDate = historyRangeStartDate(range, now);
	const params = new URLSearchParams();
	params.set("symbol", twelveDataHistorySymbolParam(clientKey));
	params.set("interval", "1day");
	params.set("adjust", "all");
	params.set("start_date", startDate);
	params.set("outputsize", "5000");
	params.set("apikey", apiKey);
	return TIME_SERIES_BASE + "?" + params.toString();
}

export function shouldAttemptTwelveDataHistory(clientKey: string, hasApiKey: boolean, creditsOk: boolean): boolean {
	if (hasApiKey === false || creditsOk === false) {
		return false;
	}
	return isCanadianListing(clientKey) === false;
}

export async function fetchTwelveDataHistoryUncached(
	clientKey: string,
	range: HistoryRange,
	apiKey: string,
	quoteFetch: QuoteFetch,
	now: number,
): Promise<Result<HistoryPoint[], string>> {
	const startDate = historyRangeStartDate(range, now);
	const today = utcTodayFromMs(now);
	try {
		const response = await quoteFetch(buildTwelveDataHistoryUrl(clientKey, range, apiKey, now));
		if (response.ok === false) {
			return { ok: false, error: "Twelve Data HTTP " + response.status + " for " + clientKey };
		}
		const body: unknown = await response.json();
		return parseTwelveDataTimeSeries(body, clientKey, startDate, today);
	} catch (error) {
		return { ok: false, error: "Twelve Data fetch failed for " + clientKey + ": " + String(error) };
	}
}
