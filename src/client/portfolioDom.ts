import { requireElement } from "../dom";
import type { Result } from "../result";
import type { Account, HoldingData, HoldingReturn, PerHoldingReturnData, Prices, TransactionData } from "./api";
import { type FetchLike, getPerHoldingReturns, getPortfolioReturns, getTotalValue, getWeights } from "./api";
import {
	allocationParts,
	buildHoldingMetricsMap,
	formatReturnLine,
	type HoldingMetrics,
	holdingsListHtml,
	largestHolding,
	moneyCad,
	perHoldingReturnsHtml,
	returnsHtml,
	returnTone,
	transactionsCardsHtml,
	valueHtml,
	weightsHtml,
} from "./view";

export type DashboardMetrics = {
	prices?: Prices;
	totalValue?: number;
	portfolioReturn?: HoldingReturn;
	weights?: Record<string, number>;
	perHolding?: PerHoldingReturnData[];
};

export function clearComputedDashboard(metrics: DashboardMetrics): void {
	metrics.totalValue = undefined;
	metrics.weights = undefined;
	metrics.portfolioReturn = undefined;
	metrics.perHolding = undefined;
}

export async function fetchDashboardFromApi(
	fetchLike: FetchLike,
	prices: Prices,
	fxRate?: number,
	account?: Account,
): Promise<Result<DashboardMetrics, string>> {
	const value = await getTotalValue(fetchLike, prices, fxRate, account);
	if (value.ok === false) {
		return value;
	}
	const weights = await getWeights(fetchLike, prices, fxRate, account);
	if (weights.ok === false) {
		return weights;
	}
	const portfolioReturn = await getPortfolioReturns(fetchLike, prices, fxRate, account);
	if (portfolioReturn.ok === false) {
		return portfolioReturn;
	}
	const perHolding = await getPerHoldingReturns(fetchLike, prices);
	if (perHolding.ok === false) {
		return perHolding;
	}
	return {
		ok: true,
		value: {
			prices,
			totalValue: value.value,
			weights: weights.value,
			portfolioReturn: portfolioReturn.value,
			perHolding: perHolding.value,
		},
	};
}

export type PortfolioElements = {
	message: HTMLElement;
	createButton: HTMLButtonElement;
	onboarding: HTMLElement;
	overview: HTMLElement;
	detailView: HTMLElement;
	detailBack: HTMLButtonElement;
	detailSymbol: HTMLElement;
	detailSubtitle: HTMLElement;
	detailStats: HTMLElement;
	detailTransactions: HTMLElement;
	detailTransactionsEmpty: HTMLElement;
	detailPricesSlot: HTMLElement;
	holdingsList: HTMLElement;
	holdingsEmptyHint: HTMLElement;
	lookupSymbol: HTMLInputElement;
	lookupButton: HTMLButtonElement;
	lookupResult: HTMLElement;
	buyForm: HTMLFormElement;
	buySymbol: HTMLInputElement;
	buySharesInput: HTMLInputElement;
	buyPriceInput: HTMLInputElement;
	buyCurrency: HTMLSelectElement;
	buyAccount: HTMLSelectElement;
	sellForm: HTMLFormElement;
	sellAccount: HTMLSelectElement;
	accountFilter: HTMLSelectElement;
	sellSymbol: HTMLInputElement;
	sellSharesInput: HTMLInputElement;
	pricesDiv: HTMLElement;
	fxRateInput: HTMLInputElement;
	fetchLiveButton: HTMLButtonElement;
	refreshButton: HTMLButtonElement;
	heroTotalValue: HTMLElement;
	heroTotalReturn: HTMLElement;
	cardTotalValue: HTMLElement;
	cardTotalReturn: HTMLElement;
	cardConcentration: HTMLElement;
	cardConcentrationHint: HTMLElement;
	allocationChart: HTMLElement;
	allocationLegend: HTMLElement;
	allocationEmpty: HTMLElement;
	valuePara: HTMLElement;
	weightsPara: HTMLElement;
	returnsPara: HTMLElement;
	perHoldingList: HTMLElement;
	transactionsList: HTMLElement;
	transactionsEmpty: HTMLElement;
	tabBuy: HTMLButtonElement;
	tabSell: HTMLButtonElement;
	panelBuy: HTMLElement;
	panelSell: HTMLElement;
};

function asButton(document: Document, id: string): HTMLButtonElement {
	return requireElement(document, id) as HTMLButtonElement;
}

function asInput(document: Document, id: string): HTMLInputElement {
	return requireElement(document, id) as HTMLInputElement;
}

function queryTradeElements(
	document: Document,
): Pick<
	PortfolioElements,
	| "buyForm"
	| "buySymbol"
	| "buySharesInput"
	| "buyPriceInput"
	| "buyCurrency"
	| "buyAccount"
	| "sellForm"
	| "sellSymbol"
	| "sellAccount"
	| "sellSharesInput"
	| "tabBuy"
	| "tabSell"
	| "panelBuy"
	| "panelSell"
> {
	return {
		buyForm: requireElement(document, "buy-form") as HTMLFormElement,
		buySymbol: asInput(document, "buy-symbol"),
		buySharesInput: asInput(document, "buy-shares"),
		buyPriceInput: asInput(document, "buy-price"),
		buyCurrency: requireElement(document, "buy-currency") as HTMLSelectElement,
		buyAccount: requireElement(document, "buy-account") as HTMLSelectElement,
		sellForm: requireElement(document, "sell-form") as HTMLFormElement,
		sellSymbol: asInput(document, "sell-symbol"),
		sellAccount: requireElement(document, "sell-account") as HTMLSelectElement,
		sellSharesInput: asInput(document, "sell-shares"),
		tabBuy: asButton(document, "tab-buy"),
		tabSell: asButton(document, "tab-sell"),
		panelBuy: requireElement(document, "panel-buy"),
		panelSell: requireElement(document, "panel-sell"),
	};
}

function queryDetailElements(
	document: Document,
): Pick<
	PortfolioElements,
	| "detailView"
	| "detailBack"
	| "detailSymbol"
	| "detailSubtitle"
	| "detailStats"
	| "detailTransactions"
	| "detailTransactionsEmpty"
	| "detailPricesSlot"
> {
	return {
		detailView: requireElement(document, "holding-detail"),
		detailBack: asButton(document, "detail-back"),
		detailSymbol: requireElement(document, "detail-symbol"),
		detailSubtitle: requireElement(document, "detail-subtitle"),
		detailStats: requireElement(document, "detail-stats"),
		detailTransactions: requireElement(document, "detail-transactions"),
		detailTransactionsEmpty: requireElement(document, "detail-transactions-empty"),
		detailPricesSlot: requireElement(document, "detail-prices-slot"),
	};
}

function queryOverviewElements(
	document: Document,
): Omit<PortfolioElements, keyof ReturnType<typeof queryTradeElements> | keyof ReturnType<typeof queryDetailElements>> {
	return {
		message: requireElement(document, "message"),
		createButton: asButton(document, "create-portfolio"),
		onboarding: requireElement(document, "onboarding"),
		overview: requireElement(document, "overview"),
		holdingsList: requireElement(document, "holdings"),
		holdingsEmptyHint: requireElement(document, "holdings-empty-hint"),
		lookupSymbol: asInput(document, "lookup-symbol"),
		lookupButton: asButton(document, "lookup-holding"),
		lookupResult: requireElement(document, "lookup-result"),
		pricesDiv: requireElement(document, "prices"),
		fxRateInput: asInput(document, "fx-rate"),
		fetchLiveButton: asButton(document, "fetch-live-prices"),
		refreshButton: asButton(document, "refresh-values"),
		accountFilter: requireElement(document, "account-filter") as HTMLSelectElement,
		heroTotalValue: requireElement(document, "hero-total-value"),
		heroTotalReturn: requireElement(document, "hero-total-return"),
		cardTotalValue: requireElement(document, "card-total-value"),
		cardTotalReturn: requireElement(document, "card-total-return"),
		cardConcentration: requireElement(document, "card-concentration"),
		cardConcentrationHint: requireElement(document, "card-concentration-hint"),
		allocationChart: requireElement(document, "allocation-chart"),
		allocationLegend: requireElement(document, "allocation-legend"),
		allocationEmpty: requireElement(document, "allocation-empty"),
		valuePara: requireElement(document, "value"),
		weightsPara: requireElement(document, "weights"),
		returnsPara: requireElement(document, "returns"),
		perHoldingList: requireElement(document, "per-holding-returns"),
		transactionsList: requireElement(document, "transactions"),
		transactionsEmpty: requireElement(document, "transactions-empty"),
	};
}

export function queryPortfolioElements(document: Document): PortfolioElements {
	return {
		...queryOverviewElements(document),
		...queryDetailElements(document),
		...queryTradeElements(document),
	};
}

function refreshSummary(el: PortfolioElements, metrics: DashboardMetrics): void {
	if (metrics.totalValue === undefined) {
		el.heroTotalValue.textContent = "—";
		el.heroTotalReturn.textContent = "Enter prices or fetch live prices, then refresh values.";
		el.heroTotalReturn.className = "hero-return muted";
		el.cardTotalValue.textContent = "—";
		el.cardTotalReturn.textContent = "—";
		el.cardTotalReturn.className = "summary-value";
		el.cardConcentration.textContent = "—";
		el.cardConcentrationHint.textContent = "";
		return;
	}
	const total = metrics.totalValue;
	el.heroTotalValue.textContent = moneyCad(total);
	el.cardTotalValue.textContent = moneyCad(total);
	if (metrics.portfolioReturn !== undefined) {
		const ret = metrics.portfolioReturn;
		const line = formatReturnLine(ret);
		el.heroTotalReturn.textContent = line;
		el.heroTotalReturn.className = "hero-return " + returnTone(ret.dollarReturn);
		el.cardTotalReturn.textContent = line;
		el.cardTotalReturn.className = "summary-value " + returnTone(ret.dollarReturn);
	}
	if (metrics.weights !== undefined) {
		const top = largestHolding(metrics.weights);
		if (top !== undefined) {
			el.cardConcentration.textContent = top.symbol;
			el.cardConcentrationHint.textContent = (top.weight * 100).toFixed(1) + "% of portfolio value";
		} else {
			el.cardConcentration.textContent = "—";
			el.cardConcentrationHint.textContent = "";
		}
	}
}

function setLegacyMetricParas(el: PortfolioElements, metrics: DashboardMetrics): void {
	el.valuePara.textContent = metrics.totalValue === undefined ? "" : valueHtml(metrics.totalValue);
	el.weightsPara.textContent = metrics.weights === undefined ? "" : weightsHtml(metrics.weights);
	el.returnsPara.textContent = metrics.portfolioReturn === undefined ? "" : returnsHtml(metrics.portfolioReturn);
}

function refreshAllocation(el: PortfolioElements, metrics: DashboardMetrics): void {
	if (metrics.weights === undefined || Object.keys(metrics.weights).length === 0) {
		el.allocationChart.removeAttribute("style");
		el.allocationLegend.innerHTML = "";
		el.allocationEmpty.hidden = false;
		return;
	}
	const parts = allocationParts(metrics.weights);
	el.allocationChart.setAttribute("style", parts.style);
	el.allocationLegend.innerHTML = parts.legendHtml;
	el.allocationEmpty.hidden = true;
}

export function refreshPortfolioDom(
	el: PortfolioElements,
	holdings: HoldingData[],
	transactions: TransactionData[],
	metrics: DashboardMetrics,
	fxRate?: number,
): void {
	const metricsMap: Record<string, HoldingMetrics> = buildHoldingMetricsMap(holdings, metrics);
	el.holdingsList.innerHTML = holdingsListHtml(holdings, metricsMap, fxRate);
	el.holdingsEmptyHint.hidden = holdings.length > 0;
	refreshSummary(el, metrics);
	refreshAllocation(el, metrics);
	el.perHoldingList.innerHTML = metrics.perHolding === undefined ? "" : perHoldingReturnsHtml(metrics.perHolding);
	el.transactionsList.innerHTML = transactionsCardsHtml(transactions);
	el.transactionsEmpty.hidden = transactions.length > 0;
	setLegacyMetricParas(el, metrics);
}
