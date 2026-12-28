import {
	buyShares,
	createPortfolio,
	type FetchLike,
	getHolding,
	getHoldings,
	getLivePrices,
	getPerHoldingReturns,
	getPortfolioReturns,
	getTotalValue,
	getTransactions,
	getWeights,
	type HoldingData,
	type HoldingReturn,
	type Prices,
	sellShares,
	type TransactionData,
} from "./client/api";
import {
	allocationParts,
	formatReturnLine,
	type HoldingMetrics,
	holdingDetailStatsHtml,
	holdingHtml,
	holdingsListHtml,
	largestHolding,
	money,
	perHoldingReturnsHtml,
	pricesHtml,
	returnsHtml,
	transactionsCardsHtml,
	transactionsForSymbolHtml,
	valueHtml,
	weightsHtml,
} from "./client/view";
import { requireElement } from "./dom";
import type { Result } from "./result";

type DashboardMetrics = {
	prices?: Prices;
	totalValue?: number;
	portfolioReturn?: HoldingReturn;
	weights?: Record<string, number>;
	perHolding?: Record<string, HoldingReturn>;
};

export class PortfolioPage {
	private readonly fetchLike: FetchLike;
	private readonly message: HTMLElement;
	private readonly createButton: HTMLButtonElement;
	private readonly onboarding: HTMLElement;
	private readonly overview: HTMLElement;
	private readonly detailView: HTMLElement;
	private readonly detailBack: HTMLButtonElement;
	private readonly detailSymbol: HTMLElement;
	private readonly detailSubtitle: HTMLElement;
	private readonly detailStats: HTMLElement;
	private readonly detailTransactions: HTMLElement;
	private readonly detailTransactionsEmpty: HTMLElement;
	private readonly detailPricesSlot: HTMLElement;
	private readonly holdingsSection: HTMLElement;
	private readonly holdingsList: HTMLElement;
	private readonly holdingsEmptyHint: HTMLElement;
	private readonly lookupSymbol: HTMLInputElement;
	private readonly lookupButton: HTMLButtonElement;
	private readonly lookupResult: HTMLElement;
	private readonly buyForm: HTMLFormElement;
	private readonly buySymbol: HTMLInputElement;
	private readonly buySharesInput: HTMLInputElement;
	private readonly buyPriceInput: HTMLInputElement;
	private readonly sellForm: HTMLFormElement;
	private readonly sellSymbol: HTMLInputElement;
	private readonly sellSharesInput: HTMLInputElement;
	private readonly pricesDiv: HTMLElement;
	private readonly fetchLiveButton: HTMLButtonElement;
	private readonly refreshButton: HTMLButtonElement;
	private readonly heroSection: HTMLElement;
	private readonly heroTotalValue: HTMLElement;
	private readonly heroTotalReturn: HTMLElement;
	private readonly summaryCards: HTMLElement;
	private readonly cardTotalValue: HTMLElement;
	private readonly cardTotalReturn: HTMLElement;
	private readonly cardConcentration: HTMLElement;
	private readonly cardConcentrationHint: HTMLElement;
	private readonly allocationSection: HTMLElement;
	private readonly allocationChart: HTMLElement;
	private readonly allocationLegend: HTMLElement;
	private readonly allocationEmpty: HTMLElement;
	private readonly valuePara: HTMLElement;
	private readonly weightsPara: HTMLElement;
	private readonly returnsPara: HTMLElement;
	private readonly perHoldingList: HTMLElement;
	private readonly transactionsList: HTMLElement;
	private readonly transactionsEmpty: HTMLElement;
	private readonly tabBuy: HTMLButtonElement;
	private readonly tabSell: HTMLButtonElement;
	private readonly panelBuy: HTMLElement;
	private readonly panelSell: HTMLElement;

	private holdings: HoldingData[] = [];
	private transactions: TransactionData[] = [];
	private metrics: DashboardMetrics = {};
	private selectedSymbol: string | null = null;

	public constructor(document: Document, fetchLike: FetchLike) {
		this.fetchLike = fetchLike;
		this.message = requireElement(document, "message");
		this.createButton = requireElement(document, "create-portfolio") as HTMLButtonElement;
		this.onboarding = requireElement(document, "onboarding");
		this.overview = requireElement(document, "overview");
		this.detailView = requireElement(document, "holding-detail");
		this.detailBack = requireElement(document, "detail-back") as HTMLButtonElement;
		this.detailSymbol = requireElement(document, "detail-symbol");
		this.detailSubtitle = requireElement(document, "detail-subtitle");
		this.detailStats = requireElement(document, "detail-stats");
		this.detailTransactions = requireElement(document, "detail-transactions");
		this.detailTransactionsEmpty = requireElement(document, "detail-transactions-empty");
		this.detailPricesSlot = requireElement(document, "detail-prices-slot");
		this.holdingsSection = requireElement(document, "holdings-section");
		this.holdingsList = requireElement(document, "holdings");
		this.holdingsEmptyHint = requireElement(document, "holdings-empty-hint");
		this.lookupSymbol = requireElement(document, "lookup-symbol") as HTMLInputElement;
		this.lookupButton = requireElement(document, "lookup-holding") as HTMLButtonElement;
		this.lookupResult = requireElement(document, "lookup-result");
		this.buyForm = requireElement(document, "buy-form") as HTMLFormElement;
		this.buySymbol = requireElement(document, "buy-symbol") as HTMLInputElement;
		this.buySharesInput = requireElement(document, "buy-shares") as HTMLInputElement;
		this.buyPriceInput = requireElement(document, "buy-price") as HTMLInputElement;
		this.sellForm = requireElement(document, "sell-form") as HTMLFormElement;
		this.sellSymbol = requireElement(document, "sell-symbol") as HTMLInputElement;
		this.sellSharesInput = requireElement(document, "sell-shares") as HTMLInputElement;
		this.pricesDiv = requireElement(document, "prices");
		this.fetchLiveButton = requireElement(document, "fetch-live-prices") as HTMLButtonElement;
		this.refreshButton = requireElement(document, "refresh-values") as HTMLButtonElement;
		this.heroSection = requireElement(document, "hero-summary");
		this.heroTotalValue = requireElement(document, "hero-total-value");
		this.heroTotalReturn = requireElement(document, "hero-total-return");
		this.summaryCards = requireElement(document, "summary-cards");
		this.cardTotalValue = requireElement(document, "card-total-value");
		this.cardTotalReturn = requireElement(document, "card-total-return");
		this.cardConcentration = requireElement(document, "card-concentration");
		this.cardConcentrationHint = requireElement(document, "card-concentration-hint");
		this.allocationSection = requireElement(document, "allocation-section");
		this.allocationChart = requireElement(document, "allocation-chart");
		this.allocationLegend = requireElement(document, "allocation-legend");
		this.allocationEmpty = requireElement(document, "allocation-empty");
		this.valuePara = requireElement(document, "value");
		this.weightsPara = requireElement(document, "weights");
		this.returnsPara = requireElement(document, "returns");
		this.perHoldingList = requireElement(document, "per-holding-returns");
		this.transactionsList = requireElement(document, "transactions");
		this.transactionsEmpty = requireElement(document, "transactions-empty");
		this.tabBuy = requireElement(document, "tab-buy") as HTMLButtonElement;
		this.tabSell = requireElement(document, "tab-sell") as HTMLButtonElement;
		this.panelBuy = requireElement(document, "panel-buy");
		this.panelSell = requireElement(document, "panel-sell");
	}

	public async start(): Promise<void> {
		this.createButton.addEventListener("click", () => void this.onCreatePortfolio());
		this.buyForm.addEventListener("submit", (event) => {
			event.preventDefault();
			void this.onBuy();
		});
		this.sellForm.addEventListener("submit", (event) => {
			event.preventDefault();
			void this.onSell();
		});
		this.lookupButton.addEventListener("click", () => void this.onLookup());
		this.fetchLiveButton.addEventListener("click", () => void this.onFetchLivePrices());
		this.refreshButton.addEventListener("click", () => void this.onRefreshValues());
		this.detailBack.addEventListener("click", () => this.closeHoldingDetail());
		this.holdingsList.addEventListener("click", (event) => this.onHoldingsClick(event));
		this.tabBuy.addEventListener("click", () => this.showTradeTab("buy"));
		this.tabSell.addEventListener("click", () => this.showTradeTab("sell"));
		await this.refreshAll();
	}

	private showTradeTab(tab: "buy" | "sell"): void {
		const buyActive = tab === "buy";
		this.tabBuy.classList.toggle("is-active", buyActive);
		this.tabSell.classList.toggle("is-active", !buyActive);
		this.tabBuy.setAttribute("aria-selected", String(buyActive));
		this.tabSell.setAttribute("aria-selected", String(!buyActive));
		this.panelBuy.hidden = !buyActive;
		this.panelSell.hidden = buyActive;
	}

	private showMessage(text: string): void {
		this.message.textContent = text;
	}

	private clearMessage(): void {
		this.message.textContent = "";
	}

	private setPortfolioSectionsVisible(visible: boolean): void {
		this.onboarding.hidden = visible;
		for (const id of [
			"hero-summary",
			"summary-cards",
			"holdings-section",
			"allocation-section",
			"lookup-section",
			"prices-section",
			"trade-section",
			"performance-section",
			"transactions-section",
		]) {
			const el = this.overview.querySelector("#" + id) as HTMLElement | null;
			if (el !== null) {
				el.hidden = !visible;
			}
		}
	}

	private metricsForHoldings(): Record<string, HoldingMetrics> {
		const map: Record<string, HoldingMetrics> = {};
		for (const holding of this.holdings) {
			const symbol = holding.symbol;
			const price = this.metrics.prices?.[symbol];
			const weight = this.metrics.weights?.[symbol];
			const returnData = this.metrics.perHolding?.[symbol];
			const entry: HoldingMetrics = {};
			if (price !== undefined) {
				entry.price = price;
				entry.marketValue = holding.shares * price;
			}
			if (weight !== undefined) {
				entry.weight = weight;
			}
			if (returnData !== undefined) {
				entry.returnData = returnData;
			}
			map[symbol] = entry;
		}
		return map;
	}

	private renderSummary(): void {
		const hasValue = this.metrics.totalValue !== undefined;
		if (!hasValue) {
			this.heroTotalValue.textContent = this.holdings.length === 0 ? "—" : "—";
			this.heroTotalReturn.textContent = "Enter prices or fetch live prices, then refresh values.";
			this.heroTotalReturn.className = "hero-return muted";
			this.cardTotalValue.textContent = "—";
			this.cardTotalReturn.textContent = "—";
			this.cardTotalReturn.className = "summary-value";
			this.cardConcentration.textContent = "—";
			this.cardConcentrationHint.textContent = "";
			return;
		}
		const total = this.metrics.totalValue as number;
		this.heroTotalValue.textContent = money(total);
		this.cardTotalValue.textContent = money(total);

		if (this.metrics.portfolioReturn !== undefined) {
			const ret = this.metrics.portfolioReturn;
			const line = formatReturnLine(ret);
			this.heroTotalReturn.textContent = line;
			this.heroTotalReturn.className = "hero-return " + returnTone(ret.dollarReturn);
			this.cardTotalReturn.textContent = line;
			this.cardTotalReturn.className = "summary-value " + returnTone(ret.dollarReturn);
		}

		if (this.metrics.weights !== undefined) {
			const top = largestHolding(this.metrics.weights);
			if (top !== undefined) {
				this.cardConcentration.textContent = top.symbol;
				this.cardConcentrationHint.textContent = (top.weight * 100).toFixed(1) + "% of portfolio value";
			}
		}
	}

	private renderAllocation(): void {
		if (this.metrics.weights === undefined || Object.keys(this.metrics.weights).length === 0) {
			this.allocationChart.removeAttribute("style");
			this.allocationLegend.innerHTML = "";
			this.allocationEmpty.hidden = false;
			return;
		}
		const parts = allocationParts(this.metrics.weights);
		this.allocationChart.setAttribute("style", parts.style);
		this.allocationLegend.innerHTML = parts.legendHtml;
		this.allocationEmpty.hidden = true;
	}

	private renderHoldingsList(): void {
		const metricsMap = this.metricsForHoldings();
		this.holdingsList.innerHTML = holdingsListHtml(this.holdings, metricsMap);
		this.holdingsEmptyHint.hidden = this.holdings.length > 0;
	}

	private renderTransactions(): void {
		this.transactionsList.innerHTML = transactionsCardsHtml(this.transactions);
		this.transactionsEmpty.hidden = this.transactions.length > 0;
	}

	private renderPerformance(): void {
		if (this.metrics.perHolding === undefined) {
			this.perHoldingList.innerHTML = "";
			return;
		}
		this.perHoldingList.innerHTML = perHoldingReturnsHtml(this.metrics.perHolding);
	}

	private syncPriceInputsPreserveValues(): void {
		const previous: Prices = {};
		for (const input of this.pricesDiv.querySelectorAll("input")) {
			const symbol = input.dataset.symbol;
			if (symbol !== undefined && input.value !== "") {
				const price = input.valueAsNumber;
				if (!Number.isNaN(price)) {
					previous[symbol] = price;
				}
			}
		}
		this.pricesDiv.innerHTML = pricesHtml(this.holdings);
		for (const input of this.pricesDiv.querySelectorAll("input")) {
			const symbol = input.dataset.symbol;
			if (symbol !== undefined && previous[symbol] !== undefined) {
				input.value = String(previous[symbol]);
			}
		}
		this.clonePricesIntoDetail();
	}

	private clonePricesIntoDetail(): void {
		if (this.detailView.hidden) {
			this.detailPricesSlot.innerHTML = "";
			return;
		}
		this.detailPricesSlot.innerHTML = "<h3>Current price</h3>" + this.pricesDiv.innerHTML;
		this.wireDetailPriceMirrors();
	}

	private wireDetailPriceMirrors(): void {
		const mainInputs = this.pricesDiv.querySelectorAll("input");
		const detailInputs = this.detailPricesSlot.querySelectorAll("input");
		for (let i = 0; i < mainInputs.length; i++) {
			const main = mainInputs[i] as HTMLInputElement;
			const mirror = detailInputs[i] as HTMLInputElement | undefined;
			if (mirror === undefined) {
				continue;
			}
			mirror.value = main.value;
			mirror.addEventListener("input", () => {
				main.value = mirror.value;
			});
			main.addEventListener("input", () => {
				mirror.value = main.value;
			});
		}
	}

	private renderOverview(): void {
		this.renderHoldingsList();
		this.renderSummary();
		this.renderAllocation();
		this.renderPerformance();
		this.renderTransactions();
		if (this.selectedSymbol !== null) {
			this.renderHoldingDetail(this.selectedSymbol);
		}
	}

	private openHoldingDetail(symbol: string): void {
		this.selectedSymbol = symbol;
		this.overview.hidden = true;
		this.detailView.hidden = false;
		this.renderHoldingDetail(symbol);
		this.clonePricesIntoDetail();
		this.detailBack.focus();
	}

	private closeHoldingDetail(): void {
		this.selectedSymbol = null;
		this.detailView.hidden = true;
		this.overview.hidden = false;
		this.detailPricesSlot.innerHTML = "";
	}

	private renderHoldingDetail(symbol: string): void {
		const holding = this.holdings.find((h) => h.symbol.toLowerCase() === symbol.toLowerCase());
		if (holding === undefined) {
			this.closeHoldingDetail();
			return;
		}
		this.detailSymbol.textContent = holding.symbol;
		this.detailSubtitle.textContent = `${holding.shares} shares at ${money(holding.avgCostPerShare)} average cost`;
		const metrics = this.metricsForHoldings()[holding.symbol];
		this.detailStats.innerHTML = holdingDetailStatsHtml(holding, metrics);
		const txHtml = transactionsForSymbolHtml(this.transactions, holding.symbol);
		this.detailTransactions.innerHTML = txHtml;
		this.detailTransactionsEmpty.hidden = txHtml !== "";
	}

	private onHoldingsClick(event: Event): void {
		const target = event.target as HTMLElement | null;
		const button = target?.closest("[data-symbol]") as HTMLButtonElement | null;
		if (button === null || button.disabled) {
			return;
		}
		const symbol = button.dataset.symbol;
		if (symbol === undefined) {
			return;
		}
		this.openHoldingDetail(symbol);
	}

	private async refreshAll(): Promise<void> {
		await this.refreshHoldings();
		await this.refreshTransactions();
		this.renderOverview();
	}

	private async refreshHoldings(): Promise<void> {
		const result = await getHoldings(this.fetchLike);
		if (result.ok === false) {
			if (result.error.includes("no portfolio")) {
				this.setPortfolioSectionsVisible(false);
				this.holdings = [];
				return;
			}
			this.showMessage(result.error);
			return;
		}
		this.setPortfolioSectionsVisible(true);
		this.holdings = result.value;
		this.syncPriceInputsPreserveValues();
	}

	private async refreshTransactions(): Promise<void> {
		const result = await getTransactions(this.fetchLike);
		if (result.ok === false) {
			if (result.error.includes("no portfolio")) {
				this.transactions = [];
				return;
			}
			this.showMessage(result.error);
			return;
		}
		this.transactions = result.value;
	}

	private async onCreatePortfolio(): Promise<void> {
		const result = await createPortfolio(this.fetchLike);
		if (result.ok === false) {
			this.showMessage(result.error);
			return;
		}
		this.clearMessage();
		this.metrics = {};
		await this.refreshAll();
	}

	private async onBuy(): Promise<void> {
		const symbol = this.buySymbol.value.trim();
		const shares = Number(this.buySharesInput.value);
		const price = Number(this.buyPriceInput.value);
		if (symbol === "") {
			this.showMessage("Enter a symbol.");
			return;
		}
		if (Number.isNaN(shares) || Number.isNaN(price)) {
			this.showMessage("Shares and price must be numbers.");
			return;
		}
		const result = await buyShares(this.fetchLike, symbol, shares, price);
		if (result.ok === false) {
			this.showMessage(result.error);
			return;
		}
		this.clearMessage();
		this.buyForm.reset();
		await this.refreshAll();
		await this.tryRefreshValuesSilent();
	}

	private async onSell(): Promise<void> {
		const symbol = this.sellSymbol.value.trim();
		const shares = Number(this.sellSharesInput.value);
		if (symbol === "") {
			this.showMessage("Enter a symbol.");
			return;
		}
		if (Number.isNaN(shares)) {
			this.showMessage("Shares must be a number.");
			return;
		}
		const result = await sellShares(this.fetchLike, symbol, shares);
		if (result.ok === false) {
			this.showMessage(result.error);
			return;
		}
		this.clearMessage();
		this.sellForm.reset();
		if (this.selectedSymbol !== null && this.selectedSymbol.toLowerCase() === symbol.toLowerCase()) {
			const stillHeld = result.value.some((h) => h.symbol.toLowerCase() === symbol.toLowerCase());
			if (!stillHeld) {
				this.closeHoldingDetail();
			}
		}
		await this.refreshAll();
		await this.tryRefreshValuesSilent();
	}

	private async onLookup(): Promise<void> {
		const symbol = this.lookupSymbol.value.trim();
		if (symbol === "") {
			this.showMessage("Enter a symbol to look up.");
			return;
		}
		const result = await getHolding(this.fetchLike, symbol);
		if (result.ok === false) {
			this.showMessage(result.error);
			this.lookupResult.textContent = "";
			return;
		}
		this.clearMessage();
		this.lookupResult.textContent = holdingHtml(result.value);
	}

	private applyPricesToInputs(prices: Prices): void {
		const apply = (container: ParentNode): void => {
			for (const input of container.querySelectorAll("input[data-symbol]")) {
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
		};
		apply(this.pricesDiv);
		apply(this.detailPricesSlot);
	}

	private async onFetchLivePrices(): Promise<void> {
		if (this.holdings.length === 0) {
			this.showMessage("Add holdings before fetching live prices.");
			return;
		}
		const symbols = this.holdings.map((holding) => holding.symbol);
		const quoted = await getLivePrices(this.fetchLike, symbols);
		if (quoted.ok === false) {
			this.showMessage(quoted.error);
			return;
		}
		this.applyPricesToInputs(quoted.value);
		this.clearMessage();
		await this.onRefreshValues();
	}

	private readPrices(): Result<Prices, string> {
		const prices: Prices = {};
		const inputs = this.pricesDiv.querySelectorAll("input");
		for (const input of inputs) {
			const symbol = input.dataset.symbol;
			if (symbol === undefined) {
				continue;
			}
			const price = (input as HTMLInputElement).valueAsNumber;
			if (Number.isNaN(price)) {
				return { ok: false, error: "Enter a price for " + symbol + "." };
			}
			prices[symbol] = price;
		}
		return { ok: true, value: prices };
	}

	private async tryRefreshValuesSilent(): Promise<void> {
		const prices = this.readPrices();
		if (prices.ok === false) {
			this.renderOverview();
			return;
		}
		await this.loadDashboard(prices.value, false);
	}

	private async onRefreshValues(): Promise<void> {
		const prices = this.readPrices();
		if (prices.ok === false) {
			this.showMessage(prices.error);
			return;
		}
		const ok = await this.loadDashboard(prices.value, true);
		if (ok) {
			this.clearMessage();
		}
	}

	private async loadDashboard(prices: Prices, showErrors: boolean): Promise<boolean> {
		this.metrics.prices = prices;
		const value = await getTotalValue(this.fetchLike, prices);
		if (value.ok === false) {
			if (showErrors) {
				this.showMessage(value.error);
			}
			this.metrics.totalValue = undefined;
			this.metrics.weights = undefined;
			this.metrics.portfolioReturn = undefined;
			this.metrics.perHolding = undefined;
			this.renderOverview();
			return false;
		}
		this.valuePara.textContent = valueHtml(value.value);
		this.metrics.totalValue = value.value;

		const weights = await getWeights(this.fetchLike, prices);
		if (weights.ok === false) {
			if (showErrors) {
				this.showMessage(weights.error);
			}
			this.renderOverview();
			return false;
		}
		this.weightsPara.textContent = weightsHtml(weights.value);
		this.metrics.weights = weights.value;

		const returns = await getPortfolioReturns(this.fetchLike, prices);
		if (returns.ok === false) {
			if (showErrors) {
				this.showMessage(returns.error);
			}
			this.renderOverview();
			return false;
		}
		this.returnsPara.textContent = returnsHtml(returns.value);
		this.metrics.portfolioReturn = returns.value;

		const perHolding = await getPerHoldingReturns(this.fetchLike, prices);
		if (perHolding.ok === false) {
			if (showErrors) {
				this.showMessage(perHolding.error);
			}
			this.renderOverview();
			return false;
		}
		this.metrics.perHolding = perHolding.value;
		this.renderOverview();
		return true;
	}
}

function returnTone(dollarReturn: number): string {
	if (dollarReturn > 0) {
		return "positive";
	}
	if (dollarReturn < 0) {
		return "negative";
	}
	return "neutral";
}

export function wire(document: Document, fetchLike: FetchLike): PortfolioPage {
	const page = new PortfolioPage(document, fetchLike);
	void page.start();
	return page;
}
