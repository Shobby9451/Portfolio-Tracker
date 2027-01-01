import type { Result } from "./portfolioTypes";

/** Maximum lifetime FHSA contributions (CAD); not an annual limit. */
export const FHSA_LIFETIME_CONTRIBUTION_CAP = 40_000;

export type ContributionAccount = "TFSA" | "FHSA";

export type CashLedgerEventType = "contribution" | "withdrawal";

export type CashLedgerEvent = {
	type: CashLedgerEventType;
	date: string;
	amount: number;
};

export type CashLedger = {
	startingRoom: number;
	events: CashLedgerEvent[];
};

export type CashLedgers = Partial<Record<ContributionAccount, CashLedger>>;

export function parseContributionAccount(value: unknown): Result<ContributionAccount, string> {
	if (value !== "TFSA" && value !== "FHSA") {
		return { ok: false, error: 'account must be "TFSA" or "FHSA"' };
	}
	return { ok: true, value: value };
}

export function parseCashLedgerEventType(value: unknown): Result<CashLedgerEventType, string> {
	if (value !== "contribution" && value !== "withdrawal") {
		return { ok: false, error: 'type must be "contribution" or "withdrawal"' };
	}
	return { ok: true, value: value };
}

export function parseIsoDateString(date: string): Result<string, string> {
	if (/^\d{4}-\d{2}-\d{2}$/.test(date) === false) {
		return { ok: false, error: "date must be YYYY-MM-DD" };
	}
	const year = Number(date.slice(0, 4));
	const month = Number(date.slice(5, 7));
	const day = Number(date.slice(8, 10));
	const probe = new Date(Date.UTC(year, month - 1, day));
	if (probe.getUTCFullYear() !== year || probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) {
		return { ok: false, error: "date is not valid" };
	}
	return { ok: true, value: date };
}

export function validateStartingRoom(room: number): Result<number, string> {
	if (Number.isFinite(room) === false || room < 0) {
		return { ok: false, error: "starting room must be a non-negative number" };
	}
	return { ok: true, value: room };
}

export function validateCashLedgerEvent(
	type: CashLedgerEventType,
	date: string,
	amount: number,
	todayIso: string,
): Result<CashLedgerEvent, string> {
	if (Number.isFinite(amount) === false || amount <= 0) {
		return { ok: false, error: "amount must be a positive number" };
	}
	const parsedDate = parseIsoDateString(date);
	if (parsedDate.ok === false) {
		return parsedDate;
	}
	if (parsedDate.value > todayIso) {
		return { ok: false, error: "date cannot be in the future" };
	}
	return { ok: true, value: { type, date: parsedDate.value, amount } };
}

export function defaultCashLedger(): CashLedger {
	return { startingRoom: 0, events: [] };
}

export function ledgerForAccount(ledgers: CashLedgers, account: ContributionAccount): CashLedger {
	return ledgers[account] ?? defaultCashLedger();
}

function eventsOnOrBefore(ledger: CashLedger, asOf: string): CashLedgerEvent[] {
	return ledger.events.filter((event) => event.date <= asOf).sort((a, b) => a.date.localeCompare(b.date));
}

export function tfsaWithdrawalRestoreOn(withdrawalDate: string): string {
	const year = Number(withdrawalDate.slice(0, 4));
	return String(year + 1).padStart(4, "0") + "-01-01";
}

export function totalContributions(events: CashLedgerEvent[]): number {
	let sum = 0;
	for (const event of events) {
		if (event.type === "contribution") {
			sum = sum + event.amount;
		}
	}
	return sum;
}

export function remainingRoomTfsa(ledger: CashLedger, asOf: string): number {
	let remaining = ledger.startingRoom;
	for (const event of eventsOnOrBefore(ledger, asOf)) {
		if (event.type === "contribution") {
			remaining = remaining - event.amount;
		} else if (asOf >= tfsaWithdrawalRestoreOn(event.date)) {
			remaining = remaining + event.amount;
		}
	}
	return remaining;
}

export function remainingRoomFhsa(ledger: CashLedger, asOf: string): number {
	let remaining = ledger.startingRoom;
	for (const event of eventsOnOrBefore(ledger, asOf)) {
		if (event.type === "contribution") {
			remaining = remaining - event.amount;
		} else {
			remaining = remaining + event.amount;
		}
	}
	return remaining;
}

export function fhsaLifetimeContributions(ledger: CashLedger, asOf: string): number {
	return totalContributions(eventsOnOrBefore(ledger, asOf));
}

export function contributionWarnings(account: ContributionAccount, ledger: CashLedger, asOf: string): string[] {
	const warnings: string[] = [];
	const remaining = account === "TFSA" ? remainingRoomTfsa(ledger, asOf) : remainingRoomFhsa(ledger, asOf);
	if (remaining < 0) {
		const over = Math.abs(remaining);
		warnings.push(`Over-contributed in ${account} by $${over.toFixed(2)} based on your ledger.`);
	}
	if (account === "FHSA") {
		const lifetime = fhsaLifetimeContributions(ledger, asOf);
		if (lifetime > FHSA_LIFETIME_CONTRIBUTION_CAP) {
			warnings.push(
				`FHSA lifetime contributions ($${lifetime.toFixed(2)}) exceed the $${FHSA_LIFETIME_CONTRIBUTION_CAP.toLocaleString("en-CA")} cap.`,
			);
		}
	}
	return warnings;
}

export function cloneCashLedgers(ledgers: CashLedgers): CashLedgers {
	const copy: CashLedgers = {};
	for (const account of ["TFSA", "FHSA"] as const) {
		const ledger = ledgers[account];
		if (ledger !== undefined) {
			copy[account] = {
				startingRoom: ledger.startingRoom,
				events: ledger.events.map((event) => ({ ...event })),
			};
		}
	}
	return copy;
}
