import type { HistoryRange } from "../historyRange";
import { computePortfolioHistory, type PortfolioHistoryResult } from "../portfolioHistory";
import type { Account } from "../portfolio";
import { scopeHoldings } from "../portfolioFx";
import type { Result } from "../result";
import type { QuoteFetch } from "./priceProviders";
import { fetchYahooHistorySequential } from "./yahooHistory";

export const DEFAULT_BENCHMARK_SYMBOL = "XEQT.TO";
export const USD_CAD_HISTORY_SYMBOL = "USDCAD=X";

export const HISTORY_DIVIDENDS_NOTE =
	"Returns use Yahoo adjusted close, which includes reinvested dividends where Yahoo provides them.";

export type HistoryResponsePayload = PortfolioHistoryResult & {
	range: HistoryRange;
	benchmark: string;
	dividendsNote: string;
};

export async function buildPortfolioHistory(
	holdings: { symbol: string; shares: number; currency: "CAD" | "USD"; account: Account }[],
	range: HistoryRange,
	benchmark: string,
	account: Account | undefined,
	quoteFetch: QuoteFetch,
	now: number,
): Promise<Result<HistoryResponsePayload, string>> {
	const scoped = scopeHoldings(holdings, account);
	if (scoped.length === 0) {
		return { ok: false, error: "no holdings in selected scope" };
	}
	const symbols = [...new Set(scoped.map((holding) => holding.symbol.toUpperCase()))];
	const fetchList = [...symbols];
	if (scoped.some((holding) => holding.currency === "USD")) {
		fetchList.push(USD_CAD_HISTORY_SYMBOL);
	}
	fetchList.push(benchmark.toUpperCase());
	const fetched = await fetchYahooHistorySequential(fetchList, range, quoteFetch, now);
	if (fetched.ok === false) {
		return fetched;
	}
	const priceBySymbol = new Map<string, import("../historyTypes").HistoryPoint[]>();
	for (const symbol of symbols) {
		const series = fetched.value.get(symbol);
		if (series === undefined) {
			return { ok: false, error: "missing history for " + symbol };
		}
		priceBySymbol.set(symbol, series);
	}
	const benchmarkSeries = fetched.value.get(benchmark.toUpperCase());
	if (benchmarkSeries === undefined) {
		return { ok: false, error: "missing benchmark history for " + benchmark };
	}
	const fxSeries =
		scoped.some((holding) => holding.currency === "USD") === false
			? benchmarkSeries.map((point) => ({ date: point.date, adjClose: 1 }))
			: (fetched.value.get(USD_CAD_HISTORY_SYMBOL) ?? []);
	if (scoped.some((holding) => holding.currency === "USD") && fxSeries.length === 0) {
		return { ok: false, error: "missing USD/CAD history" };
	}
	const computed = computePortfolioHistory(
		scoped.map((holding) => ({ symbol: holding.symbol, shares: holding.shares, currency: holding.currency })),
		priceBySymbol,
		fxSeries,
		benchmarkSeries,
	);
	if (computed.ok === false) {
		return computed;
	}
	return {
		ok: true,
		value: {
			...computed.value,
			range,
			benchmark: benchmark.toUpperCase(),
			dividendsNote: HISTORY_DIVIDENDS_NOTE,
		},
	};
}