import type { HistoryPoint } from "./historyTypes";
import { runPortfolioHistoryPipeline } from "./portfolioHistoryPipeline";
import type { HistoryHoldingInput, PortfolioHistoryResult } from "./portfolioHistoryTypes";
import type { Result } from "./result";

export type {
	HistoryHoldingInput,
	HoldingContributionRow,
	PortfolioHistoryResult,
	PortfolioHistoryStats,
} from "./portfolioHistoryTypes";

export function computePortfolioHistory(
	holdings: HistoryHoldingInput[],
	priceBySymbol: Map<string, HistoryPoint[]>,
	fxPoints: HistoryPoint[],
	benchmarkPoints: HistoryPoint[],
): Result<PortfolioHistoryResult, string> {
	if (holdings.length === 0) {
		return { ok: false, error: "portfolio holdings cannot be empty" };
	}
	return runPortfolioHistoryPipeline(holdings, priceBySymbol, fxPoints, benchmarkPoints);
}
