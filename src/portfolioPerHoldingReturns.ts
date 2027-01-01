import type { Account, Currency, PerHoldingReturn, Prices, Result } from "./portfolioTypes";

type HoldingLike = {
	symbol: string;
	shares: number;
	avgCostPerShare: number;
	account: Account;
	currency: Currency;
};

export function computePerHoldingReturns(holdings: HoldingLike[], prices: Prices): Result<PerHoldingReturn[], string> {
	if (holdings.length === 0) {
		return { ok: false, error: "portfolio holdings cannot be empty" };
	}
	const returns: PerHoldingReturn[] = [];
	for (const holding of holdings) {
		const price = prices[holding.symbol];
		if (price === undefined) {
			return { ok: false, error: `Missing price for holding ${holding.symbol}` };
		}
		const costbasis = holding.shares * holding.avgCostPerShare;
		const holdingvalue = holding.shares * price;
		const dollarreturn = holdingvalue - costbasis;
		const percentreturn = dollarreturn / costbasis;
		returns.push({
			symbol: holding.symbol,
			account: holding.account,
			currency: holding.currency,
			dollarReturn: dollarreturn,
			percentReturn: percentreturn,
		});
	}
	return { ok: true, value: returns };
}
