import { parseHistoryRange } from "../historyRange";
import { type Account, parseAccount } from "../portfolio";
import { fail, type HttpRequest, type HttpResponse, respond } from "./framework/router";
import { buildPortfolioHistory, DEFAULT_BENCHMARK_SYMBOL } from "./historyService";
import type { AppService } from "./service";

export async function getPortfolioHistory(request: HttpRequest, service: AppService): Promise<HttpResponse> {
	const portfolio = service.portfolios[0];
	if (portfolio === undefined) {
		return fail(404, "no portfolio");
	}
	const parsedRange = parseHistoryRange(request.query.range);
	if (parsedRange.ok === false) {
		return fail(400, parsedRange.error);
	}
	const rawBenchmark = request.query.benchmark?.trim();
	const benchmark = rawBenchmark === undefined || rawBenchmark === "" ? DEFAULT_BENCHMARK_SYMBOL : rawBenchmark;
	let account: Account | undefined;
	const accountRaw = request.query.account;
	if (accountRaw !== undefined) {
		const parsedAccount = parseAccount(accountRaw);
		if (parsedAccount.ok === false) {
			return fail(400, parsedAccount.error);
		}
		account = parsedAccount.value;
	}
	const result = await buildPortfolioHistory(
		portfolio.holdings.map((holding) => ({
			symbol: holding.symbol,
			shares: holding.shares,
			currency: holding.currency,
			account: holding.account,
		})),
		parsedRange.value,
		benchmark,
		account,
		fetch,
		Date.now(),
	);
	if (result.ok === false) {
		return fail(400, result.error);
	}
	return respond(200, result.value);
}
