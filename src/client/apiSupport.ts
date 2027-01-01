import type { Result } from "../result";
import type {
	Account,
	Currency,
	FetchLike,
	HoldingData,
	HoldingReturn,
	PerHoldingReturnData,
	TransactionData,
} from "./apiTypes";

export function fieldsOf(value: unknown): Record<string, unknown> | undefined {
	if (typeof value !== "object" || value === null || Array.isArray(value)) {
		return undefined;
	}
	return Object.fromEntries(Object.entries(value));
}

export function stringField(fields: Record<string, unknown>, name: string): Result<string, string> {
	const value = fields[name];
	if (typeof value !== "string") {
		return { ok: false, error: "expected a string for " + name };
	}
	return { ok: true, value: value };
}

export function numberField(fields: Record<string, unknown>, name: string): Result<number, string> {
	const value = fields[name];
	if (typeof value !== "number" || Number.isFinite(value) === false) {
		return { ok: false, error: "expected a number for " + name };
	}
	return { ok: true, value: value };
}

function currencyField(fields: Record<string, unknown>, name: string): Result<Currency, string> {
	const value = fields[name];
	if (value !== "CAD" && value !== "USD") {
		return { ok: false, error: "expected " + name + ' to be "CAD" or "USD"' };
	}
	return { ok: true, value: value };
}

function accountField(fields: Record<string, unknown>, name: string): Result<Account, string> {
	const value = fields[name];
	if (value !== "TFSA" && value !== "FHSA" && value !== "NON_REGISTERED") {
		return { ok: false, error: "expected " + name + ' to be "TFSA", "FHSA", or "NON_REGISTERED"' };
	}
	return { ok: true, value: value };
}

export function toList<T>(value: unknown, toItem: (item: unknown) => Result<T, string>): Result<T[], string> {
	if (Array.isArray(value) === false) {
		return { ok: false, error: "expected a list" };
	}
	const items: T[] = [];
	for (const element of value as unknown[]) {
		const item = toItem(element);
		if (item.ok === false) {
			return item;
		}
		items.push(item.value);
	}
	return { ok: true, value: items };
}

async function bodyOf(response: Response): Promise<unknown> {
	try {
		return await response.json();
	} catch {
		return undefined;
	}
}

function failureMessage(status: number, body: unknown): string {
	const fields = fieldsOf(body);
	if (fields !== undefined && typeof fields.error === "string") {
		return fields.error;
	}
	return "the portfolio service answered with status " + status;
}

export async function getJson(fetchLike: FetchLike, url: string, init?: RequestInit): Promise<Result<unknown, string>> {
	try {
		const response = await fetchLike(url, init);
		const body = await bodyOf(response);
		if (response.ok === false) {
			return { ok: false, error: failureMessage(response.status, body) };
		}
		return { ok: true, value: body };
	} catch (error) {
		return { ok: false, error: "could not reach the portfolio service: " + String(error) };
	}
}

export async function postJson(fetchLike: FetchLike, url: string, body: unknown): Promise<Result<unknown, string>> {
	return await getJson(fetchLike, url, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(body),
	});
}

export async function putJson(fetchLike: FetchLike, url: string, body: unknown): Promise<Result<unknown, string>> {
	return await getJson(fetchLike, url, {
		method: "PUT",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(body),
	});
}

export async function deleteJson(fetchLike: FetchLike, url: string, body: unknown): Promise<Result<unknown, string>> {
	return await getJson(fetchLike, url, {
		method: "DELETE",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(body),
	});
}

export function toHolding(value: unknown): Result<HoldingData, string> {
	const fields = fieldsOf(value);
	if (fields === undefined) {
		return { ok: false, error: "expected a holding object" };
	}
	const symbol = stringField(fields, "symbol");
	const shares = numberField(fields, "shares");
	const avgCostPerShare = numberField(fields, "avgCostPerShare");
	if (symbol.ok === false) return symbol;
	if (shares.ok === false) return shares;
	if (avgCostPerShare.ok === false) return avgCostPerShare;
	const currency = currencyField(fields, "currency");
	if (currency.ok === false) return currency;
	const account = accountField(fields, "account");
	if (account.ok === false) return account;
	return {
		ok: true,
		value: {
			symbol: symbol.value,
			shares: shares.value,
			avgCostPerShare: avgCostPerShare.value,
			currency: currency.value,
			account: account.value,
		},
	};
}

function transactionBase(
	fields: Record<string, unknown>,
): Result<{ type: "buy" | "sell"; symbol: string; shares: number; currency?: Currency; account: Account }, string> {
	const type = stringField(fields, "type");
	const symbol = stringField(fields, "symbol");
	const shares = numberField(fields, "shares");
	if (type.ok === false) return type;
	if (symbol.ok === false) return symbol;
	if (shares.ok === false) return shares;
	if (type.value !== "buy" && type.value !== "sell") {
		return { ok: false, error: "expected type to be 'buy' or 'sell'" };
	}
	let currency: Currency | undefined;
	if (fields.currency !== undefined) {
		const parsed = currencyField(fields, "currency");
		if (parsed.ok === false) return parsed;
		currency = parsed.value;
	}
	const account = accountField(fields, "account");
	if (account.ok === false) return account;
	return {
		ok: true,
		value: { type: type.value, symbol: symbol.value, shares: shares.value, currency, account: account.value },
	};
}

export function toTransaction(value: unknown): Result<TransactionData, string> {
	const fields = fieldsOf(value);
	if (fields === undefined) {
		return { ok: false, error: "expected a transaction object" };
	}
	const base = transactionBase(fields);
	if (base.ok === false) return base;
	if (fields.price === undefined) {
		return { ok: true, value: base.value };
	}
	const price = numberField(fields, "price");
	if (price.ok === false) return price;
	return { ok: true, value: { ...base.value, price: price.value } };
}

export function toNumberRecord(value: unknown): Result<Record<string, number>, string> {
	const fields = fieldsOf(value);
	if (fields === undefined) {
		return { ok: false, error: "expected an object" };
	}
	const record: Record<string, number> = {};
	for (const [key, entry] of Object.entries(fields)) {
		if (typeof entry !== "number" || Number.isFinite(entry) === false) {
			return { ok: false, error: "expected a number for " + key };
		}
		record[key] = entry;
	}
	return { ok: true, value: record };
}

function toHoldingReturn(value: unknown): Result<HoldingReturn, string> {
	const fields = fieldsOf(value);
	if (fields === undefined) {
		return { ok: false, error: "expected a holding return object" };
	}
	const dollarReturn = numberField(fields, "dollarReturn");
	const percentReturn = numberField(fields, "percentReturn");
	if (dollarReturn.ok === false) return dollarReturn;
	if (percentReturn.ok === false) return percentReturn;
	return { ok: true, value: { dollarReturn: dollarReturn.value, percentReturn: percentReturn.value } };
}

function toPerHoldingReturn(value: unknown): Result<PerHoldingReturnData, string> {
	const base = toHoldingReturn(value);
	if (base.ok === false) {
		return base;
	}
	const fields = fieldsOf(value);
	if (fields === undefined) {
		return { ok: false, error: "expected a holding return object" };
	}
	const symbol = stringField(fields, "symbol");
	const account = accountField(fields, "account");
	const currency = currencyField(fields, "currency");
	if (symbol.ok === false) return symbol;
	if (account.ok === false) return account;
	if (currency.ok === false) return currency;
	return {
		ok: true,
		value: { ...base.value, symbol: symbol.value, account: account.value, currency: currency.value },
	};
}

export function toPerHoldingReturnList(value: unknown): Result<PerHoldingReturnData[], string> {
	return toList(value, toPerHoldingReturn);
}

export function toHoldingReturnBody(value: unknown): Result<HoldingReturn, string> {
	return toHoldingReturn(value);
}
