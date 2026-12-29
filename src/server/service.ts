import { type Account, type Currency, Holding, Portfolio, type Transaction } from "../portfolio";
import type { Result } from "../result";
import { readJsonFile, writeJsonFile } from "./persistence";

export type AppService = {
	portfolios: Portfolio[];
	path: string;
};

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
	holdings: {
		symbol: string;
		shares: number;
		avgCostPerShare: number;
		currency?: Currency;
		account?: Account;
	}[];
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
	account?: Account;
} {
	if (
		typeof holding !== "object" ||
		holding === null ||
		typeof (holding as { symbol?: unknown }).symbol !== "string" ||
		typeof (holding as { shares?: unknown }).shares !== "number" ||
		typeof (holding as { avgCostPerShare?: unknown }).avgCostPerShare !== "number" ||
		((holding as { currency?: unknown }).currency !== undefined &&
			(holding as { currency?: unknown }).currency !== "CAD" &&
			(holding as { currency?: unknown }).currency !== "USD") ||
		((holding as { account?: unknown }).account !== undefined &&
			(holding as { account?: unknown }).account !== "TFSA" &&
			(holding as { account?: unknown }).account !== "FHSA" &&
			(holding as { account?: unknown }).account !== "NON_REGISTERED")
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
			(transaction as { currency?: unknown }).currency !== "USD") ||
		((transaction as { account?: unknown }).account !== undefined &&
			(transaction as { account?: unknown }).account !== "TFSA" &&
			(transaction as { account?: unknown }).account !== "FHSA" &&
			(transaction as { account?: unknown }).account !== "NON_REGISTERED")
	) {
		throw new Error("saved transaction has invalid field types");
	}
}

function rebuildPortfolio(portfolio: {
	holdings: {
		symbol: string;
		shares: number;
		avgCostPerShare: number;
		currency?: Currency;
		account?: Account;
	}[];
	transactions?: Transaction[];
}): Portfolio {
	const holdings: Holding[] = [];
	for (const holding of portfolio.holdings) {
		holdings.push(
			new Holding(
				holding.symbol,
				holding.shares,
				holding.avgCostPerShare,
				holding.currency ?? "CAD",
				holding.account ?? "NON_REGISTERED",
			),
		);
	}
	const transactions: Transaction[] = [];
	for (const transaction of portfolio.transactions ?? []) {
		transactions.push({
			type: transaction.type,
			symbol: transaction.symbol,
			shares: transaction.shares,
			price: transaction.price,
			currency: transaction.currency,
			account: transaction.account ?? "NON_REGISTERED",
		});
	}
	return new Portfolio(holdings, transactions);
}

export async function saveService(service: AppService): Promise<Result<void, string>> {
	const data = service.portfolios.map((portfolio) => ({
		holdings: portfolio.holdings.map((holding) => ({
			symbol: holding.symbol,
			shares: holding.shares,
			avgCostPerShare: holding.avgCostPerShare,
			currency: holding.currency,
			account: holding.account,
		})),
		transactions: portfolio.transactions.map((transaction) => ({
			type: transaction.type,
			symbol: transaction.symbol,
			shares: transaction.shares,
			price: transaction.price,
			currency: transaction.currency,
			account: transaction.account,
		})),
	}));
	return await writeJsonFile(service.path, data);
}
