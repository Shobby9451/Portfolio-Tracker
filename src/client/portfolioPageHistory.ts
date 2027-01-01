import type { HistoryRange } from "../historyRange";
import type { HoldingData } from "./api";
import type { Account } from "./apiTypes";
import type { PortfolioHistoryData } from "./historyApi";
import type { HistoryElements } from "./historyDom";
import { refreshPortfolioHistory } from "./portfolioHistoryClient";
import { filterHoldingsByAccount } from "./viewAccounts";

const refreshSeq = new WeakMap<object, number>();

export type HistoryPageSlice = {
	history: HistoryElements;
	historySnapshot: PortfolioHistoryData | null;
	historyRange: HistoryRange;
	setHistorySnapshot(snapshot: PortfolioHistoryData | null): void;
	setHistoryRange(range: HistoryRange): void;
};

export function setHistorySnapshotState(host: HistoryPageSlice, snapshot: PortfolioHistoryData | null): void {
	host.historySnapshot = snapshot;
}

export function setHistoryRangeState(host: HistoryPageSlice, range: HistoryRange): void {
	host.historyRange = range;
}

export function reloadPortfolioHistory(host: HistoryPageSlice): Promise<void> {
	return refreshPortfolioHistory(host as Parameters<typeof refreshPortfolioHistory>[0]);
}

export function holdingsInHistoryScope(holdings: HoldingData[], account?: Account): number {
	return filterHoldingsByAccount(holdings, account).length;
}

export function beginHistoryRefreshFor(host: object): number {
	const next = (refreshSeq.get(host) ?? 0) + 1;
	refreshSeq.set(host, next);
	return next;
}

export function isHistoryRefreshCurrentFor(host: object, requestId: number): boolean {
	return refreshSeq.get(host) === requestId;
}
