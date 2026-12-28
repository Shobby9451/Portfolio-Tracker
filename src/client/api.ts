import type { Result } from "../result";

export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

export type HoldingData = {
	symbol: string;
	shares: number;
	avgCostPerShare: number;
};

export type TransactionData = {
	type: "buy" | "sell";
	symbol: string;
	shares: number;
	price?: number;
};

export type Prices = Record<string, number>;

export type HoldingReturn = {
	dollarReturn: number;
	percentReturn: number;
};

function pricesQuery(prices: Prices): string {
	return new URLSearchParams(Object.entries(prices).map(([symbol, price]) => [symbol, String(price)])).toString();
}
/**
 *
 *
 * The fields of a JSON object.
 *
 * @param {unknown} value a parsed JSON value
 * @returns {Record<string, unknown> | undefined} a shallow copy of its fields, or undefined if value
 *   is null, an array, or not an object
 */
function fieldsOf(value: unknown): Record<string, unknown> | undefined {
	if (typeof value !== "object" || value === null || Array.isArray(value)) {
		return undefined;
	}
	return Object.fromEntries(Object.entries(value));
}

/**
 * One field that must be a string.
 *
 * @param {Record<string, unknown>} fields an object's fields
 * @param {string} name the field to read
 * @returns {Result<string, string>} the string, or "expected a string for <name>"
 */
function stringField(fields: Record<string, unknown>, name: string): Result<string, string> {
	const value = fields[name];
	if (typeof value !== "string") {
		return { ok: false, error: "expected a string for " + name };
	}
	return { ok: true, value: value };
}

/**
 * One field that must be a finite number.
 *
 * @param {Record<string, unknown>} fields an object's fields
 * @param {string} name the field to read
 * @returns {Result<number, string>} the number, or "expected a number for <name>"
 */
function numberField(fields: Record<string, unknown>, name: string): Result<number, string> {
	const value = fields[name];
	if (typeof value !== "number" || Number.isFinite(value) === false) {
		return { ok: false, error: "expected a number for " + name };
	}
	return { ok: true, value: value };
}

/**
 * Checks every element of a JSON array with `toItem`, stopping at the first bad one.
 *
 * @param {unknown} value a parsed JSON value
 * @param {(item: unknown) => Result<T, string>} toItem the check for one element
 * @returns {Result<T[], string>} the checked elements, in order, or "expected a list" or the first
 *   bad element's error
 */
function toList<T>(value: unknown, toItem: (item: unknown) => Result<T, string>): Result<T[], string> {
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

/**
 * A response's body, parsed as JSON.
 *
 * @param {Response} response the response
 * @returns {Promise<unknown>} the parsed body, or undefined if it is not JSON; never rejects
 */
async function bodyOf(response: Response): Promise<unknown> {
	try {
		return await response.json();
	} catch {
		return undefined;
	}
}

/**
 * The error message a failure response carries.
 *
 * @param {number} status the response's status code
 * @param {unknown} body the parsed body
 * @returns {string} the body's `error` string, or "the portfolio service answered with status <status>"
 */
function failureMessage(status: number, body: unknown): string {
	const fields = fieldsOf(body);
	if (fields !== undefined && typeof fields.error === "string") {
		return fields.error;
	}
	return "the portfolio service answered with status " + status;
}

/**
 * GETs a relative URL. A network failure, such as the service not running, is an error, not an
 * exception.
 *
 * @param {FetchLike} fetchLike the function to send the request with
 * @param {string} url a relative URL
 * @returns {Promise<Result<unknown, string>>} the parsed body; or the server's error message for a
 *   failure status, or "could not reach the portfolio service: <reason>"; never rejects
 */
async function getJson(fetchLike: FetchLike, url: string, init?: RequestInit): Promise<Result<unknown, string>> {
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

async function postJson(fetchLike: FetchLike, url: string, body: unknown): Promise<Result<unknown, string>> {
	return await getJson(fetchLike, url, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(body),
	});
}

function toHolding(value: unknown): Result<HoldingData, string> {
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
	return { ok: true, value: { symbol: symbol.value, shares: shares.value, avgCostPerShare: avgCostPerShare.value } };
}

function toTransaction(value: unknown): Result<TransactionData, string> {
	const fields = fieldsOf(value);
	if (fields === undefined) {
		return { ok: false, error: "expected a transaction object" };
	}
	const type = stringField(fields, "type");
	const symbol = stringField(fields, "symbol");
	const shares = numberField(fields, "shares");
	if (type.ok === false) return type;
	if (symbol.ok === false) return symbol;
	if (shares.ok === false) return shares;
	if (type.value !== "buy" && type.value !== "sell") {
		return { ok: false, error: "expected type to be 'buy' or 'sell'" };
	}
	if (fields.price === undefined) {
		return { ok: true, value: { type: type.value, symbol: symbol.value, shares: shares.value } };
	}
	const price = numberField(fields, "price");
	if (price.ok === false) return price;
	return { ok: true, value: { type: type.value, symbol: symbol.value, shares: shares.value, price: price.value } };
}

function toNumberRecord(value: unknown): Result<Record<string, number>, string> {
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

function toHoldingReturns(value: unknown): Result<Record<string, HoldingReturn>, string> {
	const fields = fieldsOf(value);
	if (fields === undefined) {
		return { ok: false, error: "expected an object" };
	}
	const record: Record<string, HoldingReturn> = {};
	for (const [symbol, entry] of Object.entries(fields)) {
		const checked = toHoldingReturn(entry);
		if (checked.ok === false) {
			return checked;
		}
		record[symbol] = checked.value;
	}
	return { ok: true, value: record };
}

// ENDPOINT FUNCTIONS

// GET FUNCTIONS

export async function getHoldings(fetchLike: FetchLike): Promise<Result<HoldingData[], string>> {
	const body = await getJson(fetchLike, "holdings");
	if (body.ok === false) {
		return body;
	}
	const fields = fieldsOf(body.value);
	if (fields === undefined) {
		return { ok: false, error: "expected a holdings object" };
	}
	return toList(fields.holdings, toHolding);
}

export async function getHolding(fetchLike: FetchLike, symbol: string): Promise<Result<HoldingData, string>> {
	const body = await getJson(fetchLike, "holdings?symbol=" + encodeURIComponent(symbol));
	if (body.ok === false) {
		return body;
	}
	return toHolding(body.value);
}

export async function getTransactions(fetchLike: FetchLike): Promise<Result<TransactionData[], string>> {
	const body = await getJson(fetchLike, "transactions");
	if (body.ok === false) {
		return body;
	}
	return toList(body.value, toTransaction);
}

export async function getTotalValue(fetchLike: FetchLike, prices: Prices): Promise<Result<number, string>> {
	const body = await getJson(fetchLike, "value?" + pricesQuery(prices));
	if (body.ok === false) {
		return body;
	}
	const fields = fieldsOf(body.value);
	if (fields === undefined) {
		return { ok: false, error: "expected a value object" };
	}
	return numberField(fields, "totalValue");
}

export async function getWeights(
	fetchLike: FetchLike,
	prices: Prices,
): Promise<Result<Record<string, number>, string>> {
	const body = await getJson(fetchLike, "weights?" + pricesQuery(prices));
	if (body.ok === false) {
		return body;
	}
	const fields = fieldsOf(body.value);
	if (fields === undefined) {
		return { ok: false, error: "expected a weights object" };
	}
	return toNumberRecord(fields.weights);
}

export async function getPortfolioReturns(
	fetchLike: FetchLike,
	prices: Prices,
): Promise<Result<HoldingReturn, string>> {
	const body = await getJson(fetchLike, "returns?" + pricesQuery(prices));
	if (body.ok === false) {
		return body;
	}
	const fields = fieldsOf(body.value);
	if (fields === undefined) {
		return { ok: false, error: "expected a returns object" };
	}
	return toHoldingReturn(body.value);
}

export async function getPerHoldingReturns(
	fetchLike: FetchLike,
	prices: Prices,
): Promise<Result<Record<string, HoldingReturn>, string>> {
	const body = await getJson(fetchLike, "returns/per-holding?" + pricesQuery(prices));
	if (body.ok === false) {
		return body;
	}
	return toHoldingReturns(body.value);
}

export async function getLivePrices(fetchLike: FetchLike, symbols: string[]): Promise<Result<Prices, string>> {
	if (symbols.length === 0) {
		return { ok: false, error: "at least one symbol is required" };
	}
	const query = new URLSearchParams({ symbols: symbols.join(",") });
	const body = await getJson(fetchLike, "prices?" + query.toString());
	if (body.ok === false) {
		return body;
	}
	const fields = fieldsOf(body.value);
	if (fields === undefined) {
		return { ok: false, error: "expected a prices response object" };
	}
	return toNumberRecord(fields.prices);
}

// POST FUNCTIONS

export async function createPortfolio(fetchLike: FetchLike): Promise<Result<HoldingData[], string>> {
	const body = await postJson(fetchLike, "portfolios", {});
	if (body.ok === false) {
		return body;
	}
	const fields = fieldsOf(body.value);
	if (fields === undefined) {
		return { ok: false, error: "expected a holdings object" };
	}
	return toList(fields.holdings, toHolding);
}

export async function buyShares(
	fetchLike: FetchLike,
	symbol: string,
	shares: number,
	price: number,
): Promise<Result<HoldingData[], string>> {
	const body = await postJson(fetchLike, "buy", { symbol, shares, price });
	if (body.ok === false) {
		return body;
	}
	const fields = fieldsOf(body.value);
	if (fields === undefined) {
		return { ok: false, error: "expected a holdings object" };
	}
	return toList(fields.holdings, toHolding);
}

export async function sellShares(
	fetchLike: FetchLike,
	symbol: string,
	shares: number,
): Promise<Result<HoldingData[], string>> {
	const body = await postJson(fetchLike, "sell", { symbol, shares });
	if (body.ok === false) {
		return body;
	}
	const fields = fieldsOf(body.value);
	if (fields === undefined) {
		return { ok: false, error: "expected a holdings object" };
	}
	return toList(fields.holdings, toHolding);
}
