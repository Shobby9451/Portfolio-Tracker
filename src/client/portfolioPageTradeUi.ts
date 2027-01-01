import type { PortfolioElements } from "./portfolioDom";

export function selectAccountTab(el: PortfolioElements, tab: HTMLButtonElement): void {
	for (const button of el.accountTabs.querySelectorAll(".account-tab")) {
		const buttonEl = button as HTMLButtonElement;
		const selected = buttonEl === tab;
		buttonEl.classList.toggle("is-active", selected);
		buttonEl.setAttribute("aria-selected", String(selected));
	}
}

export function syncTradeAccountFromTab(el: PortfolioElements, accountFilter: string | undefined): void {
	if (accountFilter !== undefined) {
		el.tradeAccount.value = accountFilter;
	}
}

export function applyTradeMode(el: PortfolioElements, mode: "buy" | "sell"): void {
	const buyActive = mode === "buy";
	el.tabBuy.classList.toggle("is-active", buyActive);
	el.tabSell.classList.toggle("is-active", !buyActive);
	el.tabBuy.setAttribute("aria-selected", String(buyActive));
	el.tabSell.setAttribute("aria-selected", String(!buyActive));
	el.tradeBuyFields.hidden = !buyActive;
	el.tradePriceInput.required = buyActive;
	el.tradeSubmit.textContent = buyActive ? "Buy shares" : "Sell shares";
}
