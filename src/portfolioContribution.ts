import {
	type CashLedger,
	type CashLedgerEventType,
	type CashLedgers,
	type ContributionAccount,
	cloneCashLedgers,
	validateCashLedgerEvent,
	validateStartingRoom,
} from "./contributionRoom";
import { Portfolio } from "./portfolio";
import type { Result } from "./portfolioTypes";

export function applyStartingRoom(
	portfolio: Portfolio,
	account: ContributionAccount,
	startingRoom: number,
): Result<Portfolio, string> {
	const validated = validateStartingRoom(startingRoom);
	if (validated.ok === false) {
		return validated;
	}
	const ledgers = cloneCashLedgers(portfolio.contributionLedgers);
	const existing = ledgers[account];
	ledgers[account] = {
		startingRoom: validated.value,
		events: existing?.events ?? [],
	};
	return { ok: true, value: new Portfolio(portfolio.holdings, portfolio.transactions, ledgers) };
}

export function applyCashLedgerEvent(
	portfolio: Portfolio,
	account: ContributionAccount,
	type: CashLedgerEventType,
	date: string,
	amount: number,
	todayIso: string,
): Result<Portfolio, string> {
	const validated = validateCashLedgerEvent(type, date, amount, todayIso);
	if (validated.ok === false) {
		return validated;
	}
	const ledgers = cloneCashLedgers(portfolio.contributionLedgers);
	const ledger: CashLedger = ledgers[account] ?? { startingRoom: 0, events: [] };
	ledgers[account] = {
		startingRoom: ledger.startingRoom,
		events: [...ledger.events, validated.value],
	};
	return { ok: true, value: new Portfolio(portfolio.holdings, portfolio.transactions, ledgers) };
}

export function removeCashLedgerEvent(
	portfolio: Portfolio,
	account: ContributionAccount,
	eventIndex: number,
): Result<Portfolio, string> {
	if (Number.isInteger(eventIndex) === false || eventIndex < 0) {
		return { ok: false, error: "eventIndex must be a non-negative integer" };
	}
	const ledgers = cloneCashLedgers(portfolio.contributionLedgers);
	const ledger: CashLedger = ledgers[account] ?? { startingRoom: 0, events: [] };
	if (eventIndex >= ledger.events.length) {
		return { ok: false, error: "eventIndex is out of range" };
	}
	const events = ledger.events.filter((_event, index) => index !== eventIndex);
	ledgers[account] = {
		startingRoom: ledger.startingRoom,
		events,
	};
	return { ok: true, value: new Portfolio(portfolio.holdings, portfolio.transactions, ledgers) };
}
