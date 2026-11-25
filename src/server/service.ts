import { Holding, Portfolio, type Transaction } from "../portfolio";
import { err, ok, type Result } from "../result";
import { readJsonFile, writeJsonFile } from "./persistence";

/**
 * The state your handlers work on. Every handler receives this state.
 *
 * Currently, just a name. In Phase 2, you can make it contain any model
 * elements you need to share across your system.
 *
 * We want the appservice to contain the portfolios class and path
 * handlers will be working on portofolios
 */
export type AppService = {
	portfolios: Portfolio[];
	path: string;
};

/**
 * Builds the service the server runs with. `start.ts` calls it
 * when the server is started. In Phase 2, load saved state from
 * disk here. Tests build their own AppService to control their state.
 *
 * @returns the service handlers will be given
 */
export async function startService(path: string): Promise<AppService> {
	const service: AppService = { portfolios: [], path };
	const loaded = await readJsonFile(path);

	if (loaded.ok === false) {
		// if readJsonfile fails to read path/malformed file
		throw new Error(loaded.error); // tells us if path cannot be read/malformed file
	}
	if (loaded.value === undefined) {
		// if readJsonFile cannot find file at path
		return service;
	}
	if (Array.isArray(loaded.value) === false) {
		throw new Error("saved data must be a list of portfolios");
	}
	for (const portfolio of loaded.value) {
		// throw error when portfolio is not an object, null, or the holdings inside is not an array
		if (typeof portfolio !== "object" || portfolio === null || !Array.isArray(portfolio.holdings)) {
			throw new Error("saved portfolio must have a holdings list");
		}
		for (const holding of portfolio.holdings) {
			// constructor checks for ranges, not types
			if (
				typeof holding !== "object" ||
				holding === null ||
				typeof holding.symbol !== "string" ||
				typeof holding.shares !== "number" ||
				typeof holding.avgCostPerShare !== "number"
			) {
				throw new Error("saved holding has invalid field types");
			}
		}
		// checking transactions for proper shape and fields
		if (portfolio.transactions !== undefined && !Array.isArray(portfolio.transactions)) {
			throw new Error("saved portfolio transactions must be a list");
		}
		for (const transaction of portfolio.transactions ?? []) {
			if (
				typeof transaction !== "object" ||
				transaction === null ||
				(transaction.type !== "buy" && transaction.type !== "sell") ||
				typeof transaction.symbol !== "string" ||
				typeof transaction.shares !== "number" ||
				(transaction.price !== undefined && typeof transaction.price !== "number")
			) {
				throw new Error("saved transaction has invalid field types");
			}
		}
	}
	// rebuild data into Holding and Portfolio objects
	for (const portfolio of loaded.value) {
		const holdings: Holding[] = []; // store list of holdings for each portfolio loop
		for (const holding of portfolio.holdings) {
			// recreate list of holdings for each portfolio
			holdings.push(new Holding(holding.symbol, holding.shares, holding.avgCostPerShare));
		}
		// rebuilding the transaction list objects
		const transactions: Transaction[] = [];
		for (const transaction of portfolio.transactions ?? []) {
			// if portfolio.transactions is undefined, treat as empty array
			transactions.push({
				type: transaction.type,
				symbol: transaction.symbol,
				shares: transaction.shares,
				price: transaction.price,
			});
		}
		service.portfolios.push(new Portfolio(holdings, transactions));
	}
	return service;
}

/**
 *  saving my data into JSON
 *
 *
 *
 */
export async function saveService(service: AppService): Promise<Result<void, string>> {
	const data = service.portfolios.map((portfolio) => ({
		// each portfolio gets holdings field reconstructed
		holdings: portfolio.holdings.map((holding) => ({
			// reconstruct each holding with its fields
			symbol: holding.symbol,
			shares: holding.shares,
			avgCostPerShare: holding.avgCostPerShare,
		})),
		// as well as their transactions array reconstructed
		transactions: portfolio.transactions.map((transaction) => ({
			type: transaction.type,
			symbol: transaction.symbol,
			shares: transaction.shares,
			price: transaction.price,
		})),
	}));
	return writeJsonFile(service.path, data);
}
