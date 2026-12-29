import type { Result } from "../result";
import {
	type Account,
	buyShares,
	type Currency,
	createPortfolio,
	type FetchLike,
	getHolding,
	getHoldings,
	getLivePrices,
	getTransactions,
	getUsdCadRate,
	type HoldingData,
	type Prices,
	sellShares,
	type TransactionData,
} from "./api";
import {
	clearComputedDashboard,
	type DashboardMetrics,
	fetchDashboardFromApi,
	type PortfolioElements,
} from "./portfolioDom";
import { holdingHtml } from "./view";

export type MutationHost = {
	fetchLike: FetchLike;
	el: PortfolioElements;
	holdings: HoldingData[];
	transactions: TransactionData[];
	metrics: DashboardMetrics;
	selectedSymbol: string | null;
	selectedAccount: Account | null;
	setHoldings(holdings: HoldingData[]): void;
	setTransactions(transactions: TransactionData[]): void;
	setMetrics(metrics: DashboardMetrics): void;
	setSelectedHolding(symbol: string | null, account: Account | null): void;
	showMessage(text: string): void;
	clearMessage(): void;
	setPortfolioSectionsVisible(visible: boolean): void;
	syncPriceInputsPreserveValues(): void;
	renderOverview(): void;
	closeHoldingDetail(): void;
	overviewPriceInput(symbol: string): HTMLInputElement | null;
	readPrices(): Result<Prices, string>;
	readFxRate(): number | undefined;
	readAccountFilter(): Account | undefined;
};

export async function refreshHoldings(host: MutationHost): Promise<void> {
	const result = await getHoldings(host.fetchLike);
	if (result.ok === false) {
		if (result.error.includes("no portfolio")) {
			host.setPortfolioSectionsVisible(false);
			host.setHoldings([]);
			clearComputedDashboard(host.metrics);
			return;
		}
		host.showMessage(result.error);
		return;
	}
	host.setPortfolioSectionsVisible(true);
	host.setHoldings(result.value);
	host.syncPriceInputsPreserveValues();
	if (host.readPrices().ok === false) {
		clearComputedDashboard(host.metrics);
	}
}

export async function refreshTransactions(host: MutationHost): Promise<void> {
	const result = await getTransactions(host.fetchLike);
	if (result.ok === false) {
		if (result.error.includes("no portfolio")) {
			host.setTransactions([]);
			return;
		}
		host.showMessage(result.error);
		return;
	}
	host.setTransactions(result.value);
}

export async function afterPortfolioMutation(host: MutationHost): Promise<void> {
	await refreshHoldings(host);
	await refreshTransactions(host);
	host.renderOverview();
	if (host.holdings.length === 0) {
		clearComputedDashboard(host.metrics);
		host.renderOverview();
		return;
	}
	const prices = host.readPrices();
	if (prices.ok === false) {
		clearComputedDashboard(host.metrics);
		host.renderOverview();
		return;
	}
	await loadDashboard(host, prices.value, false, host.readFxRate(), host.readAccountFilter());
}

export async function createPortfolioAction(host: MutationHost): Promise<void> {
	const result = await createPortfolio(host.fetchLike);
	if (result.ok === false) {
		host.showMessage(result.error);
		return;
	}
	host.clearMessage();
	host.setMetrics({});
	await refreshHoldings(host);
	await refreshTransactions(host);
	host.renderOverview();
}

export async function buyAction(
	host: MutationHost,
	symbol: string,
	shares: number,
	price: number,
	currency: Currency,
	account: Account,
): Promise<void> {
	if (symbol === "" || Number.isNaN(shares) || Number.isNaN(price)) {
		host.showMessage("Enter a valid symbol, shares, and price.");
		return;
	}
	const result = await buyShares(host.fetchLike, symbol, shares, price, currency, account);
	if (result.ok === false) {
		host.showMessage(result.error);
		return;
	}
	host.clearMessage();
	host.el.buyForm.reset();
	await afterPortfolioMutation(host);
}

export async function sellAction(host: MutationHost, symbol: string, shares: number, account: Account): Promise<void> {
	if (symbol === "" || Number.isNaN(shares)) {
		host.showMessage("Enter a valid symbol and shares.");
		return;
	}
	const result = await sellShares(host.fetchLike, symbol, shares, account);
	if (result.ok === false) {
		host.showMessage(result.error);
		return;
	}
	host.clearMessage();
	host.el.sellForm.reset();
	if (host.selectedSymbol?.toLowerCase() === symbol.toLowerCase() && host.selectedAccount === account) {
		const stillHeld = result.value.some(
			(h) => h.symbol.toLowerCase() === symbol.toLowerCase() && h.account === account,
		);
		if (!stillHeld) {
			host.closeHoldingDetail();
		}
	}
	await afterPortfolioMutation(host);
}

export async function lookupAction(host: MutationHost, symbol: string): Promise<void> {
	if (symbol === "") {
		host.showMessage("Enter a symbol to look up.");
		return;
	}
	const result = await getHolding(host.fetchLike, symbol);
	if (result.ok === false) {
		host.showMessage(result.error);
		host.el.lookupResult.textContent = "";
		return;
	}
	host.clearMessage();
	host.el.lookupResult.textContent = holdingHtml(result.value);
}

export function applyPricesToInputs(host: MutationHost, prices: Prices): void {
	for (const input of host.el.pricesDiv.querySelectorAll("input[data-symbol]")) {
		const el = input as HTMLInputElement;
		const symbol = el.dataset.symbol;
		if (symbol === undefined) {
			continue;
		}
		const price = prices[symbol.toUpperCase()] ?? prices[symbol];
		if (price !== undefined) {
			el.value = String(price);
		}
	}
	if (host.selectedSymbol !== null) {
		const detail = host.el.detailPricesSlot.querySelector("input[data-symbol]") as HTMLInputElement | null;
		const main = host.overviewPriceInput(host.selectedSymbol);
		if (detail !== null && main !== null) {
			detail.value = main.value;
		}
	}
}

export async function fetchLivePricesAction(host: MutationHost): Promise<void> {
	if (host.holdings.length === 0) {
		host.showMessage("Add holdings before fetching live prices.");
		return;
	}
	const quoted = await getLivePrices(
		host.fetchLike,
		host.holdings.map((holding) => holding.symbol),
	);
	if (quoted.ok === false) {
		host.showMessage(quoted.error);
		return;
	}
	applyPricesToInputs(host, quoted.value);
	const fx = await getUsdCadRate(host.fetchLike);
	if (fx.ok === true) {
		host.el.fxRateInput.value = String(fx.value);
	}
	host.clearMessage();
	await refreshValuesAction(host);
}

export async function refreshValuesAction(host: MutationHost): Promise<void> {
	if (host.holdings.length === 0) {
		clearComputedDashboard(host.metrics);
		host.renderOverview();
		host.clearMessage();
		return;
	}
	const prices = host.readPrices();
	if (prices.ok === false) {
		clearComputedDashboard(host.metrics);
		host.renderOverview();
		host.showMessage(prices.error);
		return;
	}
	if (await loadDashboard(host, prices.value, true, host.readFxRate(), host.readAccountFilter())) {
		host.clearMessage();
	}
}

export async function loadDashboard(
	host: MutationHost,
	prices: Prices,
	showErrors: boolean,
	fxRate?: number,
	account?: Account,
): Promise<boolean> {
	host.metrics.prices = prices;
	const loaded = await fetchDashboardFromApi(host.fetchLike, prices, fxRate, account);
	if (loaded.ok === false) {
		if (showErrors) {
			host.showMessage(loaded.error);
		}
		clearComputedDashboard(host.metrics);
		host.metrics.prices = prices;
		host.renderOverview();
		return false;
	}
	host.setMetrics(loaded.value);
	host.renderOverview();
	return true;
}
