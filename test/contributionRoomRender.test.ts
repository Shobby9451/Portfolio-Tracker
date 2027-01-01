import { describe, expect, test } from "vitest";
import type { ContributionRoomData } from "../src/client/contributionApi";
import { type ContributionHost, refreshContributionRoom } from "../src/client/portfolioContributionClient";
import { setContributionRoomState } from "../src/client/portfolioPageContribution";

function accountData(remainingRoom: number): ContributionRoomData["accounts"]["TFSA"] {
	return { startingRoom: remainingRoom, events: [], remainingRoom, warnings: [] };
}

const sampleSnapshot: ContributionRoomData = {
	asOf: "2024-06-01",
	accounts: {
		TFSA: accountData(7_000),
		FHSA: { ...accountData(4_000), lifetimeContributions: 0 },
	},
};

type TestGrid = { innerHTML: string };
type TestWarnings = { innerHTML: string; hidden: boolean };

function hostLikePortfolioPage(): { host: ContributionHost; grid: TestGrid } {
	const grid: TestGrid = { innerHTML: "" };
	const warnings: TestWarnings = { innerHTML: "", hidden: true };
	const host = {
		fetchLike: async (): Promise<Response> =>
			new Response(JSON.stringify(sampleSnapshot), {
				status: 200,
				headers: { "Content-Type": "application/json" },
			}),
		contribution: {
			contributionSection: {} as HTMLElement,
			contributionGrid: grid as unknown as HTMLElement,
			contributionWarnings: warnings as unknown as HTMLElement,
		},
		contributionRoom: null as ContributionRoomData | null,
		setContributionRoom(snapshot: ContributionRoomData | null): void {
			setContributionRoomState(this, snapshot);
		},
		showMessage: (): void => {},
		clearMessage: (): void => {},
	};
	return { host, grid };
}

describe("contribution room client render", () => {
	test("setContributionRoomState assigns state without recursing through setContributionRoom", () => {
		const { host } = hostLikePortfolioPage();
		expect(() => setContributionRoomState(host, sampleSnapshot)).not.toThrow();
		expect(host.contributionRoom).toEqual(sampleSnapshot);
	});

	test("refreshContributionRoom sets state and renders TFSA and FHSA panels", async () => {
		const { host, grid } = hostLikePortfolioPage();
		await refreshContributionRoom(host);
		expect(host.contributionRoom).toEqual(sampleSnapshot);
		expect(grid.innerHTML).toContain('id="contribution-tfsa-panel"');
		expect(grid.innerHTML).toContain('id="contribution-fhsa-panel"');
	});
});
