import { type Currency, Holding, Portfolio, type Transaction } from "../portfolio";
import type { Result } from "../result";
import { readJsonFile, writeJsonFile } from "./persistence";

/**
 * Shared server state: the in-memory portfolios and the save-file path.
 * Every handler receives this object.
 */
export type AppService = {
	portfolios: Portfolio[];
	path: string;
};

/**
 * Builds the service the server runs with. `start.ts` calls it on startup
 * and loads saved state from disk. Tests build their own AppService.
 *
 * @returns the service handlers will be given
 */
export async function startService(path: string): Promise<AppService> {
	const service: AppService = { portfolios: [], path };
	const loaded = await readJsonFile(path);

	if (loaded.ok === false) {
		throw new Error(loaded.error);
	}
	if (loaded.value === undefined) {
		return service;
	}
	if (Array.isArray(loaded.value) === false) {
		throw new Error("saved data must be a list of portfolios");
	}
	for (const portfolio of loaded.value) {
		assertSavedPortfolio(portfolio);
		service.portfolios.push(rebuildPortfolio(portfolio));
	}
	return service;
}

function assertSavedPortfolio(portfolio: unknown): asserts portfolio is {
	holdings: { symbol: string; shares: number; avgCostPerShare: number; currency?: Currency }[];
	transactions?: Transaction[];
} {
	if (
		typeof portfolio !== "object" ||
		portfolio === null ||
		!Array.isArray((portfolio as { holdings?: unknown }).holdings)
	) {
		throw new Error("saved portfolio must have a holdings list");
	}
	const saved = portfolio as { holdings: unknown[]; transactions?: unknown };
	for (const holding of saved.holdings) {
		assertSavedHolding(holding);
	}
	if (saved.transactions !== undefined && !Array.isArray(saved.transactions)) {
		throw new Error("saved portfolio transactions must be a list");
	}
	for (const transaction of saved.transactions ?? []) {
		assertSavedTransaction(transaction);
	}
}

function assertSavedHolding(holding: unknown): asserts holding is {
	symbol: string;
	shares: number;
	avgCostPerShare: number;
	currency?: Currency;
} {
	if (
		typeof holding !== "object" ||
		holding === null ||
		typeof (holding as { symbol?: unknown }).symbol !== "string" ||
		typeof (holding as { shares?: unknown }).shares !== "number" ||
		typeof (holding as { avgCostPerShare?: unknown }).avgCostPerShare !== "number" ||
		((holding as { currency?: unknown }).currency !== undefined &&
			(holding as { currency?: unknown }).currency !== "CAD" &&
			(holding as { currency?: unknown }).currency !== "USD")
	) {
		throw new Error("saved holding has invalid field types");
	}
}

function assertSavedTransaction(transaction: unknown): asserts transaction is Transaction {
	if (
		typeof transaction !== "object" ||
		transaction === null ||
		((transaction as { type?: unknown }).type !== "buy" && (transaction as { type?: unknown }).type !== "sell") ||
		typeof (transaction as { symbol?: unknown }).symbol !== "string" ||
		typeof (transaction as { shares?: unknown }).shares !== "number" ||
		((transaction as { price?: unknown }).price !== undefined &&
			typeof (transaction as { price?: unknown }).price !== "number") ||
		((transaction as { currency?: unknown }).currency !== undefined &&
			(transaction as { currency?: unknown }).currency !== "CAD" &&
			(transaction as { currency?: unknown }).currency !== "USD")
	) {
		throw new Error("saved transaction has invalid field types");
	}
}

function rebuildPortfolio(portfolio: {
	holdings: { symbol: string; shares: number; avgCostPerShare: number; currency?: Currency }[];
	transactions?: Transaction[];
}): Portfolio {
	const holdings: Holding[] = [];
	for (const holding of portfolio.holdings) {
		holdings.push(new Holding(holding.symbol, holding.shares, holding.avgCostPerShare, holding.currency ?? "CAD"));
	}
	const transactions: Transaction[] = [];
	for (const transaction of portfolio.transactions ?? []) {
		transactions.push({
			type: transaction.type,
			symbol: transaction.symbol,
			shares: transaction.shares,
			price: transaction.price,
			currency: transaction.currency,
		});
	}
	return new Portfolio(holdings, transactions);
}

/**
 * Saves the current portfolios and transactions to the service path.
 */
export async function saveService(service: AppService): Promise<Result<void, string>> {
	const data = service.portfolios.map((portfolio) => ({
		holdings: portfolio.holdings.map((holding) => ({
			symbol: holding.symbol,
			shares: holding.shares,
			avgCostPerShare: holding.avgCostPerShare,
			currency: holding.currency,
		})),
		transactions: portfolio.transactions.map((transaction) => ({
			type: transaction.type,
			symbol: transaction.symbol,
			shares: transaction.shares,
			price: transaction.price,
			currency: transaction.currency,
		})),
	}));
	return await writeJsonFile(service.path, data);
}
