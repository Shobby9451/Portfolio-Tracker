import type { HistoryRange } from "../historyRange";
import { setHistoryRangeActive } from "./historyDom";
import type { HistoryHost } from "./portfolioHistoryClient";
import { refreshPortfolioHistory } from "./portfolioHistoryClient";

export type HistoryBindHost = HistoryHost;

export function bindHistoryEvents(host: HistoryBindHost): void {
	const group = host.history.rangeGroup;
	group.addEventListener("click", (event) => {
		const button = (event.target as HTMLElement | null)?.closest("[data-range]") as HTMLButtonElement | null;
		if (button === null) {
			return;
		}
		const range = button.dataset.range as HistoryRange | undefined;
		if (range === undefined) {
			return;
		}
		host.setHistoryRange(range);
		setHistoryRangeActive(host.history, range);
		void refreshPortfolioHistory(host);
	});
}
