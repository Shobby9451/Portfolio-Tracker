import { describe, expect, test } from "vitest";
import type { HoldingData, PerHoldingReturnData } from "../src/client/api";
import { holdingsListHtml } from "../src/client/view";
import {
	filterHoldingsByAccount,
	filterPerHoldingReturnsByAccount,
	holdingsEmptyMessage,
	parseAccountTabValue,
} from "../src/client/viewAccounts";

const sampleHoldings: HoldingData[] = [
	{ symbol: "NVDA", shares: 5, avgCostPerShare: 100, currency: "CAD", account: "TFSA" },
	{ symbol: "MSFT", shares: 3, avgCostPerShare: 200, currency: "CAD", account: "FHSA" },
];

describe("parseAccountTabValue", () => {
	test("empty string means all accounts", () => {
		expect(parseAccountTabValue("")).toBeUndefined();
	});

	test("parses valid account values", () => {
		expect(parseAccountTabValue("TFSA")).toBe("TFSA");
		expect(parseAccountTabValue("NON_REGISTERED")).toBe("NON_REGISTERED");
	});

	test("rejects unknown values", () => {
		expect(parseAccountTabValue("RRSP")).toBeUndefined();
	});
});

describe("filterHoldingsByAccount", () => {
	test("returns all holdings when no filter", () => {
		expect(filterHoldingsByAccount(sampleHoldings)).toHaveLength(2);
	});

	test("returns only matching account", () => {
		const filtered = filterHoldingsByAccount(sampleHoldings, "TFSA");
		expect(filtered).toHaveLength(1);
		expect(filtered[0]?.symbol).toBe("NVDA");
	});
});

describe("filterPerHoldingReturnsByAccount", () => {
	const returns: PerHoldingReturnData[] = [
		{ symbol: "NVDA", account: "TFSA", currency: "CAD", dollarReturn: 10, percentReturn: 0.1 },
		{ symbol: "MSFT", account: "FHSA", currency: "CAD", dollarReturn: 5, percentReturn: 0.05 },
	];

	test("filters returns to one account", () => {
		expect(filterPerHoldingReturnsByAccount(returns, "FHSA")).toHaveLength(1);
	});
});

describe("holdingsEmptyMessage", () => {
	test("mentions account name when scoped", () => {
		expect(holdingsEmptyMessage("TFSA")).toContain("TFSA");
	});
});

describe("holdingsListHtml", () => {
	test("groups by account when requested", () => {
		const html = holdingsListHtml(sampleHoldings, {}, undefined, true);
		expect(html).toContain("holdings-account-group");
		expect(html).toContain("TFSA");
	});

	test("flat list without group headers for single account", () => {
		const tfsaOnly = filterHoldingsByAccount(sampleHoldings, "TFSA");
		const html = holdingsListHtml(tfsaOnly, {}, undefined, false);
		expect(html).not.toContain("holdings-account-group");
		expect(html).toContain('data-symbol="NVDA"');
	});
});
