import type { Account, HoldingData, PerHoldingReturnData } from "./api";
import { accountLabel } from "./view";

/** Parses a dashboard account tab value (empty string means all accounts). */
export function parseAccountTabValue(raw: string): Account | undefined {
	if (raw === "") {
		return undefined;
	}
	if (raw !== "TFSA" && raw !== "FHSA" && raw !== "NON_REGISTERED") {
		return undefined;
	}
	return raw;
}

export function filterHoldingsByAccount(holdings: HoldingData[], account?: Account): HoldingData[] {
	if (account === undefined) {
		return holdings;
	}
	return holdings.filter((holding) => holding.account === account);
}

export function filterPerHoldingReturnsByAccount(
	returns: PerHoldingReturnData[],
	account?: Account,
): PerHoldingReturnData[] {
	if (account === undefined) {
		return returns;
	}
	return returns.filter((row) => row.account === account);
}

export function holdingsEmptyMessage(account?: Account): string {
	if (account === undefined) {
		return "No holdings yet. Use the trade panel above to buy your first shares.";
	}
	return `No holdings in ${accountLabel(account)} yet. Use the trade panel to buy your first position in this account.`;
}
