import type { Result } from "../result";

export type {
	Account,
	Currency,
	FetchLike,
	HoldingData,
	HoldingReturn,
	LivePricesResponse,
	PerHoldingReturnData,
	Prices,
	TransactionData,
} from "./apiTypes";
export { holdingPositionKey } from "./apiTypes";

import {
	fieldsOf,
	getJson,
	numberField,
	postJson,
	toHolding,
	toHoldingReturnBody,
	toList,
	toNumberRecord,
	toPerHoldingReturnList,
	toTransaction,
} from "./apiSupport";
import type {
	Account,
	Currency,
	FetchLike,
	HoldingData,
	HoldingReturn,
	LivePricesResponse,
	PerHoldingReturnData,
	Prices,
} from "./apiTypes";

function metricsQuery(prices: Prices, options?: { fxRate?: number; account?: Account }): string {
	const params = new URLSearchParams(Object.entries(prices).map(([symbol, price]) => [symbol, String(price)]));
	if (options?.fxRate !== undefined) {
		params.set("fxRate", String(options.fxRate));
	}
	if (options?.account !== undefined) {
		params.set("account", options.account);
	}
	return params.toString();
}

export async function getHoldings(fetchLike: FetchLike, account?: Account): Promise<Result<HoldingData[], string>> {
	const suffix = account === undefined ? "" : "?account=" + encodeURIComponent(account);
	const body = await getJson(fetchLike, "holdings" + suffix);
	if (body.ok === false) {
		return body;
	}
	const fields = fieldsOf(body.value);
	if (fields === undefined) {
		return { ok: false, error: "expected a holdings object" };
	}
	return toList(fields.holdings, toHolding);
}

export async function getHolding(
	fetchLike: FetchLike,
	symbol: string,
	account?: Account,
): Promise<Result<HoldingData, string>> {
	let url = "holdings?symbol=" + encodeURIComponent(symbol);
	if (account !== undefined) {
		url = url + "&account=" + encodeURIComponent(account);
	}
	const body = await getJson(fetchLike, url);
	if (body.ok === false) {
		return body;
	}
	return toHolding(body.value);
}

export async function getTransactions(
	fetchLike: FetchLike,
): Promise<Result<import("./apiTypes").TransactionData[], string>> {
	const body = await getJson(fetchLike, "transactions");
	if (body.ok === false) {
		return body;
	}
	return toList(body.value, toTransaction);
}

export async function getTotalValue(
	fetchLike: FetchLike,
	prices: Prices,
	fxRate?: number,
	account?: Account,
): Promise<Result<number, string>> {
	const body = await getJson(fetchLike, "value?" + metricsQuery(prices, { fxRate, account }));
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
	fxRate?: number,
	account?: Account,
): Promise<Result<Record<string, number>, string>> {
	const body = await getJson(fetchLike, "weights?" + metricsQuery(prices, { fxRate, account }));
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
	fxRate?: number,
	account?: Account,
): Promise<Result<HoldingReturn, string>> {
	const body = await getJson(fetchLike, "returns?" + metricsQuery(prices, { fxRate, account }));
	if (body.ok === false) {
		return body;
	}
	return toHoldingReturnBody(body.value);
}

export async function getPerHoldingReturns(
	fetchLike: FetchLike,
	prices: Prices,
): Promise<Result<PerHoldingReturnData[], string>> {
	const body = await getJson(fetchLike, "returns/per-holding?" + metricsQuery(prices));
	if (body.ok === false) {
		return body;
	}
	return toPerHoldingReturnList(body.value);
}

function optionalStringRecord(value: unknown): Record<string, string> | undefined {
	if (typeof value !== "object" || value === null) {
		return undefined;
	}
	const record: Record<string, string> = {};
	for (const [key, entry] of Object.entries(value)) {
		if (typeof entry === "string") {
			record[key] = entry;
		}
	}
	return Object.keys(record).length > 0 ? record : undefined;
}

export async function getLivePrices(
	fetchLike: FetchLike,
	symbols: string[],
): Promise<Result<LivePricesResponse, string>> {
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
	const parsed = toNumberRecord(fields.prices);
	if (parsed.ok === false) {
		return parsed;
	}
	if (Object.keys(parsed.value).length === 0) {
		return { ok: false, error: "no live prices returned" };
	}
	return { ok: true, value: { prices: parsed.value, errors: optionalStringRecord(fields.errors) } };
}

export async function getUsdCadRate(fetchLike: FetchLike): Promise<Result<number, string>> {
	const quoted = await getLivePrices(fetchLike, ["USDCAD=X"]);
	if (quoted.ok === false) {
		return quoted;
	}
	const rate = quoted.value.prices["USDCAD=X"];
	if (rate === undefined || Number.isNaN(rate) || rate <= 0) {
		return { ok: false, error: "could not read USD/CAD rate from quote" };
	}
	return { ok: true, value: rate };
}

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
	currency: Currency,
	account: Account,
): Promise<Result<HoldingData[], string>> {
	const body = await postJson(fetchLike, "buy", { symbol, shares, price, currency, account });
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
	account: Account,
): Promise<Result<HoldingData[], string>> {
	const body = await postJson(fetchLike, "sell", { symbol, shares, account });
	if (body.ok === false) {
		return body;
	}
	const fields = fieldsOf(body.value);
	if (fields === undefined) {
		return { ok: false, error: "expected a holdings object" };
	}
	return toList(fields.holdings, toHolding);
}
