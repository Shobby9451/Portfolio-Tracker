import type { Account } from "./api";
import { holdingPositionKey } from "./api";
import type { MutationHost } from "./portfolioMutations";
import { recalculateDashboard } from "./portfolioMutations";
import {
	accountLabel,
	buildHoldingMetricsMap,
	holdingDetailStatsHtml,
	money,
	priceFieldHtml,
	transactionsForSymbolHtml,
} from "./view";

export type HoldingDetailHost = MutationHost & {
	unbindDetailPriceInput(): void;
	setDetailPriceUnbind(unbind: () => void): void;
};

export function onHoldingsClick(page: HoldingDetailHost, event: Event): void {
	const row = (event.target as HTMLElement | null)?.closest("[data-symbol]");
	const symbol = row?.getAttribute("data-symbol");
	const account = row?.getAttribute("data-account") as Account | null;
	if (symbol === null || symbol === undefined || account === null) {
		return;
	}
	openHoldingDetail(page, symbol, account);
}

export function openHoldingDetail(page: HoldingDetailHost, symbol: string, account: Account): void {
	page.setSelectedHolding(symbol, account);
	page.el.overview.hidden = true;
	page.el.detailView.hidden = false;
	renderHoldingDetail(page, symbol, account);
	renderDetailPriceInput(page, symbol);
	page.el.detailBack.focus();
}

export function renderHoldingDetail(page: HoldingDetailHost, symbol: string, account: Account): void {
	const holding = page.holdings.find((h) => h.symbol.toLowerCase() === symbol.toLowerCase() && h.account === account);
	if (holding === undefined) {
		page.closeHoldingDetail();
		return;
	}
	page.el.detailSymbol.textContent = `${holding.symbol} · ${accountLabel(holding.account)}`;
	page.el.detailSubtitle.textContent = `${holding.shares} shares at ${money(holding.avgCostPerShare)} ${holding.currency} average cost`;
	const key = holdingPositionKey(holding.symbol, holding.account);
	const metrics = buildHoldingMetricsMap(page.holdings, page.metrics)[key];
	page.el.detailStats.innerHTML = holdingDetailStatsHtml(holding, metrics);
	const txHtml = transactionsForSymbolHtml(page.transactions, holding.symbol, holding.account);
	page.el.detailTransactions.innerHTML = txHtml;
	page.el.detailTransactionsEmpty.hidden = txHtml !== "";
}

export function renderDetailPriceInput(page: HoldingDetailHost, symbol: string): void {
	page.unbindDetailPriceInput();
	const holding = page.holdings.find((h) => h.symbol.toLowerCase() === symbol.toLowerCase());
	if (holding === undefined) {
		page.el.detailPricesSlot.innerHTML = "";
		return;
	}
	page.el.detailPricesSlot.innerHTML = "<h3>Current price</h3>" + priceFieldHtml(holding);
	const detailInput = page.el.detailPricesSlot.querySelector("input[data-symbol]") as HTMLInputElement | null;
	const mainInput = page.overviewPriceInput(symbol);
	if (detailInput === null || mainInput === null) {
		return;
	}
	detailInput.value = mainInput.value;
	bindDetailPriceRecalc(page, detailInput, mainInput);
}

function bindDetailPriceRecalc(
	page: HoldingDetailHost,
	detailInput: HTMLInputElement,
	mainInput: HTMLInputElement,
): void {
	const onDetailInput = (): void => {
		const symbol = detailInput.dataset.symbol;
		if (symbol !== undefined) {
			page.markManualPrice(symbol);
		}
		mainInput.value = detailInput.value;
		void recalculateDashboard(page, false);
	};
	detailInput.addEventListener("input", onDetailInput);
	page.setDetailPriceUnbind((): void => {
		detailInput.removeEventListener("input", onDetailInput);
	});
}
