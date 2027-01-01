import type { HistoryRange } from "../historyRange";
import type { Account } from "../portfolio";
import { computePortfolioHistory, type PortfolioHistoryResult } from "../portfolioHistory";
import type { Result } from "../result";
import { fxSeriesForHoldings, planHistoryFetches, type ScopedHolding } from "./historyFetchPlan";
import { fetchHistorySequential } from "./historyProviders";
import type { QuoteFetch } from "./priceProviders";

export const DEFAULT_BENCHMARK_SYMBOL = "XEQT.TO";
export { USD_CAD_HISTORY_SYMBOL } from "./historyFetchPlan";

export const HISTORY_DIVIDENDS_NOTE =
	"Returns use adjusted close (Twelve Data for US listings, Yahoo for Canadian listings), " +
	"which includes reinvested dividends where the provider supplies them.";

export type HistoryResponsePayload = PortfolioHistoryResult & {
	range: HistoryRange;
	benchmark: string;
	dividendsNote: string;
};

export async function buildPortfolioHistory(
	holdings: ScopedHolding[],
	range: HistoryRange,
	benchmark: string,
	account: Account | undefined,
	quoteFetch: QuoteFetch,
	now: number,
): Promise<Result<HistoryResponsePayload, string>> {
	const plan = planHistoryFetches(holdings, benchmark, account);
	if (plan.ok === false) {
		return plan;
	}
	const fetched = await fetchHistorySequential(plan.value.fetchList, range, quoteFetch, now);
	if (fetched.ok === false) {
		return fetched;
	}
	return mapFetchedToHistory(plan.value, fetched.value, range, benchmark);
}

function mapFetchedToHistory(
	plan: { scoped: ScopedHolding[]; symbols: string[] },
	fetched: Map<string, import("../historyTypes").HistoryPoint[]>,
	range: HistoryRange,
	benchmark: string,
): Result<HistoryResponsePayload, string> {
	const priceBySymbol = new Map<string, import("../historyTypes").HistoryPoint[]>();
	for (const symbol of plan.symbols) {
		const series = fetched.get(symbol);
		if (series === undefined) {
			return { ok: false, error: "missing history for " + symbol };
		}
		priceBySymbol.set(symbol, series);
	}
	const benchmarkSeries = fetched.get(benchmark.toUpperCase());
	if (benchmarkSeries === undefined) {
		return { ok: false, error: "missing benchmark history for " + benchmark };
	}
	const needsUsd = plan.scoped.some((holding) => holding.currency === "USD");
	const fxResult = fxSeriesForHoldings(needsUsd, benchmarkSeries, fetched);
	if (fxResult.ok === false) {
		return fxResult;
	}
	const computed = computePortfolioHistory(
		plan.scoped.map((holding) => ({ symbol: holding.symbol, shares: holding.shares, currency: holding.currency })),
		priceBySymbol,
		fxResult.value,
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
