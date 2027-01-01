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
import { filterHoldingsByAccount, filterPerHoldingReturnsByAccount, holdingsEmptyMessage } from "./viewAccounts";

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
	accountTabs: HTMLElement;
	livePricesNote: HTMLElement;
	pricesUpdated: HTMLElement;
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
	tradeForm: HTMLFormElement;
	tradeSymbol: HTMLInputElement;
	tradeSharesInput: HTMLInputElement;
	tradePriceInput: HTMLInputElement;
	tradeCurrency: HTMLSelectElement;
	tradeAccount: HTMLSelectElement;
	tradeBuyFields: HTMLElement;
	tradeSubmit: HTMLButtonElement;
	pricesDiv: HTMLElement;
	fxRateInput: HTMLInputElement;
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
	| "tradeForm"
	| "tradeSymbol"
	| "tradeSharesInput"
	| "tradePriceInput"
	| "tradeCurrency"
	| "tradeAccount"
	| "tradeBuyFields"
	| "tradeSubmit"
	| "tabBuy"
	| "tabSell"
> {
	return {
		tradeForm: requireElement(document, "trade-form") as HTMLFormElement,
		tradeSymbol: asInput(document, "trade-symbol"),
		tradeSharesInput: asInput(document, "trade-shares"),
		tradePriceInput: asInput(document, "trade-price"),
		tradeCurrency: requireElement(document, "trade-currency") as HTMLSelectElement,
		tradeAccount: requireElement(document, "trade-account") as HTMLSelectElement,
		tradeBuyFields: requireElement(document, "trade-buy-fields"),
		tradeSubmit: asButton(document, "trade-submit"),
		tabBuy: asButton(document, "tab-buy"),
		tabSell: asButton(document, "tab-sell"),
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
		accountTabs: requireElement(document, "account-tabs"),
		livePricesNote: requireElement(document, "live-prices-note"),
		pricesUpdated: requireElement(document, "prices-updated"),
		overview: requireElement(document, "overview"),
		holdingsList: requireElement(document, "holdings"),
		holdingsEmptyHint: requireElement(document, "holdings-empty-hint"),
		pricesDiv: requireElement(document, "prices"),
		fxRateInput: asInput(document, "fx-rate"),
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
		el.heroTotalReturn.textContent = "Enter manual prices below or wait for live quotes.";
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
	} else {
		el.heroTotalReturn.textContent = "—";
		el.heroTotalReturn.className = "hero-return muted";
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
	accountFilter?: Account,
): void {
	const scopedHoldings = filterHoldingsByAccount(holdings, accountFilter);
	const groupByAccount = accountFilter === undefined;
	const metricsMap: Record<string, HoldingMetrics> = buildHoldingMetricsMap(holdings, metrics);
	el.holdingsList.innerHTML = holdingsListHtml(scopedHoldings, metricsMap, fxRate, groupByAccount);
	const showEmpty = scopedHoldings.length === 0;
	el.holdingsEmptyHint.hidden = !showEmpty;
	if (showEmpty) {
		el.holdingsEmptyHint.textContent = holdingsEmptyMessage(accountFilter);
	}
	refreshSummary(el, metrics);
	refreshAllocation(el, metrics);
	const perHolding =
		metrics.perHolding === undefined ? undefined : filterPerHoldingReturnsByAccount(metrics.perHolding, accountFilter);
	el.perHoldingList.innerHTML = perHolding === undefined ? "" : perHoldingReturnsHtml(perHolding);
	el.transactionsList.innerHTML = transactionsCardsHtml(transactions);
	el.transactionsEmpty.hidden = transactions.length > 0;
	setLegacyMetricParas(el, metrics);
}
