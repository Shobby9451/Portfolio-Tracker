import { afterEach, describe, expect, test } from "vitest";
import { historyRangeStartDate } from "../src/historyRangeDates";
import { buildTwelveDataHistoryUrl, twelveDataHistorySymbolParam } from "../src/server/twelveDataHistory";
import { parseTwelveDataTimeSeries } from "../src/server/twelveDataHistoryParse";

const NOW = Date.parse("2026-06-15T12:00:00Z");

describe("parseTwelveDataTimeSeries", () => {
	test("sorts newest-first string closes ascending and drops invalid rows", () => {
		const body = {
			status: "ok",
			values: [
				{ datetime: "2026-06-10", close: "110" },
				{ datetime: "bad-date", close: "1" },
				{ datetime: "2026-06-01", close: "not-a-number" },
				{ datetime: "2026-05-01", close: "100" },
				{ datetime: "2026-06-12", close: "105" },
			],
		};
		const parsed = parseTwelveDataTimeSeries(body, "NVDA", "2026-05-01", "2026-06-30");
		expect(parsed.ok).toBe(true);
		if (parsed.ok === false) {
			return;
		}
		expect(parsed.value.map((point) => point.date)).toEqual(["2026-05-01", "2026-06-10", "2026-06-12"]);
		expect(parsed.value[0].adjClose).toBe(100);
	});

	test("status error is a failure", () => {
		expect(parseTwelveDataTimeSeries({ status: "error", message: "nope" }, "NVDA", "2026-01-01", "2026-12-31").ok).toBe(
			false,
		);
	});
});

describe("Twelve Data history request shape", () => {
	test("USDCAD=X maps to USD/CAD symbol param", () => {
		expect(twelveDataHistorySymbolParam("USDCAD=X")).toBe("USD/CAD");
	});

	test("buildTwelveDataHistoryUrl includes interval, adjust, outputsize, and start_date", () => {
		const url = buildTwelveDataHistoryUrl("NVDA", "1Y", "secret-key", NOW);
		expect(url).toContain("interval=1day");
		expect(url).toContain("adjust=all");
		expect(url).toContain("outputsize=5000");
		expect(url).toContain("symbol=NVDA");
		expect(url).toContain("start_date=" + historyRangeStartDate("1Y", NOW));
		expect(url).toContain("apikey=");
	});
});
