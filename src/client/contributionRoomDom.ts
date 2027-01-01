import type { ContributionRoomData } from "./contributionApi";
import { contributionRoomHtml, contributionWarningsHtml } from "./contributionRoomView";

export type ContributionRoomElements = {
	contributionSection: HTMLElement;
	contributionGrid: HTMLElement;
	contributionWarnings: HTMLElement;
};

export function queryContributionElements(document: Document): ContributionRoomElements {
	return {
		contributionSection: document.querySelector("#contribution-room-section") as HTMLElement,
		contributionGrid: document.querySelector("#contribution-room-grid") as HTMLElement,
		contributionWarnings: document.querySelector("#contribution-room-warnings") as HTMLElement,
	};
}

export function renderContributionRoom(
	elements: ContributionRoomElements,
	snapshot: ContributionRoomData | null,
): void {
	if (snapshot === null) {
		elements.contributionGrid.innerHTML = "";
		elements.contributionWarnings.hidden = true;
		elements.contributionWarnings.innerHTML = "";
		return;
	}
	elements.contributionGrid.innerHTML = contributionRoomHtml(snapshot);
	const warnings = contributionWarningsHtml(snapshot);
	elements.contributionWarnings.innerHTML = warnings;
	elements.contributionWarnings.hidden = warnings === "";
}
