import type { Account, Currency, Result } from "./portfolioTypes";

export function resolveFxRate(holdings: { currency: Currency }[], fxRate: number | undefined): Result<number, string> {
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

export function amountToCad(amount: number, currency: Currency, fxRate: number): number {
	const cad = currency === "USD" ? amount * fxRate : amount;
	return Math.round(cad * 100) / 100;
}

export function scopeHoldings<T extends { account: Account }>(holdings: T[], account?: Account): T[] {
	if (account === undefined) {
		return holdings;
	}
	return holdings.filter((holding) => holding.account === account);
}
