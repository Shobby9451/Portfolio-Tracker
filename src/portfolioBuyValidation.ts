import type { Account, Currency, Result } from "./portfolioTypes";

export function validateBuySharesInput(
	symbol: string,
	shares: number,
	price: number,
	currency: Currency,
	account: Account,
): Result<void, string> {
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
	return { ok: true, value: undefined };
}
