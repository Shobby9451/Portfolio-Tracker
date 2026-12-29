import { type Account, type Prices, parseAccount } from "../portfolio";
import type { Result } from "../result";

export function parsePricesAndFx(query: Record<string, string | undefined>): Result<
	{
		prices: Prices;
		fxRate?: number;
		account?: Account;
	},
	string
> {
	const prices: Prices = {};
	let fxRate: number | undefined;
	let account: Account | undefined;
	for (const [key, value] of Object.entries(query)) {
		if (value === undefined) {
			continue;
		}
		if (key === "fxRate") {
			const rate = Number(value);
			if (Number.isNaN(rate)) {
				return { ok: false, error: "fxRate must be a number" };
			}
			fxRate = rate;
			continue;
		}
		if (key === "account") {
			const parsed = parseAccount(value);
			if (parsed.ok === false) {
				return { ok: false, error: parsed.error };
			}
			account = parsed.value;
			continue;
		}
		const price = Number(value);
		if (Number.isNaN(price)) {
			return { ok: false, error: "price for " + key + " must be a number" };
		}
		prices[key] = price;
	}
	return { ok: true, value: { prices, fxRate, account } };
}
