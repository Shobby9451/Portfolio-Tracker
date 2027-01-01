import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { dispatch } from "../src/server/framework/router";
import { routes } from "../src/server/routes";
import { type AppService, startService } from "../src/server/service";

async function serviceWithPortfolio(): Promise<AppService> {
	const dir = await mkdtemp(join(tmpdir(), "portfolios-"));
	const path = join(dir, "portfolios.json");
	const service = await startService(path);
	await dispatch(routes, service, "POST", "/portfolios", undefined);
	return service;
}

describe("contribution room API", () => {
	test("returns empty ledgers for a new portfolio", async () => {
		const service = await serviceWithPortfolio();
		const res = await dispatch(routes, service, "GET", "/contribution-room", undefined);
		expect(res.status).toBe(200);
		const body = res.body as { accounts: { TFSA: { remainingRoom: number } } };
		expect(body.accounts.TFSA.remainingRoom).toBe(0);
	});

	test("rejects future contribution events", async () => {
		const service = await serviceWithPortfolio();
		const res = await dispatch(routes, service, "POST", "/contribution-room/events", {
			account: "TFSA",
			type: "contribution",
			date: "2099-01-01",
			amount: 100,
		});
		expect(res.status).toBe(400);
	});

	test("deletes a ledger event by index", async () => {
		const service = await serviceWithPortfolio();
		await dispatch(routes, service, "POST", "/contribution-room/events", {
			account: "TFSA",
			type: "contribution",
			date: "2024-01-10",
			amount: 500,
		});
		await dispatch(routes, service, "POST", "/contribution-room/events", {
			account: "TFSA",
			type: "withdrawal",
			date: "2024-02-10",
			amount: 200,
		});
		const deleted = await dispatch(routes, service, "DELETE", "/contribution-room/events", {
			account: "TFSA",
			eventIndex: 0,
		});
		expect(deleted.status).toBe(200);
		const body = deleted.body as { accounts: { TFSA: { events: unknown[] } } };
		expect(body.accounts.TFSA.events).toHaveLength(1);
	});

	test("persists starting room and events", async () => {
		const service = await serviceWithPortfolio();
		await dispatch(routes, service, "PUT", "/contribution-room/starting-room", {
			account: "FHSA",
			startingRoom: 5000,
		});
		await dispatch(routes, service, "POST", "/contribution-room/events", {
			account: "FHSA",
			type: "contribution",
			date: "2024-01-15",
			amount: 1000,
		});
		const res = await dispatch(routes, service, "GET", "/contribution-room", undefined);
		const body = res.body as { accounts: { FHSA: { remainingRoom: number; lifetimeContributions: number } } };
		expect(body.accounts.FHSA.remainingRoom).toBe(4000);
		expect(body.accounts.FHSA.lifetimeContributions).toBe(1000);
	});
});
