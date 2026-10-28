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

export function unwrap<T, E>(result: Result<T, E>): T {
	if (result.ok) return result.value;
	throw new Error("unwrapped an error Result");
}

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

export class HoldingClass {
	private _symbol: string;
	private _shares: number;
	private _avgCostPerShare: number;

	constructor(symbol: string, shares: number, avgCostPerShare: number) {
		if (symbol === "") {
			throw new Error("symbol cannot be empty");
		}
		if (shares <= 0) {
			throw new Error("shares cannot be zero or negative");
		}
		if (avgCostPerShare <= 0) {
			throw new Error("average cost per share cannot be zero or negative");
		}
		this._symbol = symbol;
		this._shares = shares;
		this._avgCostPerShare = avgCostPerShare;
	}

	get symbol(): string {
		return this._symbol;
	}
	get shares(): number {
		return this._shares;
	}
	get avgCostPerShare(): number {
		return this._avgCostPerShare;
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
 *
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

export class PortfolioClass {
	private _holdings: HoldingClass[];

	constructor(holdings: HoldingClass[]) {
		for (let i = 0; i < holdings.length; i = i + 1) {
			for (let j = i + 1; j < holdings.length; j = j + 1) {
				if (holdings[i].symbol === holdings[j].symbol) {
					throw new Error("portfolio cannot have duplicate securities");
				}
			}
		}
		this._holdings = [...holdings]; // prevents changing holdings directly
	}

	// getHoldings refactored
	get holdings(): HoldingClass[] {
		return [...this._holdings];
	}

	// findHolding refactored
	// undefined means the symbol was not found
	findHolding(symbol: string): Result<HoldingClass, string> {
		const found = this._holdings.find((h) => h.symbol === symbol);
		if (found === undefined) {
			return { ok: false, error: "stock does not exist in current portfolio" };
		}
		return { ok: true, value: found };
		}
	

	// buyShares refactored
	buyShares(symbol: string, shares: number, price: number): Result<PortfolioClass, string> {
		if (symbol === "") {
			return { ok: false, error: "symbol cannot be empty" };
		} else if (shares <= 0) {
			return { ok: false, error: "number of shares cannot be zero or negative" };
		} else if (price <= 0) {
			return { ok: false, error: "price cannot be zero or negative" };
		} else if (this.findHolding(symbol).ok === true) {
			const updated = this.holdings.map((holding: HoldingClass) => {
				if (holding.symbol !== symbol) return holding;
				const newShares = holding.shares + shares;
				const newAvg = (holding.shares * holding.avgCostPerShare + shares * price) / newShares;
				return new HoldingClass(holding.symbol, newShares, newAvg);
			});
			return { ok: true, value: new PortfolioClass(updated) };
		} else {
			return { ok: true, value: new PortfolioClass([...this._holdings, new HoldingClass(symbol, shares, price)]) };
		}
	}
}

// STORY 1 FUNCTION
// S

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
		return [...portfolio.holdings];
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
	const found = portfolio.holdings.find((h) => h.symbol === symbol);
	if (found === undefined) {
		return { ok: false, error: "stock does not exist in current portfolio" };
	}
	return { ok: true, value: { ...found } };
}

// STORY 2 FUNCTIONS

/**
 * Buying new shares into existing portfolio, either a new
 * security or more shares of an existing holding
 *
 * Preconditions:
 * - Portfolio satisfies all Portfolio invariants
 *
 * Postconditions:
 *
 *
 * @param portfolio the portfolio we buy new shares into
 * @param symbol the symbol of the stock we are buying
 * @param shares the number of shares of the stock we are buying
 * @param price the price per share of the stock we are buying
 * @returns the a list of all holdings in portfolio, or an empty list if an empty portfolio
 */
export function buyShares(
	portfolio: Portfolio,
	symbol: string,
	shares: number,
	price: number,
): Result<Portfolio, string> {
	if (symbol === "") {
		return { ok: false, error: "symbol cannot be empty" };
	} else if (shares <= 0) {
		return { ok: false, error: "number of shares cannot be zero or negative" };
	} else if (price <= 0) {
		return { ok: false, error: "price cannot be zero or negative" };
	} else if (portfolio.holdings.length === 0) {
		return { ok: true, value: { holdings: [unwrap(makeHolding(symbol, shares, price))] } };
	} else if (findHolding(portfolio, symbol).ok === true) {
		const updated = portfolio.holdings.map((holding: Holding) => {
			if (holding.symbol !== symbol) return holding;
			const newShares = holding.shares + shares;
			const newAvg = (holding.shares * holding.avgCostPerShare + shares * price) / newShares;
			return { symbol: holding.symbol, shares: newShares, avgCostPerShare: newAvg };
		});
		return { ok: true, value: { holdings: updated } };
	} else {
		return { ok: true, value: { holdings: [...portfolio.holdings, unwrap(makeHolding(symbol, shares, price))] } };
	}
}

// STORY 3 Functions

/**
 * Selling shares from the holdings of our portfolio
 *
 * Preconditions:
 * - Portfolio satisfies all Portfolio invariants
 *
 * Postconditions:
 *
 *
 * @param portfolio the portfolio we are selling shares from
 * @param symbol the symbol of the stock we are selling
 * @param shares the number of shares of the stock we are selling
 * @returns an updated portfolio of with our reduced positions, or error message
 */
export function sellShares(portfolio: Portfolio, symbol: string, shares: number): Result<Portfolio, string> {
	const found = findHolding(portfolio, symbol);
	if (shares <= 0) {
		return { ok: false, error: "cannot sell zero or negative shares" };
	} else if (found.ok === false) {
		return { ok: false, error: "cannot sell shares from a security you do not own" };
	} else if (found.value.shares < shares) {
		return { ok: false, error: "cannot sell more shares than you own" };
	} else if (found.value.shares === shares) {
		return {
			ok: true,
			value: { holdings: portfolio.holdings.filter((holding: Holding) => holding.symbol !== symbol) },
		};
	} else {
		const updated = portfolio.holdings.map((holding: Holding) => {
			if (holding.symbol !== symbol) return holding;
			return { symbol: holding.symbol, shares: holding.shares - shares, avgCostPerShare: holding.avgCostPerShare };
		});
		return { ok: true, value: { holdings: updated } };
	}
}

// STORY 4 Functions

// current price per share with the key of the associated stock symbol
// This data type is for caller supplied current prices, later iterations of this
// software can use APIs to supply the current stock prices online

export type Prices = Record<string, number>;

/**
 * Calculating the total value of my stock portfolio
 *
 * Preconditions:
 * - Portfolio satisfies all Portfolio invariants
 *
 * Postconditions:
 *
 *
 * @param portfolio the portfolio we are calculating our total
 * @param prices the current prices of our respective holdings
 * @returns the total value of stock portfolio in USD, or error message
 */
export function getTotalValue(portfolio: Portfolio, prices: Prices): Result<number, string> {
	if (portfolio.holdings.length === 0) {
		return { ok: false, error: "portfolio holdings cannot be empty" };
	}
	let totalvalue = 0;
	for (const holding of portfolio.holdings) {
		const price = prices[holding.symbol];
		if (price === undefined) {
			return { ok: false, error: "missing current price for " + holding.symbol };
		} else {
			totalvalue = totalvalue + price * holding.shares;
		}
	}
	return { ok: true, value: totalvalue };
}

/**
 * Calculating the weight of every security in my portfolio,
 * the weights should add up to 1
 *
 * Preconditions:
 * - Portfolio satisfies all Portfolio invariants
 *
 * Postconditions:
 *
 *
 * @param portfolio the we are calculating our stock weights from
 * @param prices the current prices of our respective holdings
 * @returns an record that shows each security and each respective weight, or an error message
 *
 */
export function getWeights(portfolio: Portfolio, prices: Prices): Result<Record<string, number>, string> {
	const total = getTotalValue(portfolio, prices);
	if (portfolio.holdings.length === 0) {
		return { ok: false, error: "portfolio holdings cannot be empty" };
	} else if (!total.ok) {
		return total;
	} else {
		const weights: Record<string, number> = {};
		for (const holding of portfolio.holdings) {
			weights[holding.symbol] = (holding.shares * prices[holding.symbol]) / total.value;
		}
		return { ok: true, value: weights };
	}
}

/**
 * Calculating total return of portfolio in dollars and in percentage
 *
 * Preconditions:
 * - Portfolio satisfies all Portfolio invariants
 *
 * Postconditions:
 *
 *
 * @param portfolio the portfolio we are calculating returns from
 * @param prices the current prices of our respective holdings
 * @returns a record that shows the dollar and percentage return, or error message
 *
 */
export function getPortfolioReturns(
	portfolio: Portfolio,
	prices: Prices,
): Result<{ dollarReturn: number; percentReturn: number }, string> {
	const total = getTotalValue(portfolio, prices);
	if (portfolio.holdings.length === 0) {
		return { ok: false, error: "portfolio holdings cannot be empty" };
	} else if (!total.ok) {
		return total;
	} else {
		let totalcost = 0;
		for (const holding of portfolio.holdings) {
			totalcost = totalcost + holding.shares * holding.avgCostPerShare;
		}
		return {
			ok: true,
			value: { dollarReturn: total.value - totalcost, percentReturn: (total.value - totalcost) / totalcost },
		};
	}
}
