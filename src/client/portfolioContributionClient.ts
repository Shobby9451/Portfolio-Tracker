import type { FetchLike } from "./apiTypes";
import {
	type ContributionRoomData,
	getContributionRoom,
	postContributionEvent,
	putContributionStartingRoom,
} from "./contributionApi";
import { type ContributionRoomElements, renderContributionRoom } from "./contributionRoomDom";

export type ContributionHost = {
	fetchLike: FetchLike;
	contribution: ContributionRoomElements;
	contributionRoom: ContributionRoomData | null;
	setContributionRoom(snapshot: ContributionRoomData | null): void;
	showMessage(text: string): void;
	clearMessage(): void;
};

export async function refreshContributionRoom(host: ContributionHost): Promise<void> {
	const result = await getContributionRoom(host.fetchLike);
	if (result.ok === false) {
		if (result.error.includes("no portfolio")) {
			host.setContributionRoom(null);
			renderContributionRoom(host.contribution, null);
			return;
		}
		host.showMessage(result.error);
		return;
	}
	host.setContributionRoom(result.value);
	renderContributionRoom(host.contribution, result.value);
}

export async function saveStartingRoomAction(
	host: ContributionHost,
	account: "TFSA" | "FHSA",
	room: number,
): Promise<void> {
	if (Number.isNaN(room)) {
		host.showMessage("Enter a valid starting room amount.");
		return;
	}
	const result = await putContributionStartingRoom(host.fetchLike, account, room);
	if (result.ok === false) {
		host.showMessage(result.error);
		return;
	}
	host.clearMessage();
	host.setContributionRoom(result.value);
	renderContributionRoom(host.contribution, result.value);
}

export async function addCashEventAction(
	host: ContributionHost,
	account: "TFSA" | "FHSA",
	type: "contribution" | "withdrawal",
	date: string,
	amount: number,
): Promise<void> {
	if (date === "" || Number.isNaN(amount)) {
		host.showMessage("Enter a valid date and amount.");
		return;
	}
	const result = await postContributionEvent(host.fetchLike, account, type, date, amount);
	if (result.ok === false) {
		host.showMessage(result.error);
		return;
	}
	host.clearMessage();
	host.setContributionRoom(result.value);
	renderContributionRoom(host.contribution, result.value);
}
