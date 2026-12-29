export type {
	Account,
	Currency,
	HoldingReturn,
	PerHoldingReturn,
	Prices,
	Result,
	Transaction,
} from "./portfolioTypes";
export { holdingPositionKey, parseAccount, parseCurrency, unwrap } from "./portfolioTypes";

import {
	type Account,
	type Currency,
	type HoldingReturn,
	holdingPositionKey,
	type PerHoldingReturn,
	type Prices,
	type Result,
	type Transaction,
} from "./portfolioTypes";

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

function scopeHoldings(holdings: Holding[], account?: Account): Holding[] {
	if (account === undefined) {
		return holdings;
	}
	return holdings.filter((holding) => holding.account === account);
}

export class Holding {
	private _symbol: string;
	private _shares: number;
	private _avgCostPerShare: number;
	private _currency: Currency;
	private _account: Account;

	public constructor(
		symbol: string,
		shares: number,
		avgCostPerShare: number,
		currency: Currency = "CAD",
		account: Account = "NON_REGISTERED",
	) {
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
		if (account !== "TFSA" && account !== "FHSA" && account !== "NON_REGISTERED") {
			throw new Error('account must be "TFSA", "FHSA", or "NON_REGISTERED"');
		}
		this._symbol = symbol;
		this._shares = shares;
		this._avgCostPerShare = avgCostPerShare;
		this._currency = currency;
		this._account = account;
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
	public get account(): Account {
		return this._account;
	}
}

export class Portfolio {
	private _holdings: Holding[];
	private _transactions: Transaction[];

	public constructor(holdings: Holding[], transactions: Transaction[] = []) {
		for (let i = 0; i < holdings.length; i = i + 1) {
			for (let j = i + 1; j < holdings.length; j = j + 1) {
				if (holdings[i].symbol === holdings[j].symbol && holdings[i].account === holdings[j].account) {
					throw new Error("portfolio cannot have duplicate symbol and account");
				}
			}
		}
		this._holdings = [...holdings];
		this._transactions = [...transactions];
	}

	public get holdings(): Holding[] {
		return [...this._holdings];
	}

	public get transactions(): Transaction[] {
		return [...this._transactions];
	}

	public findHolding(symbol: string, account: Account): Result<Holding, string> {
		const found = this._holdings.find((h) => h.symbol === symbol && h.account === account);
		if (found === undefined) {
			return { ok: false, error: "stock does not exist in current portfolio" };
		}
		return { ok: true, value: found };
	}

	public buyShares(
		symbol: string,
		shares: number,
		price: number,
		currency: Currency,
		account: Account,
	): Result<Portfolio, string> {
		if (symbol === "") {
			return { ok: false, error: "symbol cannot be empty" };
		}
		if (shares <= 0) {
			return { ok: false, error: "number of shares cannot be zero or negative" };
		}
		if (price <= 0) {
			return { ok: false, error: "price cannot be zero or negative" };
		}
		if (currency !== "CAD" && currency !== "USD") {
			return { ok: false, error: 'currency must be "CAD" or "USD"' };
		}
		if (account !== "TFSA" && account !== "FHSA" && account !== "NON_REGISTERED") {
			return { ok: false, error: 'account must be "TFSA", "FHSA", or "NON_REGISTERED"' };
		}
		const existing = this.findHolding(symbol, account);
		if (existing.ok === true) {
			if (existing.value.currency !== currency) {
				return {
					ok: false,
					error: "cannot buy shares in a different currency than the existing holding",
				};
			}
			const updated = this.holdings.map((holding: Holding) => {
				if (holding.symbol !== symbol || holding.account !== account) {
					return holding;
				}
				const newShares = holding.shares + shares;
				const newAvg = (holding.shares * holding.avgCostPerShare + shares * price) / newShares;
				return new Holding(holding.symbol, newShares, newAvg, holding.currency, holding.account);
			});
			const newTransactions: Transaction[] = [
				...this._transactions,
				{ type: "buy", symbol, shares, price, currency, account },
			];
			return { ok: true, value: new Portfolio(updated, newTransactions) };
		}
		const newTransactions: Transaction[] = [
			...this._transactions,
			{ type: "buy", symbol, shares, price, currency, account },
		];
		return {
			ok: true,
			value: new Portfolio([...this._holdings, new Holding(symbol, shares, price, currency, account)], newTransactions),
		};
	}

	public sellShares(symbol: string, shares: number, account: Account): Result<Portfolio, string> {
		if (shares <= 0) {
			return { ok: false, error: "cannot sell zero or negative shares" };
		}
		const found = this.findHolding(symbol, account);
		if (found.ok === false) {
			const sameSymbol = this._holdings.filter((h) => h.symbol === symbol);
			if (sameSymbol.length > 0) {
				const heldIn = sameSymbol.map((h) => h.account).join(", ");
				return { ok: false, error: `symbol is not held in ${account}; held in ${heldIn}` };
			}
			return { ok: false, error: "cannot sell shares from a security you do not own" };
		}
		if (found.value.shares < shares) {
			return { ok: false, error: "cannot sell more shares than you own" };
		}
		if (found.value.shares === shares) {
			const newTransactions: Transaction[] = [...this._transactions, { type: "sell", symbol, shares, account }];
			return {
				ok: true,
				value: new Portfolio(
					this._holdings.filter((h) => !(h.symbol === symbol && h.account === account)),
					newTransactions,
				),
			};
		}
		const updated = this._holdings.map((holding: Holding) => {
			if (holding.symbol !== symbol || holding.account !== account) {
				return holding;
			}
			return new Holding(holding.symbol, holding.shares - shares, holding.avgCostPerShare, holding.currency, account);
		});
		const newTransactions: Transaction[] = [...this._transactions, { type: "sell", symbol, shares, account }];
		return { ok: true, value: new Portfolio(updated, newTransactions) };
	}

	public getTotalValue(prices: Prices, fxRate?: number, account?: Account): Result<number, string> {
		const active = scopeHoldings(this._holdings, account);
		if (active.length === 0) {
			return { ok: false, error: "portfolio holdings cannot be empty" };
		}
		const fx = resolveFxRate(active, fxRate);
		if (fx.ok === false) {
			return fx;
		}
		let totalvalue = 0;
		for (const holding of active) {
			const price = prices[holding.symbol];
			if (price === undefined) {
				return { ok: false, error: "missing current price for " + holding.symbol };
			}
			totalvalue = totalvalue + amountToCad(price * holding.shares, holding.currency, fx.value);
		}
		return { ok: true, value: totalvalue };
	}

	public getWeights(prices: Prices, fxRate?: number, account?: Account): Result<Record<string, number>, string> {
		const active = scopeHoldings(this._holdings, account);
		if (active.length === 0) {
			return { ok: false, error: "portfolio holdings cannot be empty" };
		}
		const total = this.getTotalValue(prices, fxRate, account);
		if (!total.ok) {
			return total;
		}
		const fx = resolveFxRate(active, fxRate);
		if (fx.ok === false) {
			return fx;
		}
		const weights: Record<string, number> = {};
		for (const holding of active) {
			const price = prices[holding.symbol] as number;
			const valueCad = amountToCad(holding.shares * price, holding.currency, fx.value);
			weights[holdingPositionKey(holding.symbol, holding.account)] = valueCad / total.value;
		}
		return { ok: true, value: weights };
	}

	public getPortfolioReturns(prices: Prices, fxRate?: number, account?: Account): Result<HoldingReturn, string> {
		const active = scopeHoldings(this._holdings, account);
		if (active.length === 0) {
			return { ok: false, error: "portfolio holdings cannot be empty" };
		}
		const total = this.getTotalValue(prices, fxRate, account);
		if (!total.ok) {
			return total;
		}
		const fx = resolveFxRate(active, fxRate);
		if (fx.ok === false) {
			return fx;
		}
		let totalcost = 0;
		for (const holding of active) {
			totalcost = totalcost + amountToCad(holding.shares * holding.avgCostPerShare, holding.currency, fx.value);
		}
		return {
			ok: true,
			value: { dollarReturn: total.value - totalcost, percentReturn: (total.value - totalcost) / totalcost },
		};
	}

	public getPerHoldingReturns(prices: Prices): Result<PerHoldingReturn[], string> {
		if (this._holdings.length === 0) {
			return { ok: false, error: "portfolio holdings cannot be empty" };
		}
		const returns: PerHoldingReturn[] = [];
		for (const holding of this._holdings) {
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
}
