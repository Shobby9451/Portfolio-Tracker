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
	type Prices,
	sellShares,
} from "./client/api";
import {
	holdingHtml,
	holdingsHtml,
	perHoldingReturnsHtml,
	pricesHtml,
	returnsHtml,
	transactionsHtml,
	valueHtml,
	weightsHtml,
} from "./client/view";
import { requireElement } from "./dom";
import type { Result } from "./result";

export class PortfolioPage {
	private readonly fetchLike: FetchLike;
	private readonly message: HTMLElement;
	private readonly createButton: HTMLButtonElement;
	private readonly holdingsList: HTMLElement;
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
	private readonly valuePara: HTMLElement;
	private readonly weightsPara: HTMLElement;
	private readonly returnsPara: HTMLElement;
	private readonly perHoldingList: HTMLElement;
	private readonly transactionsList: HTMLElement;

	public constructor(document: Document, fetchLike: FetchLike) {
		this.fetchLike = fetchLike;
		this.message = requireElement(document, "message");
		this.createButton = requireElement(document, "create-portfolio") as HTMLButtonElement;
		this.holdingsList = requireElement(document, "holdings");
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
		this.valuePara = requireElement(document, "value");
		this.weightsPara = requireElement(document, "weights");
		this.returnsPara = requireElement(document, "returns");
		this.perHoldingList = requireElement(document, "per-holding-returns");
		this.transactionsList = requireElement(document, "transactions");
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
		await this.refreshAll();
	}

	private showMessage(text: string): void {
		this.message.textContent = text;
	}

	private clearMessage(): void {
		this.message.textContent = "";
	}

	private async refreshAll(): Promise<void> {
		await this.refreshHoldings();
		await this.refreshTransactions();
	}

	private async refreshHoldings(): Promise<void> {
		const result = await getHoldings(this.fetchLike);
		if (result.ok === false) {
			this.showMessage(result.error);
			return;
		}
		this.holdingsList.innerHTML = holdingsHtml(result.value);
		this.pricesDiv.innerHTML = pricesHtml(result.value);
	}

	private async refreshTransactions(): Promise<void> {
		const result = await getTransactions(this.fetchLike);
		if (result.ok === false) {
			this.showMessage(result.error);
			return;
		}
		this.transactionsList.innerHTML = transactionsHtml(result.value);
	}

	private async onCreatePortfolio(): Promise<void> {
		const result = await createPortfolio(this.fetchLike);
		if (result.ok === false) {
			this.showMessage(result.error);
			return;
		}
		this.clearMessage();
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
		await this.refreshAll();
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
		const inputs = this.pricesDiv.querySelectorAll("input");
		for (const input of inputs) {
			const symbol = input.dataset.symbol;
			if (symbol === undefined) {
				continue;
			}
			const price = prices[symbol.toUpperCase()] ?? prices[symbol];
			if (price !== undefined) {
				input.value = String(price);
			}
		}
	}

	private async onFetchLivePrices(): Promise<void> {
		const holdings = await getHoldings(this.fetchLike);
		if (holdings.ok === false) {
			this.showMessage(holdings.error);
			return;
		}
		if (holdings.value.length === 0) {
			this.showMessage("Add holdings before fetching live prices.");
			return;
		}
		const symbols = holdings.value.map((holding) => holding.symbol);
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
			const price = input.valueAsNumber;
			if (Number.isNaN(price)) {
				return { ok: false, error: "Enter a price for " + symbol + "." };
			}
			prices[symbol] = price;
		}
		return { ok: true, value: prices };
	}

	private async onRefreshValues(): Promise<void> {
		const prices = this.readPrices();
		if (prices.ok === false) {
			this.showMessage(prices.error);
			return;
		}
		const value = await getTotalValue(this.fetchLike, prices.value);
		if (value.ok === false) {
			this.showMessage(value.error);
			return;
		}
		this.valuePara.textContent = valueHtml(value.value);
		const weights = await getWeights(this.fetchLike, prices.value);
		if (weights.ok === false) {
			this.showMessage(weights.error);
			return;
		}
		this.weightsPara.textContent = weightsHtml(weights.value);
		const returns = await getPortfolioReturns(this.fetchLike, prices.value);
		if (returns.ok === false) {
			this.showMessage(returns.error);
			return;
		}
		this.returnsPara.textContent = returnsHtml(returns.value);
		const perHolding = await getPerHoldingReturns(this.fetchLike, prices.value);
		if (perHolding.ok === false) {
			this.showMessage(perHolding.error);
			return;
		}
		this.perHoldingList.innerHTML = perHoldingReturnsHtml(perHolding.value);
		this.clearMessage();
	}
}

export function wire(document: Document, fetchLike: FetchLike): PortfolioPage {
	const page = new PortfolioPage(document, fetchLike);
	void page.start();
	return page;
}
