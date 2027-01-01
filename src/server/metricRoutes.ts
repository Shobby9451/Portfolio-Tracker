import { fail, type HttpRequest, type HttpResponse, respond } from "./framework/router";
import { fetchLivePrices } from "./prices";
import type { AppService } from "./service";
import { parsePricesAndFx } from "./valueQuery";

export function getTotalValue(request: HttpRequest, service: AppService): HttpResponse {
	const portfolio = service.portfolios[0];
	if (portfolio === undefined) {
		return fail(404, "no portfolio");
	}
	const parsed = parsePricesAndFx(request.query);
	if (parsed.ok === false) {
		return fail(400, parsed.error);
	}
	const result = portfolio.getTotalValue(parsed.value.prices, parsed.value.fxRate, parsed.value.account);
	if (result.ok === false) {
		return fail(400, result.error);
	}
	return respond(200, { totalValue: result.value });
}

export function getWeights(request: HttpRequest, service: AppService): HttpResponse {
	const portfolio = service.portfolios[0];
	if (portfolio === undefined) {
		return fail(404, "no portfolio");
	}
	const parsed = parsePricesAndFx(request.query);
	if (parsed.ok === false) {
		return fail(400, parsed.error);
	}
	const result = portfolio.getWeights(parsed.value.prices, parsed.value.fxRate, parsed.value.account);
	if (result.ok === false) {
		return fail(400, result.error);
	}
	return respond(200, { weights: result.value });
}

export function getPortfolioReturns(request: HttpRequest, service: AppService): HttpResponse {
	const portfolio = service.portfolios[0];
	if (portfolio === undefined) {
		return fail(404, "no portfolio");
	}
	const parsed = parsePricesAndFx(request.query);
	if (parsed.ok === false) {
		return fail(400, parsed.error);
	}
	const result = portfolio.getPortfolioReturns(parsed.value.prices, parsed.value.fxRate, parsed.value.account);
	if (result.ok === false) {
		return fail(400, result.error);
	}
	return respond(200, result.value);
}

export function getPerHoldingReturns(request: HttpRequest, service: AppService): HttpResponse {
	const portfolio = service.portfolios[0];
	if (portfolio === undefined) {
		return fail(404, "no portfolio");
	}
	const parsed = parsePricesAndFx(request.query);
	if (parsed.ok === false) {
		return fail(400, parsed.error);
	}
	const result = portfolio.getPerHoldingReturns(parsed.value.prices);
	if (result.ok === false) {
		return fail(400, result.error);
	}
	return respond(200, result.value);
}

export function getTransactions(request: HttpRequest, service: AppService): HttpResponse {
	const portfolio = service.portfolios[0];
	if (portfolio === undefined) {
		return fail(404, "no portfolio");
	}
	return respond(200, portfolio.transactions);
}

export async function getLivePrices(request: HttpRequest, _service: AppService): Promise<HttpResponse> {
	const raw = request.query.symbols;
	if (raw === undefined || raw.trim() === "") {
		return fail(400, "query parameter symbols is required (for example symbols=NVDA,MSFT)");
	}
	const symbols = raw
		.split(",")
		.map((part) => part.trim())
		.filter((part) => part !== "");
	const fetched = await fetchLivePrices(symbols);
	if (fetched.ok === false) {
		return fail(400, fetched.error);
	}
	return respond(200, fetched.value);
}
