import type { HistoryRange } from "../historyRange";
import type { Account, FetchLike } from "./apiTypes";
import { getPortfolioHistory, type PortfolioHistoryData } from "./historyApi";
import {
	type HistoryElements,
	renderHistoryData,
	renderHistoryEmpty,
	renderHistoryError,
	renderHistoryLoading,
} from "./historyDom";

export type HistoryHost = {
	fetchLike: FetchLike;
	history: HistoryElements;
	historySnapshot: PortfolioHistoryData | null;
	historyRange: HistoryRange;
	holdingsInScopeCount: number;
	readAccountFilter(): Account | undefined;
	setHistorySnapshot(snapshot: PortfolioHistoryData | null): void;
	setHistoryRange(range: HistoryRange): void;
	beginHistoryRefresh(): number;
	isCurrentHistoryRefresh(requestId: number): boolean;
};

function isEmptyScopeError(error: string): boolean {
	return error.includes("no holdings in selected scope");
}

export async function refreshPortfolioHistory(host: HistoryHost): Promise<void> {
	const requestId = host.beginHistoryRefresh();
	if (host.holdingsInScopeCount === 0) {
		host.setHistorySnapshot(null);
		renderHistoryEmpty(host.history, "No holdings in this account to chart.");
		return;
	}
	renderHistoryLoading(host.history);
	const result = await getPortfolioHistory(host.fetchLike, host.historyRange, host.readAccountFilter());
	if (host.isCurrentHistoryRefresh(requestId) === false) {
		return;
	}
	if (result.ok === false) {
		if (result.error.includes("no portfolio")) {
			host.setHistorySnapshot(null);
			renderHistoryEmpty(host.history);
			return;
		}
		if (isEmptyScopeError(result.error)) {
			host.setHistorySnapshot(null);
			renderHistoryEmpty(host.history, "No holdings in this account to chart.");
			return;
		}
		renderHistoryError(host.history, result.error);
		return;
	}
	host.setHistorySnapshot(result.value);
	host.setHistoryRange(result.value.range);
	renderHistoryData(host.history, result.value);
}
