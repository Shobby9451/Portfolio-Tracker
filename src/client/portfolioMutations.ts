import type { Result } from "../result";
import {
	type Account,
	buyShares,
	type Currency,
	createPortfolio,
	type FetchLike,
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
	setLivePricesNote(message: string | null): void;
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

export function livePricesNoteForPartial(errors: Record<string, string> | undefined): string | null {
	if (errors === undefined || Object.keys(errors).length === 0) {
		return null;
	}
	return "Live price unavailable for " + Object.keys(errors).join(", ") + "; enter manual prices for those symbols.";
}

export async function tryAutoFetchLivePrices(host: MutationHost): Promise<boolean> {
	if (host.holdings.length === 0) {
		host.setLivePricesNote(null);
		return false;
	}
	const quoted = await getLivePrices(
		host.fetchLike,
		host.holdings.map((holding) => holding.symbol),
	);
	if (quoted.ok === false || Object.keys(quoted.value.prices).length === 0) {
		host.setLivePricesNote("Live prices unavailable; showing manual prices.");
		return false;
	}
	applyPricesToInputs(host, quoted.value.prices);
	const fx = await getUsdCadRate(host.fetchLike);
	if (fx.ok === true) {
		host.el.fxRateInput.value = String(fx.value);
	}
	const partialNote = livePricesNoteForPartial(quoted.value.errors);
	host.setLivePricesNote(partialNote ?? null);
	return partialNote === null;
}

export async function recalculateDashboard(host: MutationHost, showErrors: boolean): Promise<void> {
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
		if (showErrors) {
			host.showMessage(prices.error);
		}
		return;
	}
	if (await loadDashboard(host, prices.value, showErrors, host.readFxRate(), host.readAccountFilter())) {
		host.clearMessage();
	}
}

export async function refreshDashboardAfterDataChange(host: MutationHost): Promise<void> {
	await tryAutoFetchLivePrices(host);
	await recalculateDashboard(host, false);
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
	await refreshDashboardAfterDataChange(host);
}

export async function createPortfolioAction(host: MutationHost): Promise<void> {
	const result = await createPortfolio(host.fetchLike);
	if (result.ok === false) {
		if (result.error.includes("already exists")) {
			host.clearMessage();
			await refreshHoldings(host);
			await refreshTransactions(host);
			host.renderOverview();
			await refreshDashboardAfterDataChange(host);
			return;
		}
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
	host.el.tradeForm.reset();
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
	host.el.tradeForm.reset();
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
