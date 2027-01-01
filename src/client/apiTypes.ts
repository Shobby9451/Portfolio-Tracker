export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

export type Currency = "CAD" | "USD";

export type Account = "TFSA" | "FHSA" | "NON_REGISTERED";

export type HoldingData = {
	symbol: string;
	shares: number;
	avgCostPerShare: number;
	currency: Currency;
	account: Account;
};

export type TransactionData = {
	type: "buy" | "sell";
	symbol: string;
	shares: number;
	price?: number;
	currency?: Currency;
	account: Account;
};

export type Prices = Record<string, number>;

export type LivePricesResponse = {
	prices: Prices;
	errors?: Record<string, string>;
};

export type HoldingReturn = {
	dollarReturn: number;
	percentReturn: number;
};

export type PerHoldingReturnData = HoldingReturn & {
	symbol: string;
	account: Account;
	currency: Currency;
};

export function holdingPositionKey(symbol: string, account: Account): string {
	return symbol + "@" + account;
}
