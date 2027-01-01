import type { Prices } from "../portfolio";
import type { Result } from "../result";
import {
	clearTwelveDataRateLimitForTests,
	clearYahooCooldownForTests,
	fetchTwelveDataBatch,
	fetchYahooPrice,
	isYahooOnCooldown,
	type QuoteFetch,
	readTwelveDataApiKey,
	recordTwelveDataCredits,
	type TwelveDataSymbolQuery,
	twelveDataCreditsAvailable,
} from "./priceProviders";

export type { QuoteFetch } from "./priceProviders";

export type LivePricesResult = {
	prices: Prices;
	errors?: Record<string, string>;
};

export type PriceProvider = "cache" | "twelve-data" | "yahoo" | "stale";

export const CACHE_TTL_MS = 5 * 60 * 1000;
export const TSX_CACHE_TTL_MS = 30 * 60 * 1000;

type SymbolCacheEntry = { price: number; fetchedAt: number };
const symbolCache = new Map<string, SymbolCacheEntry>();

export type { TwelveDataSymbolQuery } from "./priceProviders";

type PendingSymbol = { clientKey: string; requested: string };

export function dedupeRequestedSymbols(symbols: string[]): PendingSymbol[] {
	const seen = new Set<string>();
	const list: PendingSymbol[] = [];
	for (const raw of symbols) {
		const trimmed = raw.trim();
		if (trimmed === "") {
			continue;
		}
		const clientKey = trimmed.toUpperCase();
		if (seen.has(clientKey)) {
			continue;
		}
		seen.add(clientKey);
		list.push({ clientKey, requested: trimmed });
	}
	return list;
}

/** Maps client symbols to Twelve Data parameters. Response keys remain client-facing symbols. */
/** TSX (.TO) and TSXV (.V) symbols use Yahoo only; Twelve Data free tier does not cover them. */
export function isCanadianListing(clientKey: string): boolean {
	return /\.TO$/u.test(clientKey) || /\.V$/u.test(clientKey);
}

export function mapSymbolToTwelveData(clientKey: string): TwelveDataSymbolQuery {
	if (clientKey === "USDCAD=X") {
		return { clientKey, symbol: "USD/CAD", forexPair: "USD/CAD" };
	}
	const tsx = /^(.+)\.TO$/u.exec(clientKey);
	if (tsx !== null) {
		return { clientKey, symbol: tsx[1], exchange: "TSX" };
	}
	const tsxv = /^(.+)\.V$/u.exec(clientKey);
	if (tsxv !== null) {
		return { clientKey, symbol: tsxv[1], exchange: "TSXV" };
	}
	return { clientKey, symbol: clientKey };
}

function logQuoteSource(clientKey: string, provider: PriceProvider): void {
	process.stdout.write(`quote ${clientKey}: ${provider}\n`);
}

function cacheTtlMs(clientKey: string): number {
	return isCanadianListing(clientKey) ? TSX_CACHE_TTL_MS : CACHE_TTL_MS;
}

function cacheFresh(clientKey: string, entry: SymbolCacheEntry, now: number): boolean {
	return now - entry.fetchedAt < cacheTtlMs(clientKey);
}

function storeCache(clientKey: string, price: number, now: number): void {
	symbolCache.set(clientKey, { price, fetchedAt: now });
}

function splitFreshAndPending(list: PendingSymbol[], now: number, prices: Prices): PendingSymbol[] {
	const pending: PendingSymbol[] = [];
	for (const item of list) {
		const cached = symbolCache.get(item.clientKey);
		if (cached !== undefined && cacheFresh(item.clientKey, cached, now)) {
			prices[item.requested] = cached.price;
			logQuoteSource(item.clientKey, "cache");
		} else {
			pending.push(item);
		}
	}
	return pending;
}

function buildTwelveDataBatches(pending: PendingSymbol[]): TwelveDataSymbolQuery[][] {
	const batches: TwelveDataSymbolQuery[][] = [];
	const usBatch: TwelveDataSymbolQuery[] = [];
	for (const item of pending) {
		if (isCanadianListing(item.clientKey)) {
			continue;
		}
		const query = mapSymbolToTwelveData(item.clientKey);
		if (query.forexPair !== undefined) {
			batches.push([query]);
		} else {
			usBatch.push(query);
		}
	}
	if (usBatch.length > 0) {
		batches.push(usBatch);
	}
	return batches;
}

async function applyTwelveData(
	pending: PendingSymbol[],
	prices: Prices,
	stillMissing: Set<string>,
	apiKey: string,
	quoteFetch: QuoteFetch,
	now: number,
): Promise<void> {
	const batches = buildTwelveDataBatches(pending);
	const allowed = batches.filter((batch) => twelveDataCreditsAvailable(batch.length, now));
	await Promise.all(
		allowed.map(async (batch) => {
			recordTwelveDataCredits(batch.length, now);
			const outcomes = await fetchTwelveDataBatch(batch, apiKey, quoteFetch);
			for (const query of batch) {
				const outcome = outcomes.get(query.clientKey);
				if (outcome === undefined || outcome.ok === false) {
					continue;
				}
				const requested = pending.find((p) => p.clientKey === query.clientKey)?.requested ?? query.clientKey;
				prices[requested] = outcome.value;
				storeCache(query.clientKey, outcome.value, now);
				logQuoteSource(query.clientKey, "twelve-data");
				stillMissing.delete(query.clientKey);
			}
		}),
	);
}

async function applyYahooAndStale(
	pending: PendingSymbol[],
	stillMissing: Set<string>,
	prices: Prices,
	errors: Record<string, string>,
	quoteFetch: QuoteFetch,
	now: number,
): Promise<void> {
	const targets = pending.filter((item) => stillMissing.has(item.clientKey));
	await fetchYahooTargetsSequential(targets, stillMissing, prices, errors, quoteFetch, now);
}

async function fetchYahooTargetsSequential(
	targets: PendingSymbol[],
	stillMissing: Set<string>,
	prices: Prices,
	errors: Record<string, string>,
	quoteFetch: QuoteFetch,
	now: number,
	index = 0,
): Promise<void> {
	if (index >= targets.length) {
		return;
	}
	const item = targets[index];
	let yahooError = "yahoo cooldown active for " + item.clientKey;
	if (!isYahooOnCooldown(item.clientKey, now)) {
		const yahoo = await fetchYahooPrice(item.clientKey, quoteFetch, now);
		if (yahoo.ok === true) {
			prices[item.requested] = yahoo.value;
			storeCache(item.clientKey, yahoo.value, now);
			logQuoteSource(item.clientKey, "yahoo");
			stillMissing.delete(item.clientKey);
			await fetchYahooTargetsSequential(targets, stillMissing, prices, errors, quoteFetch, now, index + 1);
			return;
		}
		yahooError = yahoo.error;
	}
	const stale = symbolCache.get(item.clientKey);
	if (stale !== undefined) {
		prices[item.requested] = stale.price;
		logQuoteSource(item.clientKey, "stale");
		stillMissing.delete(item.clientKey);
		await fetchYahooTargetsSequential(targets, stillMissing, prices, errors, quoteFetch, now, index + 1);
		return;
	}
	errors[item.requested] = yahooError;
	await fetchYahooTargetsSequential(targets, stillMissing, prices, errors, quoteFetch, now, index + 1);
}

/**
 * Fetches latest market prices. Uses Twelve Data when configured, Yahoo as fallback,
 * and per-symbol caching with partial error reporting.
 */
export async function fetchLivePrices(
	symbols: string[],
	quoteFetch: QuoteFetch = fetch,
	now: number = Date.now(),
): Promise<Result<LivePricesResult, string>> {
	const list = dedupeRequestedSymbols(symbols);
	if (list.length === 0) {
		return { ok: false, error: "at least one symbol is required" };
	}

	const prices: Prices = {};
	const errors: Record<string, string> = {};
	const pending = splitFreshAndPending(list, now, prices);
	const stillMissing = new Set(pending.map((item) => item.clientKey));

	const apiKey = readTwelveDataApiKey();
	if (apiKey !== undefined && pending.length > 0) {
		await applyTwelveData(pending, prices, stillMissing, apiKey, quoteFetch, now);
	}
	await applyYahooAndStale(pending, stillMissing, prices, errors, quoteFetch, now);

	const result: LivePricesResult = { prices };
	if (Object.keys(errors).length > 0) {
		result.errors = errors;
	}
	return { ok: true, value: result };
}

/** Clears in-memory quote state (for tests). */
export function clearQuoteCacheForTests(): void {
	symbolCache.clear();
	clearTwelveDataRateLimitForTests();
	clearYahooCooldownForTests();
}
