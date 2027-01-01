import { normalizePriceSymbol } from "./priceRefresh";

export class PortfolioRefreshState {
	private readonly manualPriceSymbols = new Set<string>();
	private manualFxRate = false;
	private lastPriceFetchAt: number | null = null;
	private tradeInProgressCount = 0;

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

	public markManualFxRate(): void {
		this.manualFxRate = true;
	}

	public isManualFxRate(): boolean {
		return this.manualFxRate;
	}
}
