import { parseCashLedgerEventType, parseContributionAccount } from "../contributionRoom";
import { buildContributionRoomSnapshot, todayIsoDate } from "../contributionRoomSnapshot";
import { applyCashLedgerEvent, applyStartingRoom, removeCashLedgerEvent } from "../portfolioContribution";
import { fail, type HttpRequest, type HttpResponse, respond } from "./framework/router";
import { type AppService, saveService } from "./service";

export function getContributionRoom(_request: HttpRequest, service: AppService): HttpResponse {
	const portfolio = service.portfolios[0];
	if (portfolio === undefined) {
		return fail(404, "no portfolio");
	}
	const asOf = todayIsoDate();
	return respond(200, buildContributionRoomSnapshot(portfolio.contributionLedgers, asOf));
}

export async function putContributionStartingRoom(request: HttpRequest, service: AppService): Promise<HttpResponse> {
	const portfolio = service.portfolios[0];
	if (portfolio === undefined) {
		return fail(404, "no portfolio");
	}
	const body = request.body;
	if (typeof body !== "object" || body === null || Array.isArray(body)) {
		return fail(400, "body must be an object with account and startingRoom");
	}
	const { account, startingRoom } = body as { account: unknown; startingRoom: unknown };
	const parsedAccount = parseContributionAccount(account);
	if (parsedAccount.ok === false) {
		return fail(400, parsedAccount.error);
	}
	if (typeof startingRoom !== "number") {
		return fail(400, "startingRoom must be a number");
	}
	const updated = applyStartingRoom(portfolio, parsedAccount.value, startingRoom);
	if (updated.ok === false) {
		return fail(400, updated.error);
	}
	service.portfolios[0] = updated.value;
	const saved = await saveService(service);
	if (saved.ok === false) {
		service.portfolios[0] = portfolio;
		return fail(500, saved.error);
	}
	const asOf = todayIsoDate();
	return respond(200, buildContributionRoomSnapshot(updated.value.contributionLedgers, asOf));
}

export async function postContributionEvent(request: HttpRequest, service: AppService): Promise<HttpResponse> {
	const portfolio = service.portfolios[0];
	if (portfolio === undefined) {
		return fail(404, "no portfolio");
	}
	const body = request.body;
	if (typeof body !== "object" || body === null || Array.isArray(body)) {
		return fail(400, "body must be an object with account, type, date, and amount");
	}
	const { account, type, date, amount } = body as {
		account: unknown;
		type: unknown;
		date: unknown;
		amount: unknown;
	};
	const parsedAccount = parseContributionAccount(account);
	if (parsedAccount.ok === false) {
		return fail(400, parsedAccount.error);
	}
	const parsedType = parseCashLedgerEventType(type);
	if (parsedType.ok === false) {
		return fail(400, parsedType.error);
	}
	if (typeof date !== "string") {
		return fail(400, "date must be a string");
	}
	if (typeof amount !== "number") {
		return fail(400, "amount must be a number");
	}
	const asOf = todayIsoDate();
	const updated = applyCashLedgerEvent(portfolio, parsedAccount.value, parsedType.value, date, amount, asOf);
	if (updated.ok === false) {
		return fail(400, updated.error);
	}
	service.portfolios[0] = updated.value;
	const saved = await saveService(service);
	if (saved.ok === false) {
		service.portfolios[0] = portfolio;
		return fail(500, saved.error);
	}
	return respond(200, buildContributionRoomSnapshot(updated.value.contributionLedgers, asOf));
}

export async function deleteContributionEvent(request: HttpRequest, service: AppService): Promise<HttpResponse> {
	const portfolio = service.portfolios[0];
	if (portfolio === undefined) {
		return fail(404, "no portfolio");
	}
	const body = request.body;
	if (typeof body !== "object" || body === null || Array.isArray(body)) {
		return fail(400, "body must be an object with account and eventIndex");
	}
	const { account, eventIndex } = body as { account: unknown; eventIndex: unknown };
	const parsedAccount = parseContributionAccount(account);
	if (parsedAccount.ok === false) {
		return fail(400, parsedAccount.error);
	}
	if (typeof eventIndex !== "number") {
		return fail(400, "eventIndex must be a number");
	}
	const updated = removeCashLedgerEvent(portfolio, parsedAccount.value, eventIndex);
	if (updated.ok === false) {
		return fail(400, updated.error);
	}
	service.portfolios[0] = updated.value;
	const saved = await saveService(service);
	if (saved.ok === false) {
		service.portfolios[0] = portfolio;
		return fail(500, saved.error);
	}
	const asOf = todayIsoDate();
	return respond(200, buildContributionRoomSnapshot(updated.value.contributionLedgers, asOf));
}
