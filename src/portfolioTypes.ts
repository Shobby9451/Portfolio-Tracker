export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

export function unwrap<T, E>(result: Result<T, E>): T {
	if (result.ok) return result.value;
	throw new Error("unwrapped an error Result");
}

export type Prices = Record<string, number>;

export type Currency = "CAD" | "USD";

export type Account = "TFSA" | "FHSA" | "NON_REGISTERED";

export type Transaction = {
	type: "buy" | "sell";
	symbol: string;
	shares: number;
	price?: number;
	currency?: Currency;
	account: Account;
};

export type HoldingReturn = { dollarReturn: number; percentReturn: number };

export type PerHoldingReturn = HoldingReturn & {
	symbol: string;
	account: Account;
	currency: Currency;
};

export function parseCurrency(value: unknown): Result<Currency, string> {
	if (value !== "CAD" && value !== "USD") {
		return { ok: false, error: 'currency must be "CAD" or "USD"' };
	}
	return { ok: true, value: value };
}

export function parseAccount(value: unknown): Result<Account, string> {
	if (value !== "TFSA" && value !== "FHSA" && value !== "NON_REGISTERED") {
		return { ok: false, error: 'account must be "TFSA", "FHSA", or "NON_REGISTERED"' };
	}
	return { ok: true, value: value };
}

export function holdingPositionKey(symbol: string, account: Account): string {
	return symbol + "@" + account;
}
