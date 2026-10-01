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
 * Preconditions:
 * - symbol is a valid stock symbol (up to user input for their own stocks)
 * - shares has to be a positive number
 * - avgCostPerShare has to be a positive number
 *
 * Postconditions:
 * - creates a holding that satisfies all Holding invariants
 *
 * @param symbol the stock symbol, usually 4 letter abbreviation
 * @param shares the number of shares of the stock in our holdings
 * @param avgCostPerShare the avg cost per share of this single stock holding
 * @returns a valid holding of a single security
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

/**
 * a investors portfolio made up of different holdings
 *
 * INVARIANTS:
 * - Holdings satisfy Holding invariants
 * - No duplicate symbols within a portfolio
 *
 */
export type Portfolio = { holdings: Holding[] };

/**
 * Creating a portfolio given a list of holdings
 * Purpose is to validate the invariants for every creation of a new portfolio
 * Did not use add.portfolio function and empty porfolio combination because
 * it would be unpractical for users to add holdings one by one
 * this is a purposeful trade-off I am willing to make, besides
 * as long as users use makeHoldings to create holdings, makePortfolios to create portfolios,
 * all is going to be fine
 *
 * Preconditions:
 * - holdings in list of holdings satisfy all Holding invariants
 * - holdings does not have duplicate stock symbols
 *
 * Postconditions:
 * - creates a portfolio that satisfies all Portfolio invariants
 *
 * @param holdings the list of holdings that investor wish to add to their portfolio
 * @returns a portfolio of a single investor
 *
 */
export function makePortfolio(holdings: Holding[]): Result<Portfolio, string> {
	for (let i = 0; i < holdings.length; i = i + 1) {
		for (let j = i + 1; j < holdings.length; j = j + 1) {
			if (holdings[i].symbol === holdings[j].symbol) {
				return { ok: false, error: "portfolio cannot have duplicate securities" };
			}
		}
	}

	return { ok: true, value: { holdings: holdings } };
}

// STORY 1 FUNCTIONS

/**
 * Returns a fresh list of all porfolio holdings
 *
 * Preconditions:
 * - Portfolio satisfies all Portfolio invariants
 *
 * Postconditions:
 * - returns a list of valid holdings
 *
 * @param portfolio the portfolio we want to obtain fresh array of holdings from
 * @returns the a list of all holdings in portfolio, or an empty list if an empty portfolio
 */
export function getHoldings(portfolio: Portfolio): Holding[] {
	if (portfolio.holdings.length === 0) {
		return [];
	} else {
		return portfolio.holdings;
	}
}

/**
 * Returns a the specific holding from a portfolio given a stock symbol or error message
 *
 * Preconditions:
 * - Portfolio satisfies all Portfolio invariants
 *
 * Postconditions:
 *
 *
 * @param portfolio the portfolio we want to obtain fresh array of holdings from
 * @param symbol the stock symbol we are looking for in our portfolio
 * @returns returns the holding of the stock we are looking for or an error message
 */
export function findHolding(portfolio: Portfolio, symbol: string): Result<Holding, string> {
	if (portfolio.holdings.find((holding: Holding) => holding.symbol === symbol) === undefined) {
		return { ok: false, error: "stock does not exist in current porfolio" };
	} else {
		return { ok: true, value: portfolio.holdings.find((holding: Holding) => holding.symbol === symbol)! };
	}
}
