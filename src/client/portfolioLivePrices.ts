import { getLivePrices, getUsdCadRate, type HoldingData, type Prices } from "./api";
import type { MutationHost } from "./portfolioMutations";
import { formatPricesUpdatedTime, livePricesRespectingManual, normalizePriceSymbol } from "./priceRefresh";

export function applyPricesToInputs(host: MutationHost, prices: Prices, preserveManual = false): void {
	for (const input of host.el.pricesDiv.querySelectorAll("input[data-symbol]")) {
		const el = input as HTMLInputElement;
		const symbol = el.dataset.symbol;
		if (symbol === undefined) {
			continue;
		}
		if (preserveManual && host.isManualPrice(symbol)) {
			continue;
		}
		const price = prices[symbol.toUpperCase()] ?? prices[symbol];
		if (price !== undefined) {
			el.value = String(price);
		}
	}
	if (host.selectedSymbol !== null) {
		const detail = host.el.detailPricesSlot.querySelector("input[data-symbol]") as HTMLInputElement | null;
		const main = host.overviewPriceInput(host.selectedSymbol);
		if (detail !== null && main !== null) {
			detail.value = main.value;
		}
	}
}

export function livePricesNoteForPartial(errors: Record<string, string> | undefined): string | null {
	if (errors === undefined || Object.keys(errors).length === 0) {
		return null;
	}
	return "Live price unavailable for " + Object.keys(errors).join(", ") + "; enter manual prices for those symbols.";
}

function collectManualSymbols(host: MutationHost): Set<string> {
	const manual = new Set<string>();
	for (const holding of host.holdings) {
		if (host.isManualPrice(holding.symbol)) {
			manual.add(normalizePriceSymbol(holding.symbol));
		}
	}
	return manual;
}

async function applyLiveFxRate(host: MutationHost, respectManualFx: boolean): Promise<void> {
	if (respectManualFx && host.isManualFxRate()) {
		return;
	}
	const fx = await getUsdCadRate(host.fetchLike);
	if (fx.ok === true) {
		host.el.fxRateInput.value = String(fx.value);
	}
}

export async function fetchLivePricesOntoDashboard(
	host: MutationHost,
	options: { preserveManual: boolean; updateFx: boolean; respectManualFx: boolean },
): Promise<boolean> {
	if (host.holdings.length === 0) {
		host.setLivePricesNote(null);
		return false;
	}
	const quoted = await getLivePrices(
		host.fetchLike,
		host.holdings.map((holding: HoldingData) => holding.symbol),
	);
	if (quoted.ok === false) {
		host.setLivePricesNote("Live prices unavailable; showing manual prices.");
		return false;
	}
	if (Object.keys(quoted.value.prices).length === 0) {
		host.setLivePricesNote("Live prices unavailable; showing manual prices.");
		return false;
	}
	const toApply = options.preserveManual
		? livePricesRespectingManual(quoted.value.prices, collectManualSymbols(host))
		: quoted.value.prices;
	if (Object.keys(toApply).length > 0) {
		applyPricesToInputs(host, toApply, options.preserveManual);
		host.setLastPriceFetchAt(Date.now());
		host.setPricesUpdatedLabel("Prices updated " + formatPricesUpdatedTime(new Date()));
	}
	const partialNote = livePricesNoteForPartial(quoted.value.errors);
	host.setLivePricesNote(partialNote ?? null);
	if (options.updateFx) {
		await applyLiveFxRate(host, options.respectManualFx);
	}
	return partialNote === null;
}

export function tryAutoFetchLivePrices(host: MutationHost): Promise<boolean> {
	return fetchLivePricesOntoDashboard(host, {
		preserveManual: false,
		updateFx: true,
		respectManualFx: false,
	});
}
