import type { HoldingData, HoldingReturn, TransactionData } from "./api";

// View functions takes HoldingData and formats them into HTML to be displayed on the webpage

/** Escapes text for safe use inside HTML. */
function escapeHtml(text: string): string {
	return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function money(amount: number): string {
	return "$" + amount.toFixed(2);
}

export function holdingsHtml(holdings: HoldingData[]): string {
	if (holdings.length === 0) {
		return "";
	}
	return holdings
		.map((h) => `<li>${escapeHtml(h.symbol)}: ${h.shares} shares @ ${money(h.avgCostPerShare)}</li>`)
		.join("");
}

export function holdingHtml(holding: HoldingData): string {
	return `${escapeHtml(holding.symbol)}: ${holding.shares} shares @ ${money(holding.avgCostPerShare)}`;
}

export function transactionsHtml(transactions: TransactionData[]): string {
	if (transactions.length === 0) {
		return "";
	}
	return transactions
		.map((t) => {
			const price = t.price === undefined ? "" : " @ " + money(t.price);
			return `<li>${t.type} ${t.shares} ${escapeHtml(t.symbol)}${price}</li>`;
		})
		.join("");
}

export function valueHtml(totalValue: number): string {
	return "Total value: " + money(totalValue);
}

export function weightsHtml(weights: Record<string, number>): string {
	const entries = Object.entries(weights);
	if (entries.length === 0) {
		return "Weights: none yet.";
	}
	return "Weights: " + entries.map(([symbol, w]) => `${escapeHtml(symbol)} ${w.toFixed(2)}`).join(", ");
}

export function returnsHtml(returns: HoldingReturn): string {
	return `Return: ${money(returns.dollarReturn)} (${(returns.percentReturn * 100).toFixed(1)}%)`;
}

export function perHoldingReturnsHtml(returns: Record<string, HoldingReturn>): string {
	const entries = Object.entries(returns);
	if (entries.length === 0) {
		return "";
	}
	return entries
		.map(([symbol, r]) => `<li>${escapeHtml(symbol)}: ${money(r.dollarReturn)} (${(r.percentReturn * 100).toFixed(1)}%)</li>`)
		.join("");
}

export function pricesHtml(holdings: HoldingData[]): string {
	return holdings
		.map((h) => `<label>${escapeHtml(h.symbol)} price: <input type="number" step="any" min="0" data-symbol="${escapeHtml(h.symbol)}"></label>`)
		.join("");
}