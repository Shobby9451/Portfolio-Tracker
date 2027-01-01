import type { Currency } from "./portfolioTypes";

export type HistoryHoldingInput = { symbol: string; shares: number; currency: Currency };

export type PortfolioHistoryStats = {
	totalReturnPct: number;
	benchmarkReturnPct: number;
	excessReturnPct: number;
	annualizedVolatilityPct: number;
	maxDrawdownPct: number;
	bestDayPct: number;
	worstDayPct: number;
};

export type HoldingContributionRow = { symbol: string; contributionPct: number };

export type PortfolioHistoryResult = {
	dates: string[];
	portfolioValues: number[];
	benchmarkValues: number[];
	effectiveStartDate: string;
	chartStartNote: string;
	stats: PortfolioHistoryStats;
	holdings: HoldingContributionRow[];
};
