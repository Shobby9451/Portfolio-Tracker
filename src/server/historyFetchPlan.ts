import type { HistoryPoint } from "../historyTypes";
import type { Account } from "../portfolio";
import { scopeHoldings } from "../portfolioFx";
import type { Result } from "../result";

export const USD_CAD_HISTORY_SYMBOL = "USDCAD=X";

export type ScopedHolding = { symbol: string; shares: number; currency: "CAD" | "USD"; account: Account };

export function planHistoryFetches(
	holdings: ScopedHolding[],
	benchmark: string,
	account: Account | undefined,
): Result<{ scoped: ScopedHolding[]; symbols: string[]; fetchList: string[] }, string> {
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
	return { ok: true, value: { scoped, symbols, fetchList } };
}

export function fxSeriesForHoldings(
	needsUsd: boolean,
	benchmarkSeries: HistoryPoint[],
	fetched: Map<string, HistoryPoint[]>,
): Result<HistoryPoint[], string> {
	if (needsUsd === false) {
		return { ok: true, value: benchmarkSeries.map((point) => ({ date: point.date, adjClose: 1 })) };
	}
	const fx = fetched.get(USD_CAD_HISTORY_SYMBOL);
	if (fx === undefined || fx.length === 0) {
		return { ok: false, error: "missing USD/CAD history" };
	}
	return { ok: true, value: fx };
}
