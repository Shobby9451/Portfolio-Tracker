import type { HistoryRange } from "../historyRange";
import type { Result } from "../result";
import { getJson } from "./apiSupport";
import type { Account, FetchLike } from "./apiTypes";
import { parsePortfolioHistoryBody } from "./historyApiParse";

export type { PortfolioHistoryData } from "./historyApiParse";
export { parsePortfolioHistoryBody } from "./historyApiParse";

export async function getPortfolioHistory(
	fetchLike: FetchLike,
	range: HistoryRange,
	account?: Account,
): Promise<Result<import("./historyApiParse").PortfolioHistoryData, string>> {
	let url = "/history?range=" + encodeURIComponent(range);
	if (account !== undefined) {
		url += "&account=" + encodeURIComponent(account);
	}
	const response = await getJson(fetchLike, url);
	if (response.ok === false) {
		return response;
	}
	return parsePortfolioHistoryBody(response.value);
}
