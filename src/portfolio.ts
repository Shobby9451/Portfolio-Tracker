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

// current price per share with the key of the associated stock symbol
// This data type is for caller supplied current prices, later iterations of this
// software can use APIs to supply the current stock prices online

export type Prices = Record<string, number>;

export type Transaction = { type: "buy" | "sell"; symbol: string; shares: number; price?: number };

export class Holding {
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
 * An investor's portfolio made up of different holdings and a
 * list of transactions that record the past transactions the investor made
 *
 * INVARIANTS:
 * - Holdings satisfy Holding invariants
 * - No duplicate symbols within a portfolio
 */
export class Portfolio {
	private _holdings: Holding[];
	private _transactions: Transaction[];

	constructor(holdings: Holding[], transactions: Transaction[] = []) {
		for (let i = 0; i < holdings.length; i = i + 1) {
			for (let j = i + 1; j < holdings.length; j = j + 1) {
				if (holdings[i].symbol === holdings[j].symbol) {
					throw new Error("portfolio cannot have duplicate securities");
				}
			}
		}
		this._holdings = [...holdings]; // prevents changing holdings directly
		this._transactions = [...transactions];
	}

	/**
	 * Returns a fresh list of all porfolio holdings
	 *
	 *
	 * Preconditions:
	 * - Portfolio satisfies all Portfolio invariants
	 *
	 * Postconditions:
	 * - returns a list of valid holdings
	 *
	 * @returns the a list of all holdings in portfolio, or an empty list if an empty portfolio
	 */
	get holdings(): Holding[] {
		return [...this._holdings];
	}

	/**
	 * Returns a fresh list of all transactions
	 *
	 *
	 * Preconditions:
	 * - Portfolio satisfies all Portfolio invariants
	 *
	 * Postconditions:
	 * - returns a list of valid transactions
	 *
	 * @returns the a list of all transactions in portfolio, or an empty list currently no transactions
	 */
	get transactions(): Transaction[] {
		return [...this._transactions];
	}

	/**
	 * Returns a the specific holding from a portfolio given a stock symbol or error message
	 *
	 *
	 *
	 *
	 * @param symbol the stock symbol we are looking for in our portfolio
	 * @returns returns the holding of the stock we are looking for or an error message
	 *
	 */
	findHolding(symbol: string): Result<Holding, string> {
		const found = this._holdings.find((h) => h.symbol === symbol);
		if (found === undefined) {
			return { ok: false, error: "stock does not exist in current portfolio" };
		}
		return { ok: true, value: found };
	}

	/**
	 * Buying new shares into existing portfolio, either a new
	 * security or more shares of an existing holding
	 *
	 *
	 * Preconditions:
	 * - Portfolio satisfies all Portfolio invariants
	 *
	 * @param symbol the symbol of the stock we are buying
	 * @param shares the number of shares of the stock we are buying
	 * @param price the price per share of the stock we are buying
	 * @returns the a list of all holdings in portfolio, or an empty list if an empty portfolio
	 */
	buyShares(symbol: string, shares: number, price: number): Result<Portfolio, string> {
		if (symbol === "") {
			return { ok: false, error: "symbol cannot be empty" };
		} else if (shares <= 0) {
			return { ok: false, error: "number of shares cannot be zero or negative" };
		} else if (price <= 0) {
			return { ok: false, error: "price cannot be zero or negative" };
		} else if (this.findHolding(symbol).ok === true) {
			// if findHolding can find it, then ...
			const updated = this.holdings.map((holding: Holding) => {
				if (holding.symbol !== symbol) return holding;
				const newShares = holding.shares + shares;
				const newAvg = (holding.shares * holding.avgCostPerShare + shares * price) / newShares;
				return new Holding(holding.symbol, newShares, newAvg);
			});
			const newTransactions: Transaction[] = [
				...this._transactions,
				{ type: "buy", symbol: symbol, shares: shares, price: price },
			];
			return { ok: true, value: new Portfolio(updated, newTransactions) }; // create new portfolio with new transaction added to transactions field
		} else {
			const newTransactions: Transaction[] = [
				...this._transactions,
				{ type: "buy", symbol: symbol, shares: shares, price: price },
			];
			return {
				ok: true,
				value: new Portfolio([...this._holdings, new Holding(symbol, shares, price)], newTransactions),
			};
		}
	}
	/**
	 * Selling shares from the holdings of our portfolio
	 *
	 *
	 *
	 * Preconditions:
	 * - Portfolio satisfies all Portfolio invariants
	 *
	 * @param symbol the symbol of the stock we are selling
	 * @param shares the number of shares of the stock we are selling
	 * @returns an updated portfolio of with our reduced positions, or error message
	 */
	sellShares(symbol: string, shares: number): Result<Portfolio, string> {
		const found = this.findHolding(symbol);
		if (shares <= 0) {
			return { ok: false, error: "cannot sell zero or negative shares" };
		} else if (found.ok === false) {
			return { ok: false, error: "cannot sell shares from a security you do not own" };
		} else if (found.value.shares < shares) {
			return { ok: false, error: "cannot sell more shares than you own" };
		} else if (found.value.shares === shares) {
			const newTransactions: Transaction[] = [...this._transactions, { type: "sell", symbol: symbol, shares: shares }];
			return {
				ok: true,
				value: new Portfolio(
					this._holdings.filter((holding: Holding) => holding.symbol !== symbol),
					newTransactions,
				),
			};
		} else {
			const updated = this._holdings.map((holding: Holding) => {
				if (holding.symbol !== symbol) return holding;
				return new Holding(holding.symbol, holding.shares - shares, holding.avgCostPerShare);
			});
			const newTransactions: Transaction[] = [...this._transactions, { type: "sell", symbol: symbol, shares: shares }];
			return { ok: true, value: new Portfolio(updated, newTransactions) };
		}
	}

	/**
	 * Calculating the total value of my stock portfolio
	 *
	 *  Preconditions:
	 * - Portfolio satisfies all Portfolio invariants
	 *
	 *
	 *
	 * @param prices the current prices of our respective holdings
	 * @returns the total value of stock portfolio in USD, or error message
	 */
	getTotalValue(prices: Prices): Result<number, string> {
		if (this._holdings.length === 0) {
			return { ok: false, error: "portfolio holdings cannot be empty" };
		}
		let totalvalue = 0;
		for (const holding of this._holdings) {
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
	 *  Preconditions:
	 * - Portfolio satisfies all Portfolio invariants
	 *
	 *
	 *
	 * @param prices the current prices of our respective holdings
	 *@returns an record that shows each security and each respective weight, or an error message
	 */
	getWeights(prices: Prices): Result<Record<string, number>, string> {
		const total = this.getTotalValue(prices);
		if (this._holdings.length === 0) {
			return { ok: false, error: "portfolio holdings cannot be empty" };
		} else if (!total.ok) {
			return total;
		} else {
			const weights: Record<string, number> = {};
			for (const holding of this._holdings) {
				weights[holding.symbol] = (holding.shares * prices[holding.symbol]) / total.value;
			}
			return { ok: true, value: weights };
		}
	}

	/**
	 * Calculating total return of portfolio in dollars and in percentage
	 *
	 *
	 *  Preconditions:
	 * - Portfolio satisfies all Portfolio invariants
	 *
	 *
	 *
	 * @param prices the current prices of our respective holdings
	 * @returns a record that shows the dollar and percentage return, or error message
	 */
	getPortfolioReturns(prices: Prices): Result<{ dollarReturn: number; percentReturn: number }, string> {
		const total = this.getTotalValue(prices);
		if (this._holdings.length === 0) {
			return { ok: false, error: "portfolio holdings cannot be empty" };
		} else if (!total.ok) {
			return total;
		} else {
			let totalcost = 0;
			for (const holding of this._holdings) {
				totalcost = totalcost + holding.shares * holding.avgCostPerShare;
			}
			return {
				ok: true,
				value: { dollarReturn: total.value - totalcost, percentReturn: (total.value - totalcost) / totalcost },
			};
		}
	}

	/**
	 * Calculating the return of each individual holding
	 *
	 *
	 *  Preconditions:
	 * - Portfolio satisfies all Portfolio invariants
	 *
	 *
	 *
	 * @param prices the current prices of our respective holdings
	 * @returns a record that shows the stock holding symbol with its respective dollar and percentage return, or an error message
	 */
	getPerHoldingReturns(
		prices: Prices,
	): Result<Record<string, { dollarReturn: number; percentReturn: number }>, string> {
		if (this._holdings.length === 0) {
			return { ok: false, error: "portfolio holdings cannot be empty" };
		}
		const returns: Record<string, { dollarReturn: number; percentReturn: number }> = {};
		for (const holding of this._holdings) {
			const price = prices[holding.symbol]; // accessing the price for each holding in our prices record
			if (price === undefined) {
				return { ok: false, error: `Missing price for holding ${holding.symbol}` };
			}
			const costbasis = holding.shares * holding.avgCostPerShare;
			const holdingvalue = holding.shares * price; // current value using price record
			const dollarreturn = holdingvalue - costbasis;
			const percentreturn = dollarreturn / costbasis;
			returns[holding.symbol] = { dollarReturn: dollarreturn, percentReturn: percentreturn };
		}
		return { ok: true, value: returns };
	}
}
