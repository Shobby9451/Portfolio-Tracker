/**
 * Begin by defining one holding of a security
 *
 * A holding of one stock in the portfolio.
 *
 * INVARIANTS:
 * - symbol is a non-empty string
 * - shares is a positive number
 * - avgCostPerShare is a positive number
 *
 */

export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

export type Holding = {
	symbol: string; // symbol is a short abbreviation of the full stock name, usually with 4 letters, and all uppercase
	shares: number; // shares is the number of shares we have of one stock
	avgCostPerShare: number; // avgcostpershare is the average cost per share of this stock
};
/**
 * Creates a single holding of stock
 *
 *
 * @param symbol the stock symbol, usually 4 letter abbreviation
 * @param shares the number of shares of the stock in our holdings
 * @param avgCostPerShare the avg cost per share of this single stock holding
 */
export function makeHolding(symbol: string, shares: number, avgCostPerShare: number): Result<Holding, string> {
	if (symbol === "") {
		return { ok: false, error: "symbol cannot be empty" };
	} else if (shares <= 0) {
		return { ok: false, error: "shares cannot be zero or negative" };
	} else if (avgCostPerShare <= 0) {
		return { ok: false, error: "average cost per share cannot be zero or negative" };
	} else {
		return { ok: true, value: { symbol: symbol, shares: shares, avgCostPerShare: avgCostPerShare } };
	}
}
