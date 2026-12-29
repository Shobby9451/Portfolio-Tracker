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
	buyAction,
	createPortfolioAction,
	fetchLivePricesAction,
	lookupAction,
	type MutationHost,
	refreshHoldings,
	refreshTransactions,
	refreshValuesAction,
	sellAction,
} from "./portfolioMutations";
import {
	accountLabel,
	buildHoldingMetricsMap,
	holdingDetailStatsHtml,
	money,
	priceFieldHtml,
	pricesHtml,
	transactionsForSymbolHtml,
} from "./view";

export class PortfolioPage implements MutationHost {
	public readonly fetchLike: FetchLike;
	public readonly el: PortfolioElements;
	public holdings: HoldingData[] = [];
	public transactions: TransactionData[] = [];
	public metrics: DashboardMetrics = {};
	public selectedSymbol: string | null = null;
	public selectedAccount: Account | null = null;
	private detailPriceUnbind: (() => void) | null = null;

	public constructor(document: Document, fetchLike: FetchLike) {
		this.fetchLike = fetchLike;
		this.el = queryPortfolioElements(document);
	}

	public async start(): Promise<void> {
		this.bindEvents();
		await this.refreshAll();
		await this.tryPrefillFxRate();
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

	public readAccountFilter(): Account | undefined {
		const raw = this.el.accountFilter.value;
		if (raw === "") {
			return undefined;
		}
		if (raw !== "TFSA" && raw !== "FHSA" && raw !== "NON_REGISTERED") {
			return undefined;
		}
		return raw;
	}

	public showMessage(text: string): void {
		this.el.message.textContent = text;
	}

	public clearMessage(): void {
		this.el.message.textContent = "";
	}

	public setPortfolioSectionsVisible(visible: boolean): void {
		this.el.onboarding.hidden = visible;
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
			const section = this.el.overview.querySelector("#" + id) as HTMLElement | null;
			if (section !== null) {
				section.hidden = !visible;
			}
		}
	}

	public renderOverview(): void {
		refreshPortfolioDom(this.el, this.holdings, this.transactions, this.metrics, this.readFxRate());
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

	private bindEvents(): void {
		this.el.createButton.addEventListener("click", () => void createPortfolioAction(this));
		this.el.buyForm.addEventListener("submit", (event) => {
			event.preventDefault();
			const currency = this.el.buyCurrency.value;
			if (currency !== "CAD" && currency !== "USD") {
				this.showMessage('Currency must be "CAD" or "USD".');
				return;
			}
			const account = this.el.buyAccount.value;
			if (account !== "TFSA" && account !== "FHSA" && account !== "NON_REGISTERED") {
				this.showMessage('Account must be "TFSA", "FHSA", or "NON_REGISTERED".');
				return;
			}
			void buyAction(
				this,
				this.el.buySymbol.value.trim(),
				Number(this.el.buySharesInput.value),
				Number(this.el.buyPriceInput.value),
				currency as Currency,
				account as Account,
			);
		});
		this.el.sellForm.addEventListener("submit", (event) => {
			event.preventDefault();
			const account = this.el.sellAccount.value;
			if (account !== "TFSA" && account !== "FHSA" && account !== "NON_REGISTERED") {
				this.showMessage('Account must be "TFSA", "FHSA", or "NON_REGISTERED".');
				return;
			}
			void sellAction(this, this.el.sellSymbol.value.trim(), Number(this.el.sellSharesInput.value), account as Account);
		});
		this.el.lookupButton.addEventListener("click", () => void lookupAction(this, this.el.lookupSymbol.value.trim()));
		this.el.fetchLiveButton.addEventListener("click", () => void fetchLivePricesAction(this));
		this.el.refreshButton.addEventListener("click", () => void refreshValuesAction(this));
		this.el.accountFilter.addEventListener("change", () => void refreshValuesAction(this));
		this.el.detailBack.addEventListener("click", () => this.closeHoldingDetail());
		this.el.holdingsList.addEventListener("click", (event) => this.onHoldingsClick(event));
		this.el.tabBuy.addEventListener("click", () => this.showTradeTab("buy"));
		this.el.tabSell.addEventListener("click", () => this.showTradeTab("sell"));
	}

	private showTradeTab(tab: "buy" | "sell"): void {
		const buyActive = tab === "buy";
		this.el.tabBuy.classList.toggle("is-active", buyActive);
		this.el.tabSell.classList.toggle("is-active", !buyActive);
		this.el.tabBuy.setAttribute("aria-selected", String(buyActive));
		this.el.tabSell.setAttribute("aria-selected", String(!buyActive));
		this.el.panelBuy.hidden = !buyActive;
		this.el.panelSell.hidden = buyActive;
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
		const onDetailInput = (): void => {
			mainInput.value = detailInput.value;
		};
		detailInput.addEventListener("input", onDetailInput);
		this.detailPriceUnbind = (): void => {
			detailInput.removeEventListener("input", onDetailInput);
		};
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

	private onHoldingsClick(event: Event): void {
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
