/**
 * A holding of one stock in the portfolio.
 *
 * INVARIANTS:
 * - symbol is a non-empty string
 * - shares is a positive number
 * - avgCostPerShare is a positive number
 */

export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

export function unwrap<T, E>(result: Result<T, E>): T {
	if (result.ok) return result.value;
	throw new Error("unwrapped an error Result");
}

/** Current price per share, keyed by symbol. Callers supply these prices. */
export type Prices = Record<string, number>;

export type Currency = "CAD" | "USD";

export type Transaction = {
	type: "buy" | "sell";
	symbol: string;
	shares: number;
	price?: number;
	currency?: Currency;
};

export type HoldingReturn = { dollarReturn: number; percentReturn: number };

export type HoldingReturnWithCurrency = HoldingReturn & { currency: Currency };

export function parseCurrency(value: unknown): Result<Currency, string> {
	if (value !== "CAD" && value !== "USD") {
		return { ok: false, error: 'currency must be "CAD" or "USD"' };
	}
	return { ok: true, value: value };
}

function resolveFxRate(holdings: Holding[], fxRate: number | undefined): Result<number, string> {
	const needsFx = holdings.some((holding) => holding.currency === "USD");
	if (!needsFx) {
		return { ok: true, value: 1 };
	}
	if (fxRate === undefined) {
		return { ok: false, error: "fxRate query parameter is required when the portfolio holds USD securities" };
	}
	if (Number.isFinite(fxRate) === false || fxRate <= 0) {
		return { ok: false, error: "fxRate must be a positive number" };
	}
	return { ok: true, value: fxRate };
}

function amountToCad(amount: number, currency: Currency, fxRate: number): number {
	const cad = currency === "USD" ? amount * fxRate : amount;
	return Math.round(cad * 100) / 100;
}

export class Holding {
	private _symbol: string;
	private _shares: number;
	private _avgCostPerShare: number;
	private _currency: Currency;

	public constructor(symbol: string, shares: number, avgCostPerShare: number, currency: Currency = "CAD") {
		if (symbol === "") {
			throw new Error("symbol cannot be empty");
		}
		if (shares <= 0) {
			throw new Error("shares cannot be zero or negative");
		}
		if (avgCostPerShare <= 0) {
			throw new Error("average cost per share cannot be zero or negative");
		}
		if (currency !== "CAD" && currency !== "USD") {
			throw new Error('currency must be "CAD" or "USD"');
		}
		this._symbol = symbol;
		this._shares = shares;
		this._avgCostPerShare = avgCostPerShare;
		this._currency = currency;
	}

	public get symbol(): string {
		return this._symbol;
	}
	public get shares(): number {
		return this._shares;
	}
	public get avgCostPerShare(): number {
		return this._avgCostPerShare;
	}
	public get currency(): Currency {
		return this._currency;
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

	public constructor(holdings: Holding[], transactions: Transaction[] = []) {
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
	 * Returns a fresh list of all portfolio holdings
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
	public get holdings(): Holding[] {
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
	public get transactions(): Transaction[] {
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
	public findHolding(symbol: string): Result<Holding, string> {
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
	public buyShares(symbol: string, shares: number, price: number, currency: Currency): Result<Portfolio, string> {
		if (symbol === "") {
			return { ok: false, error: "symbol cannot be empty" };
		} else if (shares <= 0) {
			return { ok: false, error: "number of shares cannot be zero or negative" };
		} else if (price <= 0) {
			return { ok: false, error: "price cannot be zero or negative" };
		} else if (currency !== "CAD" && currency !== "USD") {
			return { ok: false, error: 'currency must be "CAD" or "USD"' };
		} else if (this.findHolding(symbol).ok === true) {
			const existing = this.findHolding(symbol);
			if (existing.ok === false) {
				return existing;
			}
			if (existing.value.currency !== currency) {
				return {
					ok: false,
					error: "cannot buy shares in a different currency than the existing holding",
				};
			}
			const updated = this.holdings.map((holding: Holding) => {
				if (holding.symbol !== symbol) {
					return holding;
				}
				const newShares = holding.shares + shares;
				const newAvg = (holding.shares * holding.avgCostPerShare + shares * price) / newShares;
				return new Holding(holding.symbol, newShares, newAvg, holding.currency);
			});
			const newTransactions: Transaction[] = [
				...this._transactions,
				{ type: "buy", symbol: symbol, shares: shares, price: price, currency: currency },
			];
			return { ok: true, value: new Portfolio(updated, newTransactions) };
		} else {
			const newTransactions: Transaction[] = [
				...this._transactions,
				{ type: "buy", symbol: symbol, shares: shares, price: price, currency: currency },
			];
			return {
				ok: true,
				value: new Portfolio([...this._holdings, new Holding(symbol, shares, price, currency)], newTransactions),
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
	public sellShares(symbol: string, shares: number): Result<Portfolio, string> {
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
				return new Holding(holding.symbol, holding.shares - shares, holding.avgCostPerShare, holding.currency);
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
	public getTotalValue(prices: Prices, fxRate?: number): Result<number, string> {
		if (this._holdings.length === 0) {
			return { ok: false, error: "portfolio holdings cannot be empty" };
		}
		const fx = resolveFxRate(this._holdings, fxRate);
		if (fx.ok === false) {
			return fx;
		}
		let totalvalue = 0;
		for (const holding of this._holdings) {
			const price = prices[holding.symbol];
			if (price === undefined) {
				return { ok: false, error: "missing current price for " + holding.symbol };
			}
			totalvalue = totalvalue + amountToCad(price * holding.shares, holding.currency, fx.value);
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
	public getWeights(prices: Prices, fxRate?: number): Result<Record<string, number>, string> {
		const total = this.getTotalValue(prices, fxRate);
		if (this._holdings.length === 0) {
			return { ok: false, error: "portfolio holdings cannot be empty" };
		} else if (!total.ok) {
			return total;
		} else {
			const fx = resolveFxRate(this._holdings, fxRate);
			if (fx.ok === false) {
				return fx;
			}
			const weights: Record<string, number> = {};
			for (const holding of this._holdings) {
				const price = prices[holding.symbol] as number;
				const valueCad = amountToCad(holding.shares * price, holding.currency, fx.value);
				weights[holding.symbol] = valueCad / total.value;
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
	public getPortfolioReturns(prices: Prices, fxRate?: number): Result<HoldingReturn, string> {
		const total = this.getTotalValue(prices, fxRate);
		if (this._holdings.length === 0) {
			return { ok: false, error: "portfolio holdings cannot be empty" };
		} else if (!total.ok) {
			return total;
		} else {
			const fx = resolveFxRate(this._holdings, fxRate);
			if (fx.ok === false) {
				return fx;
			}
			let totalcost = 0;
			for (const holding of this._holdings) {
				totalcost = totalcost + amountToCad(holding.shares * holding.avgCostPerShare, holding.currency, fx.value);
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
	public getPerHoldingReturns(prices: Prices): Result<Record<string, HoldingReturnWithCurrency>, string> {
		if (this._holdings.length === 0) {
			return { ok: false, error: "portfolio holdings cannot be empty" };
		}
		const returns: Record<string, HoldingReturnWithCurrency> = {};
		for (const holding of this._holdings) {
			const price = prices[holding.symbol];
			if (price === undefined) {
				return { ok: false, error: `Missing price for holding ${holding.symbol}` };
			}
			const costbasis = holding.shares * holding.avgCostPerShare;
			const holdingvalue = holding.shares * price;
			const dollarreturn = holdingvalue - costbasis;
			const percentreturn = dollarreturn / costbasis;
			returns[holding.symbol] = {
				dollarReturn: dollarreturn,
				percentReturn: percentreturn,
				currency: holding.currency,
			};
		}
		return { ok: true, value: returns };
	}
}
