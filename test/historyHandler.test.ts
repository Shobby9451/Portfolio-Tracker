import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { dispatch } from "../src/server/framework/router";
import { clearYahooCooldownForTests } from "../src/server/priceProviders";
import { routes } from "../src/server/routes";
import { type AppService, startService } from "../src/server/service";
import { clearHistoryCacheForTests } from "../src/server/yahooHistory";

function historyChart(timestamps: number[], prices: number[]): string {
	return JSON.stringify({
		chart: {
			result: [{ timestamp: timestamps, indicators: { adjclose: [{ adjclose: prices }] } }],
		},
	});
}

const TS1 = 1_704_192_000;
const TS2 = 1_704_278_400;

async function serviceWithHoldings(): Promise<AppService> {
	const dir = await mkdtemp(join(tmpdir(), "history-"));
	const service = await startService(join(dir, "portfolios.json"));
	await dispatch(routes, service, "POST", "/portfolios", undefined);
	await dispatch(routes, service, "POST", "/buy", {
		symbol: "VCN.TO",
		shares: 10,
		price: 100,
		currency: "CAD",
		account: "TFSA",
	});
	return service;
}

afterEach(() => {
	clearHistoryCacheForTests();
	clearYahooCooldownForTests();
	vi.unstubAllGlobals();
});

describe("GET /history", () => {
	test("returns 400 for invalid range", async () => {
		const service = await serviceWithHoldings();
		const res = await dispatch(routes, service, "GET", "/history?range=2Y", undefined);
		expect(res.status).toBe(400);
	});

	test("returns computed history when Yahoo responses are valid", async () => {
		const service = await serviceWithHoldings();
		vi.stubGlobal("fetch", (url: string): Promise<Response> => {
			const symbol = decodeURIComponent(url.split("/chart/")[1]?.split("?")[0] ?? "");
			const prices: Record<string, string> = {
				"VCN.TO": historyChart([TS1, TS2], [100, 105]),
				"XEQT.TO": historyChart([TS1, TS2], [50, 51]),
			};
			const body = prices[symbol];
			if (body === undefined) {
				return Promise.resolve(new Response("missing", { status: 404 }));
			}
			return Promise.resolve(new Response(body, { status: 200 }));
		});
		const res = await dispatch(routes, service, "GET", "/history?range=1M", undefined);
		expect(res.status).toBe(200);
		expect(res.body).toMatchObject({
			range: "1M",
			benchmark: "XEQT.TO",
			portfolioValues: [1000, 1050],
			stats: { totalReturnPct: 5, benchmarkReturnPct: 2 },
		});
	});

	test("old saved JSON without history fields still loads portfolio", async () => {
		const dir = await mkdtemp(join(tmpdir(), "history-legacy-"));
		const path = join(dir, "portfolios.json");
		await writeFile(
			path,
			JSON.stringify([
				{
					holdings: [
						{
							symbol: "VCN.TO",
							shares: 1,
							avgCostPerShare: 50,
							currency: "CAD",
							account: "TFSA",
						},
					],
					transactions: [],
				},
			]),
		);
		const service = await startService(path);
		expect(service.portfolios[0]?.holdings).toHaveLength(1);
	});

	test("returns 400 when a holding history fetch fails", async () => {
		const service = await serviceWithHoldings();
		vi.stubGlobal("fetch", (url: string): Promise<Response> => {
			const symbol = decodeURIComponent(url.split("/chart/")[1]?.split("?")[0] ?? "");
			if (symbol === "VCN.TO") {
				return Promise.resolve(new Response("err", { status: 500 }));
			}
			return Promise.resolve(new Response(historyChart([TS1, TS2], [50, 51]), { status: 200 }));
		});
		const res = await dispatch(routes, service, "GET", "/history?range=1M", undefined);
		expect(res.status).toBe(400);
		expect((res.body as { error: string }).error).toContain("VCN");
	});
});
