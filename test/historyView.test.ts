import { describe, expect, test } from "vitest";
import { historyChartSvg } from "../src/client/historyView";

describe("historyChartSvg", () => {
	test("shows start and end dates on the x-axis", () => {
		const dates = ["2024-01-02", "2024-06-15"];
		const svg = historyChartSvg(dates, [1000, 1100], [1000, 1050], "XEQT.TO");
		expect(svg).toContain("01/02/24");
		expect(svg).toContain("06/15/24");
	});
});
