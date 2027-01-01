import { describe, expect, test } from "vitest";
import { historyRangeStartDate } from "../src/historyRangeDates";

describe("historyRangeStartDate", () => {
	test("Mar 31 minus 1M clamps to last day of February", () => {
		const mar31 = Date.parse("2024-03-31T12:00:00Z");
		expect(historyRangeStartDate("1M", mar31)).toBe("2024-02-29");
		const mar31NonLeap = Date.parse("2025-03-31T12:00:00Z");
		expect(historyRangeStartDate("1M", mar31NonLeap)).toBe("2025-02-28");
	});

	test("May 31 minus 3M clamps to last day of February", () => {
		const may31 = Date.parse("2024-05-31T12:00:00Z");
		expect(historyRangeStartDate("3M", may31)).toBe("2024-02-29");
	});
});
