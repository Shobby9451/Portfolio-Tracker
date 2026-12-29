import type { Result } from "../result";

export type {
	Currency,
	FetchLike,
	HoldingData,
	HoldingReturn,
	HoldingReturnWithCurrency,
	Prices,
	TransactionData,
} from "./apiTypes";

import {
	fieldsOf,
	getJson,
	numberField,
	postJson,
	toHolding,
	toHoldingReturnBody,
	toHoldingReturns,
	toList,
	toNumberRecord,
	toTransaction,
} from "./apiSupport";
import type {
	Currency,
	FetchLike,
	HoldingData,
	HoldingReturn,
	HoldingReturnWithCurrency,
	Prices,
	TransactionData,
} from "./apiTypes";

function pricesQuery(prices: Prices, fxRate?: number): string {
	const params = new URLSearchParams(Object.entries(prices).map(([symbol, price]) => [symbol, String(price)]));
	if (fxRate !== undefined) {
		params.set("fxRate", String(fxRate));
	}
	return params.toString();
}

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

export async function getTotalValue(
	fetchLike: FetchLike,
	prices: Prices,
	fxRate?: number,
): Promise<Result<number, string>> {
	const body = await getJson(fetchLike, "value?" + pricesQuery(prices, fxRate));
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
): Promise<Result<Record<string, number>, string>> {
	const body = await getJson(fetchLike, "weights?" + pricesQuery(prices, fxRate));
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
): Promise<Result<HoldingReturn, string>> {
	const body = await getJson(fetchLike, "returns?" + pricesQuery(prices, fxRate));
	if (body.ok === false) {
		return body;
	}
	return toHoldingReturnBody(body.value);
}

export async function getPerHoldingReturns(
	fetchLike: FetchLike,
	prices: Prices,
): Promise<Result<Record<string, HoldingReturnWithCurrency>, string>> {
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

/** Fetches the USD/CAD rate (CAD per 1 USD) when the quote service has USDCAD=X. */
export async function getUsdCadRate(fetchLike: FetchLike): Promise<Result<number, string>> {
	const quoted = await getLivePrices(fetchLike, ["USDCAD=X"]);
	if (quoted.ok === false) {
		return quoted;
	}
	const rate = quoted.value["USDCAD=X"];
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
): Promise<Result<HoldingData[], string>> {
	const body = await postJson(fetchLike, "buy", { symbol, shares, price, currency });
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
