import type { ContributionAccount } from "../contributionRoom";
import type { Result } from "../result";
import { deleteJson, fieldsOf, getJson, numberField, postJson, putJson, stringField, toList } from "./apiSupport";
import type { FetchLike } from "./apiTypes";

const CONTRIBUTION_ACCOUNTS: ContributionAccount[] = ["TFSA", "FHSA"];

export type ContributionLedgerEventData = {
	type: "contribution" | "withdrawal";
	date: string;
	amount: number;
};

export type ContributionAccountData = {
	startingRoom: number;
	events: ContributionLedgerEventData[];
	remainingRoom: number;
	lifetimeContributions?: number;
	warnings: string[];
};

export type ContributionRoomData = {
	asOf: string;
	accounts: Record<ContributionAccount, ContributionAccountData>;
};

function toContributionEvent(value: unknown): Result<ContributionLedgerEventData, string> {
	const fields = fieldsOf(value);
	if (fields === undefined) {
		return { ok: false, error: "expected a contribution event object" };
	}
	const type = stringField(fields, "type");
	const date = stringField(fields, "date");
	const amount = numberField(fields, "amount");
	if (type.ok === false) {
		return type;
	}
	if (date.ok === false) {
		return date;
	}
	if (amount.ok === false) {
		return amount;
	}
	if (type.value !== "contribution" && type.value !== "withdrawal") {
		return { ok: false, error: 'type must be "contribution" or "withdrawal"' };
	}
	return { ok: true, value: { type: type.value, date: date.value, amount: amount.value } };
}

function toContributionAccount(value: unknown): Result<ContributionAccountData, string> {
	const fields = fieldsOf(value);
	if (fields === undefined) {
		return { ok: false, error: "expected a contribution account object" };
	}
	const startingRoom = numberField(fields, "startingRoom");
	const remainingRoom = numberField(fields, "remainingRoom");
	if (startingRoom.ok === false) {
		return startingRoom;
	}
	if (remainingRoom.ok === false) {
		return remainingRoom;
	}
	const events = toList(fields.events, toContributionEvent);
	if (events.ok === false) {
		return events;
	}
	const warnings = toList(fields.warnings, (item) => {
		if (typeof item !== "string") {
			return { ok: false, error: "expected warning strings" };
		}
		return { ok: true, value: item };
	});
	if (warnings.ok === false) {
		return warnings;
	}
	const account: ContributionAccountData = {
		startingRoom: startingRoom.value,
		remainingRoom: remainingRoom.value,
		events: events.value,
		warnings: warnings.value,
	};
	if (fields.lifetimeContributions !== undefined) {
		const lifetime = numberField(fields, "lifetimeContributions");
		if (lifetime.ok === false) {
			return lifetime;
		}
		account.lifetimeContributions = lifetime.value;
	}
	return { ok: true, value: account };
}

export function toContributionRoom(value: unknown): Result<ContributionRoomData, string> {
	const fields = fieldsOf(value);
	if (fields === undefined) {
		return { ok: false, error: "expected contribution room object" };
	}
	const asOf = stringField(fields, "asOf");
	if (asOf.ok === false) {
		return asOf;
	}
	const accountsField = fieldsOf(fields.accounts);
	if (accountsField === undefined) {
		return { ok: false, error: "expected accounts object" };
	}
	const accounts = {} as Record<ContributionAccount, ContributionAccountData>;
	for (const account of CONTRIBUTION_ACCOUNTS) {
		const parsed = toContributionAccount(accountsField[account]);
		if (parsed.ok === false) {
			return parsed;
		}
		accounts[account] = parsed.value;
	}
	return { ok: true, value: { asOf: asOf.value, accounts } };
}

export async function getContributionRoom(fetchLike: FetchLike): Promise<Result<ContributionRoomData, string>> {
	const body = await getJson(fetchLike, "contribution-room");
	if (body.ok === false) {
		return body;
	}
	return toContributionRoom(body.value);
}

export async function putContributionStartingRoom(
	fetchLike: FetchLike,
	account: "TFSA" | "FHSA",
	startingRoom: number,
): Promise<Result<ContributionRoomData, string>> {
	const body = await putJson(fetchLike, "contribution-room/starting-room", { account, startingRoom });
	if (body.ok === false) {
		return body;
	}
	return toContributionRoom(body.value);
}

export async function postContributionEvent(
	fetchLike: FetchLike,
	account: "TFSA" | "FHSA",
	type: "contribution" | "withdrawal",
	date: string,
	amount: number,
): Promise<Result<ContributionRoomData, string>> {
	const body = await postJson(fetchLike, "contribution-room/events", { account, type, date, amount });
	if (body.ok === false) {
		return body;
	}
	return toContributionRoom(body.value);
}

export async function deleteContributionEvent(
	fetchLike: FetchLike,
	account: "TFSA" | "FHSA",
	eventIndex: number,
): Promise<Result<ContributionRoomData, string>> {
	const body = await deleteJson(fetchLike, "contribution-room/events", { account, eventIndex });
	if (body.ok === false) {
		return body;
	}
	return toContributionRoom(body.value);
}
