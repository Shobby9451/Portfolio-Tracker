import {
	type CashLedger,
	type CashLedgers,
	type ContributionAccount,
	contributionWarnings,
	fhsaLifetimeContributions,
	ledgerForAccount,
	remainingRoomFhsa,
	remainingRoomTfsa,
} from "./contributionRoom";

const CONTRIBUTION_ACCOUNTS: ContributionAccount[] = ["TFSA", "FHSA"];

export type ContributionAccountSnapshot = {
	startingRoom: number;
	events: CashLedger["events"];
	remainingRoom: number;
	lifetimeContributions?: number;
	warnings: string[];
};

export type ContributionRoomSnapshot = {
	asOf: string;
	accounts: Record<ContributionAccount, ContributionAccountSnapshot>;
};

function accountSnapshot(account: ContributionAccount, ledger: CashLedger, asOf: string): ContributionAccountSnapshot {
	const remainingRoom = account === "TFSA" ? remainingRoomTfsa(ledger, asOf) : remainingRoomFhsa(ledger, asOf);
	const snapshot: ContributionAccountSnapshot = {
		startingRoom: ledger.startingRoom,
		events: [...ledger.events],
		remainingRoom,
		warnings: contributionWarnings(account, ledger, asOf),
	};
	if (account === "FHSA") {
		snapshot.lifetimeContributions = fhsaLifetimeContributions(ledger, asOf);
	}
	return snapshot;
}

export function buildContributionRoomSnapshot(ledgers: CashLedgers, asOf: string): ContributionRoomSnapshot {
	const accounts = {} as Record<ContributionAccount, ContributionAccountSnapshot>;
	for (const account of CONTRIBUTION_ACCOUNTS) {
		accounts[account] = accountSnapshot(account, ledgerForAccount(ledgers, account), asOf);
	}
	return { asOf, accounts };
}

export function todayIsoDate(): string {
	const now = new Date();
	const year = now.getFullYear();
	const month = String(now.getMonth() + 1).padStart(2, "0");
	const day = String(now.getDate()).padStart(2, "0");
	return `${year}-${month}-${day}`;
}
