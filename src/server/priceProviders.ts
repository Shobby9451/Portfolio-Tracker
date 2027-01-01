import type { Result } from "../result";

export type QuoteFetch = (url: string, init?: RequestInit) => Promise<Response>;

export type TwelveDataSymbolQuery = {
	clientKey: string;
	symbol: string;
	exchange?: string;
	forexPair?: string;
};

const TWELVE_DATA_WINDOW_MS = 60_000;
const TWELVE_DATA_CREDIT_LIMIT = 8;
const TWELVE_DATA_BASE = "https://api.twelvedata.com/price";
const twelveDataCallTimes: number[] = [];

export const YAHOO_COOLDOWN_MS = 15 * 60 * 1000;
const yahooCooldownUntil = new Map<string, number>();

export function readTwelveDataApiKey(): string | undefined {
	const value = process.env.TWELVE_DATA_API_KEY?.trim();
	if (value === undefined || value === "") {
		return undefined;
	}
	return value;
}

export function clearTwelveDataRateLimitForTests(): void {
	twelveDataCallTimes.length = 0;
}

export function clearYahooCooldownForTests(): void {
	yahooCooldownUntil.clear();
}

export function isYahooOnCooldown(clientKey: string, now: number): boolean {
	const until = yahooCooldownUntil.get(clientKey);
	return until !== undefined && until > now;
}

function parseRetryAfterMs(header: string | null, now: number): number | undefined {
	if (header === null || header.trim() === "") {
		return undefined;
	}
	const asSeconds = Number(header);
	if (Number.isFinite(asSeconds) && asSeconds >= 0) {
		return asSeconds * 1000;
	}
	const asDate = Date.parse(header);
	if (Number.isFinite(asDate)) {
		return Math.max(0, asDate - now);
	}
	return undefined;
}

function startYahooCooldown(clientKey: string, now: number, retryAfterHeader: string | null): void {
	const retryMs = parseRetryAfterMs(retryAfterHeader, now);
	const duration = Math.max(YAHOO_COOLDOWN_MS, retryMs ?? 0);
	yahooCooldownUntil.set(clientKey, now + duration);
}

export function registerYahooHttp429(clientKey: string, now: number, retryAfterHeader: string | null): void {
	startYahooCooldown(clientKey, now, retryAfterHeader);
}

function pruneTwelveDataCredits(now: number): void {
	while (twelveDataCallTimes.length > 0 && now - twelveDataCallTimes[0] >= TWELVE_DATA_WINDOW_MS) {
		twelveDataCallTimes.shift();
	}
}

export function twelveDataCreditsAvailable(symbolCount: number, now: number): boolean {
	pruneTwelveDataCredits(now);
	return twelveDataCallTimes.length + symbolCount <= TWELVE_DATA_CREDIT_LIMIT;
}

export function recordTwelveDataCredits(symbolCount: number, now: number): void {
	for (let i = 0; i < symbolCount; i = i + 1) {
		twelveDataCallTimes.push(now);
	}
}

function parsePositivePrice(value: unknown): number | undefined {
	if (typeof value === "number" && Number.isFinite(value) && value > 0) {
		return value;
	}
	if (typeof value === "string") {
		const parsed = Number(value);
		if (Number.isFinite(parsed) && parsed > 0) {
			return parsed;
		}
	}
	return undefined;
}

function chartUrl(symbol: string): string {
	const encoded = encodeURIComponent(symbol);
	return `https://query1.finance.yahoo.com/v8/finance/chart/${encoded}?interval=1d&range=1d`;
}

export function parseYahooChart(body: unknown, symbol: string): Result<number, string> {
	if (typeof body !== "object" || body === null) {
		return { ok: false, error: "invalid quote response for " + symbol };
	}
	const chart = (body as { chart?: unknown }).chart;
	if (typeof chart !== "object" || chart === null) {
		return { ok: false, error: "invalid quote response for " + symbol };
	}
	const results = (chart as { result?: unknown }).result;
	if (!Array.isArray(results) || results.length === 0) {
		return { ok: false, error: "no quote data for " + symbol };
	}
	const first = results[0];
	if (typeof first !== "object" || first === null) {
		return { ok: false, error: "invalid quote data for " + symbol };
	}
	const meta = (first as { meta?: unknown }).meta;
	if (typeof meta !== "object" || meta === null) {
		return { ok: false, error: "invalid quote metadata for " + symbol };
	}
	const price = parsePositivePrice((meta as { regularMarketPrice?: unknown }).regularMarketPrice);
	if (price === undefined) {
		return { ok: false, error: "invalid price for " + symbol };
	}
	return { ok: true, value: price };
}

export async function fetchYahooPrice(
	clientKey: string,
	quoteFetch: QuoteFetch,
	now: number,
): Promise<Result<number, string>> {
	if (isYahooOnCooldown(clientKey, now)) {
		return { ok: false, error: "yahoo cooldown active for " + clientKey };
	}
	try {
		const response = await quoteFetch(chartUrl(clientKey), {
			headers: { "User-Agent": "portfolio-tracker/1.0 (education)" },
		});
		if (response.status === 429) {
			startYahooCooldown(clientKey, now, response.headers.get("Retry-After"));
			return { ok: false, error: "quote request for " + clientKey + " failed with status 429" };
		}
		if (response.ok === false) {
			return { ok: false, error: "quote request for " + clientKey + " failed with status " + response.status };
		}
		const body: unknown = await response.json();
		return parseYahooChart(body, clientKey);
	} catch (error) {
		return { ok: false, error: "could not fetch quote for " + clientKey + ": " + String(error) };
	}
}

function parseTwelveDataBody(body: unknown, query: TwelveDataSymbolQuery): Result<number, string> {
	if (typeof body !== "object" || body === null) {
		return { ok: false, error: "invalid Twelve Data response for " + query.clientKey };
	}
	const fields = body as Record<string, unknown>;
	if (fields.status === "error") {
		const message = typeof fields.message === "string" ? fields.message : "Twelve Data error";
		return { ok: false, error: message };
	}
	const direct = parsePositivePrice(fields.price);
	if (direct !== undefined) {
		return { ok: true, value: direct };
	}
	return { ok: false, error: "no price in Twelve Data response for " + query.clientKey };
}

function buildTwelveDataUrl(queries: TwelveDataSymbolQuery[], apiKey: string): string {
	const params = new URLSearchParams({ apikey: apiKey });
	if (queries.length === 1) {
		const query = queries[0];
		params.set("symbol", query.forexPair ?? query.symbol);
		if (query.exchange !== undefined) {
			params.set("exchange", query.exchange);
		}
		return TWELVE_DATA_BASE + "?" + params.toString();
	}
	params.set("symbol", queries.map((q) => q.symbol).join(","));
	const exchange = queries[0].exchange;
	if (exchange !== undefined) {
		params.set("exchange", exchange);
	}
	return TWELVE_DATA_BASE + "?" + params.toString();
}

function setBatchFailure(
	results: Map<string, Result<number, string>>,
	queries: TwelveDataSymbolQuery[],
	message: string,
): void {
	for (const query of queries) {
		results.set(query.clientKey, { ok: false, error: message });
	}
}

export async function fetchTwelveDataBatch(
	queries: TwelveDataSymbolQuery[],
	apiKey: string,
	quoteFetch: QuoteFetch,
): Promise<Map<string, Result<number, string>>> {
	const results = new Map<string, Result<number, string>>();
	if (queries.length === 0) {
		return results;
	}
	const url = buildTwelveDataUrl(queries, apiKey);
	try {
		const response = await quoteFetch(url);
		if (response.ok === false) {
			setBatchFailure(results, queries, "Twelve Data request failed with status " + response.status);
			return results;
		}
		const body: unknown = await response.json();
		if (queries.length === 1) {
			results.set(queries[0].clientKey, parseTwelveDataBody(body, queries[0]));
			return results;
		}
		if (typeof body !== "object" || body === null) {
			setBatchFailure(results, queries, "invalid Twelve Data batch response");
			return results;
		}
		const record = body as Record<string, unknown>;
		for (const query of queries) {
			const entry = record[query.symbol];
			if (typeof entry === "object" && entry !== null) {
				results.set(query.clientKey, parseTwelveDataBody(entry, query));
			} else {
				results.set(query.clientKey, {
					ok: false,
					error: "no price in Twelve Data batch for " + query.clientKey,
				});
			}
		}
	} catch (error) {
		setBatchFailure(results, queries, "Twelve Data request failed: " + String(error));
	}
	return results;
}
