import type { FetchLike } from "./apiTypes";
import type { ContributionRoomData } from "./contributionApi";
import type { ContributionRoomElements } from "./contributionRoomDom";
import { refreshContributionRoom } from "./portfolioContributionClient";

export type ContributionPageSlice = {
	fetchLike: FetchLike;
	contribution: ContributionRoomElements;
	contributionRoom: ContributionRoomData | null;
	setContributionRoom(snapshot: ContributionRoomData | null): void;
	showMessage(text: string): void;
	clearMessage(): void;
};

export function setContributionRoomState(page: ContributionPageSlice, snapshot: ContributionRoomData | null): void {
	page.setContributionRoom(snapshot);
}

export function reloadContributionRoom(page: ContributionPageSlice): Promise<void> {
	return refreshContributionRoom(page);
}
