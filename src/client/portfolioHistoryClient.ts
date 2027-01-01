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
	holdingsCount: number;
	readAccountFilter(): Account | undefined;
	setHistorySnapshot(snapshot: PortfolioHistoryData | null): void;
	setHistoryRange(range: HistoryRange): void;
};

export async function refreshPortfolioHistory(host: HistoryHost): Promise<void> {
	if (host.holdingsCount === 0) {
		host.setHistorySnapshot(null);
		renderHistoryEmpty(host.history);
		return;
	}
	renderHistoryLoading(host.history);
	const result = await getPortfolioHistory(host.fetchLike, host.historyRange, host.readAccountFilter());
	if (result.ok === false) {
		if (result.error.includes("no portfolio")) {
			host.setHistorySnapshot(null);
			renderHistoryEmpty(host.history);
			return;
		}
		renderHistoryError(host.history, result.error);
		return;
	}
	host.setHistorySnapshot(result.value);
	host.setHistoryRange(result.value.range);
	renderHistoryData(host.history, result.value);
}
