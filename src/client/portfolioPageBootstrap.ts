import { getUsdCadRate } from "./api";
import type { FetchLike } from "./apiTypes";
import type { PortfolioElements } from "./portfolioDom";
import {
	type MutationHost,
	refreshDashboardAfterDataChange,
	refreshHoldings,
	refreshTransactions,
} from "./portfolioMutations";

export type PortfolioPageLifecycle = MutationHost & {
	fetchLike: FetchLike;
	el: PortfolioElements;
	refreshContributionRoom(): Promise<void>;
	refreshPortfolioHistory(): Promise<void>;
	syncTradeAccountFromTab(): void;
	renderOverview(): void;
};

export async function refreshAllOnPortfolioPage(page: PortfolioPageLifecycle): Promise<void> {
	await refreshHoldings(page);
	await refreshTransactions(page);
	await page.refreshContributionRoom();
	await page.refreshPortfolioHistory();
	page.syncTradeAccountFromTab();
	page.renderOverview();
}

export async function startPortfolioPage(page: PortfolioPageLifecycle): Promise<void> {
	await refreshAllOnPortfolioPage(page);
	await tryPrefillFxOnPortfolioPage(page);
	await refreshDashboardAfterDataChange(page);
}

async function tryPrefillFxOnPortfolioPage(page: PortfolioPageLifecycle): Promise<void> {
	if (page.el.fxRateInput.value.trim() !== "") {
		return;
	}
	const rate = await getUsdCadRate(page.fetchLike);
	if (rate.ok === true) {
		page.el.fxRateInput.value = String(rate.value);
	}
}
