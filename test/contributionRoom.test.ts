import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import {
	type CashLedger,
	FHSA_LIFETIME_CONTRIBUTION_CAP,
	fhsaLifetimeContributions,
	remainingRoomFhsa,
	remainingRoomTfsa,
	tfsaWithdrawalRestoreOn,
	validateCashLedgerEvent,
} from "../src/contributionRoom";
import { Portfolio } from "../src/portfolio";
import { applyStartingRoom } from "../src/portfolioContribution";
import { startService } from "../src/server/service";

function ledger(startingRoom: number, events: CashLedger["events"] = []): CashLedger {
	return { startingRoom, events };
}

describe("contribution room math", () => {
	test("remaining room subtracts contributions from starting room", () => {
		const state = ledger(10_000, [{ type: "contribution", date: "2024-03-01", amount: 2_000 }]);
		expect(remainingRoomTfsa(state, "2024-06-01")).toBe(8_000);
		expect(remainingRoomFhsa(state, "2024-06-01")).toBe(8_000);
	});

	test("TFSA withdrawal restores room on the following January 1", () => {
		const state = ledger(5_000, [
			{ type: "contribution", date: "2024-01-15", amount: 5_000 },
			{ type: "withdrawal", date: "2024-06-01", amount: 1_000 },
		]);
		expect(tfsaWithdrawalRestoreOn("2024-06-01")).toBe("2025-01-01");
		expect(remainingRoomTfsa(state, "2024-12-31")).toBe(0);
		expect(remainingRoomTfsa(state, "2025-01-01")).toBe(1_000);
	});

	test("FHSA withdrawal does not restore remaining room", () => {
		const state = ledger(8_000, [
			{ type: "contribution", date: "2024-02-01", amount: 2_000 },
			{ type: "withdrawal", date: "2024-05-01", amount: 500 },
		]);
		expect(remainingRoomFhsa(state, "2024-12-31")).toBe(6_000);
	});

	test("FHSA counts lifetime contributions toward the $40,000 cap", () => {
		const state = ledger(50_000, [
			{ type: "contribution", date: "2023-01-01", amount: 20_000 },
			{ type: "contribution", date: "2024-01-01", amount: 25_000 },
		]);
		expect(fhsaLifetimeContributions(state, "2024-06-01")).toBe(45_000);
		expect(remainingRoomFhsa(state, "2024-06-01")).toBe(5_000);
		expect(45_000 > FHSA_LIFETIME_CONTRIBUTION_CAP).toBe(true);
	});

	test("detects negative remaining room as over-contribution", () => {
		const state = ledger(1_000, [{ type: "contribution", date: "2024-01-01", amount: 1_500 }]);
		expect(remainingRoomTfsa(state, "2024-06-01")).toBe(-500);
	});
});

describe("contribution event validation", () => {
	test("rejects negative amounts and future dates", () => {
		expect(validateCashLedgerEvent("contribution", "2024-01-01", -1, "2024-06-01").ok).toBe(false);
		expect(validateCashLedgerEvent("contribution", "2025-12-31", 100, "2024-06-01").ok).toBe(false);
	});
});

describe("portfolio contribution mutations", () => {
	test("preserves ledgers across buy and sell", () => {
		const withRoom = applyStartingRoom(new Portfolio([]), "TFSA", 8_000);
		expect(withRoom.ok).toBe(true);
		if (withRoom.ok === false) {
			return;
		}
		const bought = withRoom.value.buyShares("NVDA", 1, 100, "CAD", "TFSA");
		expect(bought.ok).toBe(true);
		if (bought.ok === false) {
			return;
		}
		expect(bought.value.contributionLedgers.TFSA?.startingRoom).toBe(8_000);
	});
});

describe("old saved files without contribution data", () => {
	test("load legacy portfolio JSON", async () => {
		const dir = await mkdtemp(join(tmpdir(), "portfolio-"));
		const path = join(dir, "data.json");
		await writeFile(
			path,
			JSON.stringify([
				{
					holdings: [{ symbol: "NVDA", shares: 1, avgCostPerShare: 100, currency: "CAD", account: "TFSA" }],
					transactions: [],
				},
			]),
		);
		const service = await startService(path);
		expect(service.portfolios).toHaveLength(1);
		expect(service.portfolios[0]?.contributionLedgers).toEqual({});
		await rm(dir, { recursive: true, force: true });
	});
});
