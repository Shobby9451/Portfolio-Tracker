import type { HistoryRange } from "../historyRange";
import type { PortfolioHistoryData } from "./historyApi";
import type { HistoryElements } from "./historyDom";
import { refreshPortfolioHistory } from "./portfolioHistoryClient";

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
