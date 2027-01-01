import type { Account, Currency } from "./api";
import type { PortfolioElements } from "./portfolioDom";
import {
	buyAction,
	createPortfolioAction,
	type MutationHost,
	recalculateDashboard,
	sellAction,
} from "./portfolioMutations";

export type PortfolioPageHost = MutationHost & {
	el: PortfolioElements;
	getTradeMode(): "buy" | "sell";
	selectAccountTab(tab: HTMLButtonElement): void;
	syncTradeAccountFromTab(): void;
	setTradeMode(mode: "buy" | "sell"): void;
	onHoldingsClick(event: Event): void;
	closeHoldingDetail(): void;
	refreshPortfolioHistory(): Promise<void>;
};

export function bindPortfolioPageEvents(page: PortfolioPageHost): void {
	const el = page.el;
	el.createButton.addEventListener("click", () => void createPortfolioAction(page));
	el.tradeForm.addEventListener("submit", (event) => {
		event.preventDefault();
		onTradeSubmit(page);
	});
	el.accountTabs.addEventListener("click", (event) => {
		const tab = (event.target as HTMLElement | null)?.closest(".account-tab") as HTMLButtonElement | null;
		if (tab === null) {
			return;
		}
		page.selectAccountTab(tab);
		page.syncTradeAccountFromTab();
		void recalculateDashboard(page, false);
		void page.refreshPortfolioHistory();
	});
	el.fxRateInput.addEventListener("input", () => {
		page.markManualFxRate();
		void recalculateDashboard(page, false);
	});
	el.pricesDiv.addEventListener("input", (event) => {
		const input = event.target as HTMLInputElement;
		const symbol = input.dataset.symbol;
		if (symbol !== undefined) {
			page.markManualPrice(symbol);
		}
		void recalculateDashboard(page, false);
	});
	el.detailBack.addEventListener("click", () => page.closeHoldingDetail());
	el.holdingsList.addEventListener("click", (event) => page.onHoldingsClick(event));
	el.tabBuy.addEventListener("click", () => page.setTradeMode("buy"));
	el.tabSell.addEventListener("click", () => page.setTradeMode("sell"));
}

function onTradeSubmit(page: PortfolioPageHost): void {
	const account = page.el.tradeAccount.value;
	if (account !== "TFSA" && account !== "FHSA" && account !== "NON_REGISTERED") {
		page.showMessage('Account must be "TFSA", "FHSA", or "NON_REGISTERED".');
		return;
	}
	const symbol = page.el.tradeSymbol.value.trim();
	const shares = Number(page.el.tradeSharesInput.value);
	if (page.getTradeMode() === "buy") {
		const currency = page.el.tradeCurrency.value;
		if (currency !== "CAD" && currency !== "USD") {
			page.showMessage('Currency must be "CAD" or "USD".');
			return;
		}
		void buyAction(
			page,
			symbol,
			shares,
			Number(page.el.tradePriceInput.value),
			currency as Currency,
			account as Account,
		);
		return;
	}
	void sellAction(page, symbol, shares, account as Account);
}
