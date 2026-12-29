import type { Account, Currency, HoldingData, HoldingReturn, PerHoldingReturnData, TransactionData } from "./api";
import { holdingPositionKey } from "./api";

/** Escapes text for safe use inside HTML and double-quoted attributes. */
export function escapeHtml(text: string): string {
	return text
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;")
		.replaceAll("'", "&#39;");
}

export function money(amount: number): string {
	return "$" + amount.toLocaleString("en-CA", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function moneyCad(amount: number): string {
	return `${money(amount)} CAD`;
}

function moneyWithCurrency(amount: number, currency: Currency): string {
	return `${money(amount)} ${currency}`;
}

function percent(fraction: number): string {
	const sign = fraction > 0 ? "+" : "";
	return sign + (fraction * 100).toFixed(1) + "%";
}

function returnClass(dollarReturn: number): string {
	if (dollarReturn > 0) {
		return "positive";
	}
	if (dollarReturn < 0) {
		return "negative";
	}
	return "neutral";
}

const ALLOCATION_COLORS = ["#1f6f5c", "#2a9d8f", "#52b788", "#7bc6a4", "#95d5b2", "#40916c", "#081c15"];

const ACCOUNT_ORDER: Account[] = ["TFSA", "FHSA", "NON_REGISTERED"];

export function accountLabel(account: Account): string {
	if (account === "NON_REGISTERED") {
		return "Non-registered";
	}
	return account;
}

function valueInCad(shares: number, price: number, currency: Currency, fxRate: number | undefined): number | undefined {
	if (currency === "USD" && fxRate === undefined) {
		return undefined;
	}
	const fx = fxRate ?? 1;
	const amount = currency === "USD" ? shares * price * fx : shares * price;
	return Math.round(amount * 100) / 100;
}

export type HoldingMetrics = {
	price?: number;
	marketValue?: number;
	weight?: number;
	returnData?: HoldingReturn;
};

export function buildHoldingMetricsMap(
	holdings: HoldingData[],
	metrics: {
		prices?: Record<string, number>;
		weights?: Record<string, number>;
		perHolding?: PerHoldingReturnData[];
	},
): Record<string, HoldingMetrics> {
	const map: Record<string, HoldingMetrics> = {};
	for (const holding of holdings) {
		const key = holdingPositionKey(holding.symbol, holding.account);
		const price = metrics.prices?.[holding.symbol];
		const weight = metrics.weights?.[key];
		const returnData = metrics.perHolding?.find(
			(row) => row.symbol === holding.symbol && row.account === holding.account,
		);
		const entry: HoldingMetrics = {};
		if (price !== undefined) {
			entry.price = price;
			entry.marketValue = holding.shares * price;
		}
		if (weight !== undefined) {
			entry.weight = weight;
		}
		if (returnData !== undefined) {
			entry.returnData = returnData;
		}
		map[key] = entry;
	}
	return map;
}

export function returnTone(dollarReturn: number): string {
	if (dollarReturn > 0) {
		return "positive";
	}
	if (dollarReturn < 0) {
		return "negative";
	}
	return "neutral";
}

export function holdingHtml(holding: HoldingData): string {
	return `${escapeHtml(holding.symbol)} (${accountLabel(holding.account)}, ${holding.currency}): ${holding.shares} shares @ ${moneyWithCurrency(holding.avgCostPerShare, holding.currency)} avg cost`;
}

export function holdingsHtml(holdings: HoldingData[]): string {
	return holdingsListHtml(holdings);
}

function holdingRowHtml(holding: HoldingData, data: HoldingMetrics | undefined): string {
	const symbol = holding.symbol;
	const priceText = data?.price === undefined ? "—" : money(data.price);
	const valueText = data?.marketValue === undefined ? "—" : money(data.marketValue);
	const weightText = data?.weight === undefined ? "—" : (data.weight * 100).toFixed(1) + "%";
	let returnText = "—";
	let rowClass = "holding-row";
	if (data?.returnData !== undefined) {
		const ret = data.returnData as PerHoldingReturnData;
		rowClass += " " + returnClass(ret.dollarReturn);
		returnText = `${moneyWithCurrency(ret.dollarReturn, ret.currency)} (${percent(ret.percentReturn)})`;
	}
	return `<li>
		<button type="button" class="${rowClass}" data-symbol="${escapeHtml(symbol)}" data-account="${escapeHtml(holding.account)}">
			<span class="holding-main">
				<span class="holding-symbol">${escapeHtml(symbol)} <span class="holding-currency muted">${escapeHtml(holding.currency)}</span></span>
				<span class="holding-shares muted">${holding.shares} shares · avg ${moneyWithCurrency(holding.avgCostPerShare, holding.currency)}</span>
			</span>
			<span class="holding-metrics">
				<span><span class="metric-label">Price</span>${priceText}</span>
				<span><span class="metric-label">Value</span>${valueText}</span>
				<span><span class="metric-label">Weight</span>${weightText}</span>
				<span><span class="metric-label">Return</span>${returnText}</span>
			</span>
		</button>
	</li>`;
}

export function holdingsListHtml(
	holdings: HoldingData[],
	metrics: Record<string, HoldingMetrics> = {},
	fxRate?: number,
	groupByAccount = true,
): string {
	if (holdings.length === 0) {
		return "";
	}
	if (groupByAccount === false) {
		return holdings
			.map((holding) => {
				const key = holdingPositionKey(holding.symbol, holding.account);
				return holdingRowHtml(holding, metrics[key]);
			})
			.join("");
	}
	const sections: string[] = [];
	for (const account of ACCOUNT_ORDER) {
		const inAccount = holdings.filter((h) => h.account === account);
		if (inAccount.length === 0) {
			continue;
		}
		let subtotalCad: number | undefined = 0;
		let subtotalKnown = true;
		const rows = inAccount
			.map((holding) => {
				const key = holdingPositionKey(holding.symbol, holding.account);
				const data = metrics[key];
				if (data?.price !== undefined) {
					const cad = valueInCad(holding.shares, data.price, holding.currency, fxRate);
					if (cad === undefined) {
						subtotalKnown = false;
					} else if (subtotalKnown && subtotalCad !== undefined) {
						subtotalCad = subtotalCad + cad;
					}
				} else {
					subtotalKnown = false;
				}
				return holdingRowHtml(holding, data);
			})
			.join("");
		const subtotalText = subtotalKnown && subtotalCad !== undefined ? moneyCad(subtotalCad) : "—";
		sections.push(
			`<li class="holdings-account-group">
				<h3 class="holdings-account-title">${escapeHtml(accountLabel(account))}</h3>
				<ul class="holdings-account-list">${rows}</ul>
				<p class="holdings-account-subtotal muted">Account subtotal: <strong>${subtotalText}</strong></p>
			</li>`,
		);
	}
	return sections.join("");
}

export function transactionsHtml(transactions: TransactionData[]): string {
	return transactionsCardsHtml(transactions);
}

export function transactionsCardsHtml(transactions: TransactionData[]): string {
	if (transactions.length === 0) {
		return "";
	}
	return transactions
		.map((t) => {
			const typeClass = t.type === "buy" ? "tx-buy" : "tx-sell";
			const price =
				t.price === undefined
					? ""
					: `<span class="tx-price">@ ${moneyWithCurrency(t.price, t.type === "buy" && t.currency !== undefined ? t.currency : "CAD")}</span>`;
			return `<li class="transaction-item ${typeClass}">
				<span class="tx-type">${t.type === "buy" ? "Buy" : "Sell"}</span>
				<span class="tx-body">${t.shares} shares · <strong>${escapeHtml(t.symbol)}</strong> · ${escapeHtml(accountLabel(t.account))} ${price}</span>
			</li>`;
		})
		.join("");
}

export function transactionsForSymbolHtml(transactions: TransactionData[], symbol: string, account: Account): string {
	const filtered = transactions.filter((t) => t.symbol.toLowerCase() === symbol.toLowerCase() && t.account === account);
	return transactionsCardsHtml(filtered);
}

export function valueHtml(totalValue: number): string {
	return "Total value: " + moneyCad(totalValue);
}

export function weightsHtml(weights: Record<string, number>): string {
	const entries = Object.entries(weights);
	if (entries.length === 0) {
		return "Weights: none yet.";
	}
	return "Weights: " + entries.map(([sym, w]) => `${escapeHtml(sym)} ${(w * 100).toFixed(1)}%`).join(", ");
}

export function returnsHtml(returns: HoldingReturn): string {
	return `Return: ${moneyCad(returns.dollarReturn)} (${percent(returns.percentReturn)})`;
}

export function formatReturnLine(returns: HoldingReturn): string {
	return `${moneyCad(returns.dollarReturn)} (${percent(returns.percentReturn)})`;
}

export function perHoldingReturnsHtml(returns: PerHoldingReturnData[]): string {
	return returns
		.map((ret) => {
			const cls = returnClass(ret.dollarReturn);
			return `<li class="performance-item ${cls}">
				<span class="perf-symbol">${escapeHtml(ret.symbol)} · ${escapeHtml(accountLabel(ret.account))} <span class="muted">${escapeHtml(ret.currency)}</span></span>
				<span class="perf-values">${moneyWithCurrency(ret.dollarReturn, ret.currency)} <span class="muted">(${percent(ret.percentReturn)})</span></span>
			</li>`;
		})
		.join("");
}

export function priceFieldHtml(holding: HoldingData): string {
	return `<label class="field price-field">
		<span class="field-label">${escapeHtml(holding.symbol)}</span>
		<input type="number" step="any" min="0" data-symbol="${escapeHtml(holding.symbol)}" inputmode="decimal" aria-label="Current price for ${escapeHtml(holding.symbol)}">
	</label>`;
}

export function pricesHtml(holdings: HoldingData[]): string {
	const seen = new Set<string>();
	const unique: HoldingData[] = [];
	for (const holding of holdings) {
		const key = holding.symbol.toUpperCase();
		if (seen.has(key)) {
			continue;
		}
		seen.add(key);
		unique.push(holding);
	}
	return unique.map((h) => priceFieldHtml(h)).join("");
}

export function largestHolding(weights: Record<string, number>): { symbol: string; weight: number } | undefined {
	let best: { symbol: string; weight: number } | undefined;
	for (const [symbol, weight] of Object.entries(weights)) {
		if (best === undefined || weight > best.weight) {
			best = { symbol, weight };
		}
	}
	return best;
}

export function allocationParts(weights: Record<string, number>): {
	style: string;
	legendHtml: string;
} {
	const entries = Object.entries(weights).sort((a, b) => b[1] - a[1]);
	if (entries.length === 0) {
		return { style: "", legendHtml: "" };
	}
	let start = 0;
	const stops: string[] = [];
	const legend: string[] = [];
	for (let i = 0; i < entries.length; i++) {
		const [symbol, weight] = entries[i];
		const pct = weight * 100;
		const end = start + pct;
		const color = ALLOCATION_COLORS[i % ALLOCATION_COLORS.length];
		stops.push(`${color} ${start.toFixed(2)}% ${end.toFixed(2)}%`);
		start = end;
		legend.push(
			`<div class="legend-row">
				<span class="legend-swatch" style="background:${color}"></span>
				<span class="legend-symbol">${escapeHtml(symbol)}</span>
				<span class="legend-pct">${pct.toFixed(1)}%</span>
			</div>`,
		);
	}
	return {
		style: `background: conic-gradient(${stops.join(", ")});`,
		legendHtml: legend.join(""),
	};
}

export function holdingDetailStatsHtml(holding: HoldingData, metrics: HoldingMetrics | undefined): string {
	const priceText = metrics?.price === undefined ? "Not set — fetch live or enter a price" : money(metrics.price);
	const valueText = metrics?.marketValue === undefined ? "—" : money(metrics.marketValue);
	const weightText = metrics?.weight === undefined ? "—" : (metrics.weight * 100).toFixed(1) + "% of portfolio";
	let returnBlock = '<p class="muted">Add a current price to see unrealized return.</p>';
	if (metrics?.returnData !== undefined) {
		const ret = metrics.returnData;
		const cls = returnClass(ret.dollarReturn);
		const cur = (ret as PerHoldingReturnData).currency ?? holding.currency;
		returnBlock = `<p class="detail-return ${cls}">${moneyWithCurrency(ret.dollarReturn, cur)} <span class="muted">(${percent(ret.percentReturn)})</span></p>`;
	}
	return `<dl class="detail-grid">
		<div><dt>Shares</dt><dd>${holding.shares}</dd></div>
		<div><dt>Account</dt><dd>${escapeHtml(accountLabel(holding.account))}</dd></div>
		<div><dt>Currency</dt><dd>${escapeHtml(holding.currency)}</dd></div>
		<div><dt>Average cost</dt><dd>${moneyWithCurrency(holding.avgCostPerShare, holding.currency)}</dd></div>
		<div><dt>Current price</dt><dd>${priceText}</dd></div>
		<div><dt>Market value</dt><dd>${valueText}</dd></div>
		<div><dt>Weight</dt><dd>${weightText}</dd></div>
		<div><dt>Unrealized return</dt><dd>${returnBlock}</dd></div>
	</dl>`;
}
