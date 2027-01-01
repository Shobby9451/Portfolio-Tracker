import { describe, expect, test } from "vitest";
import type { PortfolioHistoryData } from "../src/client/historyApiParse";
import { renderHistoryData } from "../src/client/historyDom";
import { HYPOTHETICAL_HEADING } from "../src/client/historyView";
import { type HistoryHost, refreshPortfolioHistory } from "../src/client/portfolioHistoryClient";
import { setHistorySnapshotState } from "../src/client/portfolioPageHistory";

const sampleHistory: PortfolioHistoryData = {
	range: "1Y",
	benchmark: "XEQT.TO",
	dividendsNote: "Returns use Yahoo adjusted close, which includes reinvested dividends where Yahoo provides them.",
	dates: ["2024-01-02", "2024-01-03"],
	portfolioValues: [1000, 1050],
	benchmarkValues: [1000, 1020],
	effectiveStartDate: "2024-01-02",
	chartStartNote: "",
	stats: {
		totalReturnPct: 5,
		benchmarkReturnPct: 2,
		excessReturnPct: 3,
		annualizedVolatilityPct: 10,
		maxDrawdownPct: 1,
		bestDayPct: 5,
		worstDayPct: 0,
	},
	holdings: [{ symbol: "VCN.TO", contributionPct: 5 }],
};

function historyHostLikePage(): {
	host: HistoryHost;
	chartWrap: { innerHTML: string };
	statsGrid: { innerHTML: string };
	contributions: { innerHTML: string };
} {
	const chartWrap = { innerHTML: "" };
	const statsGrid = { innerHTML: "" };
	const contributions = { innerHTML: "" };
	const rangeGroup = {
		querySelectorAll: (): HTMLButtonElement[] => [],
	};
	const host: HistoryHost = {
		fetchLike: async (): Promise<Response> =>
			new Response(JSON.stringify(sampleHistory), {
				status: 200,
				headers: { "Content-Type": "application/json" },
			}),
		history: {
			section: {} as HTMLElement,
			rangeGroup: rangeGroup as unknown as HTMLElement,
			status: { textContent: "" } as HTMLElement,
			chartWrap: chartWrap as unknown as HTMLElement,
			explanation: { textContent: "" } as HTMLElement,
			chartNote: { hidden: true, textContent: "" } as HTMLElement,
			dividendsNote: { textContent: "" } as HTMLElement,
			statsGrid: statsGrid as unknown as HTMLElement,
			contributions: contributions as unknown as HTMLElement,
		},
		historySnapshot: null,
		historyRange: "1Y",
		holdingsInScopeCount: 1,
		readAccountFilter: () => undefined,
		setHistorySnapshot(snapshot: PortfolioHistoryData | null): void {
			setHistorySnapshotState(this as unknown as Parameters<typeof setHistorySnapshotState>[0], snapshot);
		},
		setHistoryRange(): void {},
		beginHistoryRefresh(): number {
			return 1;
		},
		isCurrentHistoryRefresh(): boolean {
			return true;
		},
	};
	return { host, chartWrap, statsGrid, contributions };
}

describe("history card client wiring", () => {
	test("refreshPortfolioHistory renders SVG chart and stats into DOM targets", async () => {
		const { host, chartWrap, statsGrid, contributions } = historyHostLikePage();
		await refreshPortfolioHistory(host);
		expect(host.historySnapshot?.stats.totalReturnPct).toBe(5);
		expect(chartWrap.innerHTML).toContain("<svg");
		expect(chartWrap.innerHTML).toContain("history-line-portfolio");
		expect(statsGrid.innerHTML).toContain("Total return");
		expect(contributions.innerHTML).toContain("VCN.TO");
	});

	test("empty scope refresh invalidates in-flight fetch", async () => {
		let resolveSlow: ((response: Response) => void) | undefined;
		let refreshId = 0;
		const chartWrap = { innerHTML: "prior" };
		const status = { textContent: "" };
		const host: HistoryHost = {
			...(historyHostLikePage().host as HistoryHost),
			holdingsInScopeCount: 1,
			history: {
				...(historyHostLikePage().host.history as HistoryHost["history"]),
				chartWrap: chartWrap as unknown as HTMLElement,
				status: status as HTMLElement,
			},
			beginHistoryRefresh(): number {
				refreshId = refreshId + 1;
				return refreshId;
			},
			isCurrentHistoryRefresh(requestId: number): boolean {
				return requestId === refreshId;
			},
			fetchLike: (): Promise<Response> =>
				new Promise((resolve) => {
					resolveSlow = resolve;
				}),
		};
		const slow = refreshPortfolioHistory(host);
		host.holdingsInScopeCount = 0;
		await refreshPortfolioHistory(host);
		expect(host.historySnapshot).toBeNull();
		expect(status.textContent).toBe("No holdings in this account to chart.");
		expect(chartWrap.innerHTML).toBe("");
		resolveSlow?.(
			new Response(JSON.stringify(sampleHistory), {
				status: 200,
				headers: { "Content-Type": "application/json" },
			}),
		);
		await slow;
		expect(host.historySnapshot).toBeNull();
		expect(chartWrap.innerHTML).toBe("");
		expect(status.textContent).toBe("No holdings in this account to chart.");
	});

	test("stale history refresh does not overwrite a newer response", async () => {
		let resolveFirst: ((response: Response) => void) | undefined;
		let resolveSecond: ((response: Response) => void) | undefined;
		let call = 0;
		const slowBody = JSON.stringify({
			...sampleHistory,
			stats: { ...sampleHistory.stats, totalReturnPct: 1 },
		});
		const fastBody = JSON.stringify({
			...sampleHistory,
			stats: { ...sampleHistory.stats, totalReturnPct: 99 },
		});
		let refreshId = 0;
		const host: HistoryHost = {
			...(historyHostLikePage().host as HistoryHost),
			beginHistoryRefresh(): number {
				refreshId = refreshId + 1;
				return refreshId;
			},
			isCurrentHistoryRefresh(requestId: number): boolean {
				return requestId === refreshId;
			},
			fetchLike: (): Promise<Response> => {
				call = call + 1;
				if (call === 1) {
					return new Promise((resolve) => {
						resolveFirst = resolve;
					});
				}
				return new Promise((resolve) => {
					resolveSecond = resolve;
				});
			},
		};
		const first = refreshPortfolioHistory(host);
		const second = refreshPortfolioHistory(host);
		resolveSecond?.(new Response(fastBody, { status: 200, headers: { "Content-Type": "application/json" } }));
		await second;
		expect(host.historySnapshot?.stats.totalReturnPct).toBe(99);
		resolveFirst?.(new Response(slowBody, { status: 200, headers: { "Content-Type": "application/json" } }));
		await first;
		expect(host.historySnapshot?.stats.totalReturnPct).toBe(99);
	});

	test("renderHistoryData uses the hypothetical heading copy", () => {
		const chartWrap = { innerHTML: "" };
		const elements = {
			section: {} as HTMLElement,
			rangeGroup: { querySelectorAll: (): HTMLButtonElement[] => [] } as unknown as HTMLElement,
			status: { textContent: "" } as HTMLElement,
			chartWrap: chartWrap as unknown as HTMLElement,
			explanation: { textContent: "" } as HTMLElement,
			chartNote: { hidden: true, textContent: "" } as HTMLElement,
			dividendsNote: { textContent: "" } as HTMLElement,
			statsGrid: { innerHTML: "" } as HTMLElement,
			contributions: { innerHTML: "" } as HTMLElement,
		};
		renderHistoryData(elements, sampleHistory);
		expect(HYPOTHETICAL_HEADING).toBe("Hypothetical: today's holdings at past prices");
		expect(chartWrap.innerHTML.length).toBeGreaterThan(20);
	});
});
