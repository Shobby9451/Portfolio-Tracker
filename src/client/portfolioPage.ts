import type { Result } from "../result";
import type { Account, Currency, FetchLike, HoldingData, Prices, TransactionData } from "./api";
import { getUsdCadRate, holdingPositionKey } from "./api";
import {
	type DashboardMetrics,
	type PortfolioElements,
	queryPortfolioElements,
	refreshPortfolioDom,
} from "./portfolioDom";
import {
	type MutationHost,
	recalculateDashboard,
	refreshDashboardAfterDataChange,
	refreshHoldings,
	refreshTransactions,
} from "./portfolioMutations";
import { bindPortfolioPageEvents } from "./portfolioPageBind";
import {
	accountLabel,
	buildHoldingMetricsMap,
	holdingDetailStatsHtml,
	money,
	priceFieldHtml,
	pricesHtml,
	transactionsForSymbolHtml,
} from "./view";
import { normalizePriceSymbol } from "./priceRefresh";
import { startAutoPriceRefresh } from "./priceRefreshSchedule";
import { parseAccountTabValue } from "./viewAccounts";

export class PortfolioPage implements MutationHost {
	public readonly fetchLike: FetchLike;
	public readonly el: PortfolioElements;
	public holdings: HoldingData[] = [];
	public transactions: TransactionData[] = [];
	public metrics: DashboardMetrics = {};
	public selectedSymbol: string | null = null;
	public selectedAccount: Account | null = null;
	private detailPriceUnbind: (() => void) | null = null;
	private tradeMode: "buy" | "sell" = "buy";
	private readonly manualPriceSymbols = new Set<string>();
	private lastPriceFetchAt: number | null = null;
	private tradeInProgressCount = 0;
	private stopPriceRefresh: (() => void) | null = null;

	public constructor(document: Document, fetchLike: FetchLike) {
		this.fetchLike = fetchLike;
		this.el = queryPortfolioElements(document);
	}

	public getTradeMode(): "buy" | "sell" {
		return this.tradeMode;
	}

	public async start(): Promise<void> {
		bindPortfolioPageEvents(this);
		this.setTradeMode("buy");
		await this.refreshAll();
		await this.tryPrefillFxRate();
		await refreshDashboardAfterDataChange(this);
		this.stopPriceRefresh = startAutoPriceRefresh(this, this.el.overview.ownerDocument).stop;
	}

	public readFxRate(): number | undefined {
		const raw = this.el.fxRateInput.value.trim();
		if (raw === "") {
			return undefined;
		}
		const rate = Number(raw);
		if (Number.isFinite(rate) === false || rate <= 0) {
			return undefined;
		}
		return rate;
	}

	public setHoldings(holdings: HoldingData[]): void {
		this.holdings = holdings;
	}

	public setTransactions(transactions: TransactionData[]): void {
		this.transactions = transactions;
	}

	public setMetrics(metrics: DashboardMetrics): void {
		this.metrics = metrics;
	}

	public setSelectedHolding(symbol: string | null, account: Account | null): void {
		this.selectedSymbol = symbol;
		this.selectedAccount = account;
	}

	public setLivePricesNote(message: string | null): void {
		if (message === null) {
			this.el.livePricesNote.hidden = true;
			return;
		}
		this.el.livePricesNote.textContent = message;
		this.el.livePricesNote.hidden = false;
	}

	public setPricesUpdatedLabel(text: string | null): void {
		if (text === null) {
			this.el.pricesUpdated.hidden = true;
			return;
		}
		this.el.pricesUpdated.textContent = text;
		this.el.pricesUpdated.hidden = false;
	}

	public getLastPriceFetchAt(): number | null {
		return this.lastPriceFetchAt;
	}

	public setLastPriceFetchAt(ms: number): void {
		this.lastPriceFetchAt = ms;
	}

	public isTradeInProgress(): boolean {
		return this.tradeInProgressCount > 0;
	}

	public beginTrade(): void {
		this.tradeInProgressCount = this.tradeInProgressCount + 1;
	}

	public endTrade(): void {
		this.tradeInProgressCount = Math.max(0, this.tradeInProgressCount - 1);
	}

	public markManualPrice(symbol: string): void {
		this.manualPriceSymbols.add(normalizePriceSymbol(symbol));
	}

	public isManualPrice(symbol: string): boolean {
		return this.manualPriceSymbols.has(normalizePriceSymbol(symbol));
	}

	public readAccountFilter(): Account | undefined {
		const active = this.el.accountTabs.querySelector(".account-tab.is-active");
		const raw = active?.getAttribute("data-account") ?? "";
		return parseAccountTabValue(raw);
	}

	public showMessage(text: string): void {
		this.el.message.textContent = text;
	}

	public clearMessage(): void {
		this.el.message.textContent = "";
	}

	public setPortfolioSectionsVisible(visible: boolean): void {
		this.el.onboarding.hidden = visible;
		this.el.accountTabs.hidden = !visible;
		for (const id of [
			"hero-summary",
			"summary-cards",
			"holdings-section",
			"allocation-section",
			"prices-section",
			"trade-section",
			"performance-section",
			"transactions-section",
		]) {
			const section = this.el.overview.querySelector("#" + id) as HTMLElement | null;
			if (section !== null) {
				section.hidden = !visible;
			}
		}
	}

	public renderOverview(): void {
		refreshPortfolioDom(
			this.el,
			this.holdings,
			this.transactions,
			this.metrics,
			this.readFxRate(),
			this.readAccountFilter(),
		);
		if (this.selectedSymbol !== null && this.selectedAccount !== null) {
			this.renderHoldingDetail(this.selectedSymbol, this.selectedAccount);
		}
	}

	public overviewPriceInput(symbol: string): HTMLInputElement | null {
		for (const input of this.el.pricesDiv.querySelectorAll("input[data-symbol]")) {
			const el = input as HTMLInputElement;
			if (el.dataset.symbol?.toLowerCase() === symbol.toLowerCase()) {
				return el;
			}
		}
		return null;
	}

	public readPrices(): Result<Prices, string> {
		const prices: Prices = {};
		for (const input of this.el.pricesDiv.querySelectorAll("input")) {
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

	public syncPriceInputsPreserveValues(): void {
		const previous: Prices = {};
		for (const input of this.el.pricesDiv.querySelectorAll("input")) {
			const symbol = input.dataset.symbol;
			if (symbol !== undefined && input.value !== "") {
				const price = input.valueAsNumber;
				if (!Number.isNaN(price)) {
					previous[symbol] = price;
				}
			}
		}
		this.el.pricesDiv.innerHTML = pricesHtml(this.holdings);
		for (const input of this.el.pricesDiv.querySelectorAll("input")) {
			const symbol = input.dataset.symbol;
			if (symbol !== undefined && previous[symbol] !== undefined) {
				(input as HTMLInputElement).value = String(previous[symbol]);
			}
		}
		if (this.selectedSymbol !== null) {
			this.renderDetailPriceInput(this.selectedSymbol);
		}
	}

	public closeHoldingDetail(): void {
		this.selectedSymbol = null;
		this.selectedAccount = null;
		this.el.detailView.hidden = true;
		this.el.overview.hidden = false;
		if (this.detailPriceUnbind !== null) {
			this.detailPriceUnbind();
			this.detailPriceUnbind = null;
		}
		this.el.detailPricesSlot.innerHTML = "";
	}

	public selectAccountTab(tab: HTMLButtonElement): void {
		for (const button of this.el.accountTabs.querySelectorAll(".account-tab")) {
			const el = button as HTMLButtonElement;
			const selected = el === tab;
			el.classList.toggle("is-active", selected);
			el.setAttribute("aria-selected", String(selected));
		}
	}

	public syncTradeAccountFromTab(): void {
		const filter = this.readAccountFilter();
		if (filter !== undefined) {
			this.el.tradeAccount.value = filter;
		}
	}

	public setTradeMode(mode: "buy" | "sell"): void {
		this.tradeMode = mode;
		const buyActive = mode === "buy";
		this.el.tabBuy.classList.toggle("is-active", buyActive);
		this.el.tabSell.classList.toggle("is-active", !buyActive);
		this.el.tabBuy.setAttribute("aria-selected", String(buyActive));
		this.el.tabSell.setAttribute("aria-selected", String(!buyActive));
		this.el.tradeBuyFields.hidden = !buyActive;
		this.el.tradePriceInput.required = buyActive;
		this.el.tradeSubmit.textContent = buyActive ? "Buy shares" : "Sell shares";
	}

	private bindDetailPriceRecalc(detailInput: HTMLInputElement, mainInput: HTMLInputElement): void {
		const onDetailInput = (): void => {
			const symbol = detailInput.dataset.symbol;
			if (symbol !== undefined) {
				this.markManualPrice(symbol);
			}
			mainInput.value = detailInput.value;
			void recalculateDashboard(this, false);
		};
		detailInput.addEventListener("input", onDetailInput);
		this.detailPriceUnbind = (): void => {
			detailInput.removeEventListener("input", onDetailInput);
		};
	}

	private renderDetailPriceInput(symbol: string): void {
		if (this.detailPriceUnbind !== null) {
			this.detailPriceUnbind();
			this.detailPriceUnbind = null;
		}
		const holding = this.holdings.find((h) => h.symbol.toLowerCase() === symbol.toLowerCase());
		if (holding === undefined) {
			this.el.detailPricesSlot.innerHTML = "";
			return;
		}
		this.el.detailPricesSlot.innerHTML = "<h3>Current price</h3>" + priceFieldHtml(holding);
		const detailInput = this.el.detailPricesSlot.querySelector("input[data-symbol]") as HTMLInputElement | null;
		const mainInput = this.overviewPriceInput(symbol);
		if (detailInput === null || mainInput === null) {
			return;
		}
		detailInput.value = mainInput.value;
		this.bindDetailPriceRecalc(detailInput, mainInput);
	}

	private openHoldingDetail(symbol: string, account: Account): void {
		this.setSelectedHolding(symbol, account);
		this.el.overview.hidden = true;
		this.el.detailView.hidden = false;
		this.renderHoldingDetail(symbol, account);
		this.renderDetailPriceInput(symbol);
		this.el.detailBack.focus();
	}

	private renderHoldingDetail(symbol: string, account: Account): void {
		const holding = this.holdings.find((h) => h.symbol.toLowerCase() === symbol.toLowerCase() && h.account === account);
		if (holding === undefined) {
			this.closeHoldingDetail();
			return;
		}
		this.el.detailSymbol.textContent = `${holding.symbol} · ${accountLabel(holding.account)}`;
		this.el.detailSubtitle.textContent = `${holding.shares} shares at ${money(holding.avgCostPerShare)} ${holding.currency} average cost`;
		const key = holdingPositionKey(holding.symbol, holding.account);
		const metrics = buildHoldingMetricsMap(this.holdings, this.metrics)[key];
		this.el.detailStats.innerHTML = holdingDetailStatsHtml(holding, metrics);
		const txHtml = transactionsForSymbolHtml(this.transactions, holding.symbol, holding.account);
		this.el.detailTransactions.innerHTML = txHtml;
		this.el.detailTransactionsEmpty.hidden = txHtml !== "";
	}

	public onHoldingsClick(event: Event): void {
		const row = (event.target as HTMLElement | null)?.closest("[data-symbol]");
		const symbol = row?.getAttribute("data-symbol");
		const account = row?.getAttribute("data-account") as Account | null;
		if (symbol === null || symbol === undefined || account === null) {
			return;
		}
		this.openHoldingDetail(symbol, account);
	}

	private async refreshAll(): Promise<void> {
		await refreshHoldings(this);
		await refreshTransactions(this);
		this.syncTradeAccountFromTab();
		this.renderOverview();
	}

	private async tryPrefillFxRate(): Promise<void> {
		if (this.el.fxRateInput.value.trim() !== "") {
			return;
		}
		const rate = await getUsdCadRate(this.fetchLike);
		if (rate.ok === true) {
			this.el.fxRateInput.value = String(rate.value);
		}
	}
}

export function wire(document: Document, fetchLike: FetchLike): PortfolioPage {
	const page = new PortfolioPage(document, fetchLike);
	void page.start();
	return page;
}
