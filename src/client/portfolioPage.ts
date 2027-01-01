import type { HistoryRange } from "../historyRange";
import type { Result } from "../result";
import type { Account, FetchLike, HoldingData, Prices, TransactionData } from "./api";
import type { ContributionRoomData } from "./contributionApi";
import { type ContributionRoomElements, queryContributionElements } from "./contributionRoomDom";
import type { PortfolioHistoryData } from "./historyApi";
import { type HistoryElements, queryHistoryElements } from "./historyDom";
import { bindContributionEvents } from "./portfolioContributionBind";
import {
	type DashboardMetrics,
	type PortfolioElements,
	queryPortfolioElements,
	refreshPortfolioDom,
} from "./portfolioDom";
import { bindHistoryEvents } from "./portfolioHistoryBind";
import {
	onHoldingsClick as handleHoldingsClick,
	renderDetailPriceInput,
	renderHoldingDetail,
} from "./portfolioHoldingDetail";
import type { MutationHost } from "./portfolioMutations";
import { bindPortfolioPageEvents } from "./portfolioPageBind";
import { startPortfolioPage } from "./portfolioPageBootstrap";
import {
	type ContributionPageSlice,
	reloadContributionRoom,
	setContributionRoomState,
} from "./portfolioPageContribution";
import {
	beginHistoryRefreshFor,
	type HistoryPageSlice,
	holdingsInHistoryScope,
	isHistoryRefreshCurrentFor,
	reloadPortfolioHistory,
	setHistoryRangeState,
	setHistorySnapshotState,
} from "./portfolioPageHistory";
import { setPortfolioSectionsVisible as applyPortfolioSectionVisibility } from "./portfolioPageSections";
import {
	applyTradeMode,
	selectAccountTab,
	syncTradeAccountFromTab as syncTradeAccountSelect,
} from "./portfolioPageTradeUi";
import { PortfolioRefreshState } from "./portfolioRefreshState";
import { startAutoPriceRefresh } from "./priceRefreshSchedule";
import { pricesHtml } from "./view";
import { parseAccountTabValue } from "./viewAccounts";

export class PortfolioPage implements MutationHost, ContributionPageSlice, HistoryPageSlice {
	public readonly fetchLike: FetchLike;
	public readonly el: PortfolioElements;
	public readonly contribution: ContributionRoomElements;
	public readonly history: HistoryElements;
	public contributionRoom: ContributionRoomData | null = null;
	public historySnapshot: PortfolioHistoryData | null = null;
	public historyRange: HistoryRange = "1Y";
	public holdings: HoldingData[] = [];
	public transactions: TransactionData[] = [];
	public metrics: DashboardMetrics = {};
	public selectedSymbol: string | null = null;
	public selectedAccount: Account | null = null;
	private readonly refreshState = new PortfolioRefreshState();
	private detailPriceUnbind: (() => void) | null = null;
	private tradeMode: "buy" | "sell" = "buy";
	private stopPriceRefresh: (() => void) | null = null;

	public constructor(document: Document, fetchLike: FetchLike) {
		this.fetchLike = fetchLike;
		this.el = queryPortfolioElements(document);
		this.contribution = queryContributionElements(document);
		this.history = queryHistoryElements(document);
	}

	public getTradeMode(): "buy" | "sell" {
		return this.tradeMode;
	}

	public async start(): Promise<void> {
		bindPortfolioPageEvents(this);
		bindContributionEvents(this);
		bindHistoryEvents(this);
		this.setTradeMode("buy");
		await startPortfolioPage(this);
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

	public setContributionRoom(snapshot: ContributionRoomData | null): void {
		setContributionRoomState(this, snapshot);
	}

	public refreshContributionRoom(): Promise<void> {
		return reloadContributionRoom(this);
	}

	public get holdingsInScopeCount(): number {
		return holdingsInHistoryScope(this.holdings, this.readAccountFilter());
	}

	public beginHistoryRefresh(): number {
		return beginHistoryRefreshFor(this);
	}

	public isCurrentHistoryRefresh(requestId: number): boolean {
		return isHistoryRefreshCurrentFor(this, requestId);
	}

	public setHistorySnapshot(snapshot: PortfolioHistoryData | null): void {
		setHistorySnapshotState(this, snapshot);
	}

	public setHistoryRange(range: HistoryRange): void {
		setHistoryRangeState(this, range);
	}

	public refreshPortfolioHistory(): Promise<void> {
		return reloadPortfolioHistory(this);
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
		return this.refreshState.getLastPriceFetchAt();
	}

	public setLastPriceFetchAt(ms: number): void {
		this.refreshState.setLastPriceFetchAt(ms);
	}

	public isTradeInProgress(): boolean {
		return this.refreshState.isTradeInProgress();
	}

	public beginTrade(): void {
		this.refreshState.beginTrade();
	}

	public endTrade(): void {
		this.refreshState.endTrade();
	}

	public markManualPrice(symbol: string): void {
		this.refreshState.markManualPrice(symbol);
	}

	public isManualPrice(symbol: string): boolean {
		return this.refreshState.isManualPrice(symbol);
	}

	public markManualFxRate(): void {
		this.refreshState.markManualFxRate();
	}

	public isManualFxRate(): boolean {
		return this.refreshState.isManualFxRate();
	}

	public unbindDetailPriceInput(): void {
		if (this.detailPriceUnbind !== null) {
			this.detailPriceUnbind();
			this.detailPriceUnbind = null;
		}
	}

	public setDetailPriceUnbind(unbind: () => void): void {
		this.detailPriceUnbind = unbind;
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
		applyPortfolioSectionVisibility(this.el, visible);
	}

	public renderOverview(): void {
		refreshPortfolioDom(this.el, this.holdings, this.metrics, this.readFxRate(), this.readAccountFilter());
		if (this.selectedSymbol !== null && this.selectedAccount !== null) {
			renderHoldingDetail(this, this.selectedSymbol, this.selectedAccount);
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
			renderDetailPriceInput(this, this.selectedSymbol);
		}
	}

	public closeHoldingDetail(): void {
		this.selectedSymbol = null;
		this.selectedAccount = null;
		this.el.detailView.hidden = true;
		this.el.overview.hidden = false;
		this.unbindDetailPriceInput();
		this.el.detailPricesSlot.innerHTML = "";
	}

	public selectAccountTab(tab: HTMLButtonElement): void {
		selectAccountTab(this.el, tab);
	}

	public syncTradeAccountFromTab(): void {
		syncTradeAccountSelect(this.el, this.readAccountFilter());
	}

	public setTradeMode(mode: "buy" | "sell"): void {
		this.tradeMode = mode;
		applyTradeMode(this.el, mode);
	}

	public onHoldingsClick(event: Event): void {
		handleHoldingsClick(this, event);
	}
}
