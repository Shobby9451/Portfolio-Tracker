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
	return holdings
		.map(
			(holding) =>
				`<li><span class="holding-symbol">${escapeHtml(holding.symbol)}</span><span>${holding.shares} shares @ ${money(holding.avgCostPerShare)}</span></li>`,
		)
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
	return Object.entries(returns)
		.map(([symbol, ret]) => {
			const cls = ret.dollarReturn >= 0 ? "gain" : "loss";
			return `<li class="${cls}">${escapeHtml(symbol)}: ${money(ret.dollarReturn)} (${(ret.percentReturn * 100).toFixed(1)}%)</li>`;
		})
		.join("");
}

export function pricesHtml(holdings: HoldingData[]): string {
	return holdings
		.map(
			(h) =>
				`<label>${escapeHtml(h.symbol)} price: <input type="number" step="any" min="0" data-symbol="${escapeHtml(h.symbol)}"></label>`,
		)
		.join("");
}
