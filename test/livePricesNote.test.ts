import { describe, expect, test } from "vitest";
import { livePricesNoteForPartial } from "../src/client/portfolioLivePrices";

describe("livePricesNoteForPartial", () => {
	test("names symbols that need manual prices", () => {
		expect(livePricesNoteForPartial({ "COPP.TO": "rate limited" })).toBe(
			"Live price unavailable for COPP.TO; enter manual prices for those symbols.",
		);
	});

	test("returns null when every symbol quoted", () => {
		expect(livePricesNoteForPartial(undefined)).toBeNull();
	});
});
