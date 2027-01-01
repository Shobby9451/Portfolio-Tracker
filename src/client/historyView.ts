import type { PortfolioHistoryStats } from "../portfolioHistory";
import type { HoldingContributionRow } from "./historyApiParse";
import { escapeHtml } from "./view";

export const HYPOTHETICAL_HEADING = "Hypothetical: today's holdings at past prices";

export const HISTORY_EXPLANATION =
	"These curves value your current share counts at each past trading day's adjusted close (CAD), not how the portfolio actually evolved. " +
	"They show how today's allocation would have moved if prices had followed history.";

const CHART_WIDTH = 640;
const CHART_HEIGHT = 220;
const PAD_LEFT = 52;
const PAD_RIGHT = 16;
const PAD_TOP = 12;
const PAD_BOTTOM = 28;

function yCoord(value: number, min: number, span: number): number {
	return PAD_TOP + (1 - (value - min) / span) * (CHART_HEIGHT - PAD_TOP - PAD_BOTTOM);
}

function xCoord(index: number, count: number): number {
	if (count <= 1) {
		return PAD_LEFT;
	}
	return PAD_LEFT + (index / (count - 1)) * (CHART_WIDTH - PAD_LEFT - PAD_RIGHT);
}

function linePath(values: number[], min: number, span: number): string {
	const parts: string[] = [];
	for (let i = 0; i < values.length; i = i + 1) {
		const cmd = i === 0 ? "M" : "L";
		parts.push(`${cmd}${xCoord(i, values.length).toFixed(2)},${yCoord(values[i], min, span).toFixed(2)}`);
	}
	return parts.join(" ");
}

function formatAxisDate(iso: string): string {
	const parts = iso.split("-");
	if (parts.length !== 3) {
		return iso;
	}
	return `${parts[1]}/${parts[2]}/${parts[0].slice(2)}`;
}

export function historyChartSvg(
	dates: string[],
	portfolioValues: number[],
	benchmarkValues: number[],
	benchmarkSymbol: string,
): string {
	const all = portfolioValues.concat(benchmarkValues);
	let min = all[0];
	let max = all[0];
	for (const value of all) {
		if (value < min) {
			min = value;
		}
		if (value > max) {
			max = value;
		}
	}
	const span = max - min || 1;
	const portfolioPath = linePath(portfolioValues, min, span);
	const benchmarkPath = linePath(benchmarkValues, min, span);
	const startDate = dates.length > 0 ? dates[0] : "";
	const endDate = dates.length > 0 ? dates[dates.length - 1] : "";
	const plotBottom = CHART_HEIGHT - PAD_BOTTOM;
	return (
		`<svg class="history-chart" viewBox="0 0 ${CHART_WIDTH} ${CHART_HEIGHT}" role="img" aria-label="Hypothetical portfolio value versus benchmark">` +
		`<line x1="${PAD_LEFT}" y1="${plotBottom}" x2="${CHART_WIDTH - PAD_RIGHT}" y2="${plotBottom}" class="history-axis"/>` +
		`<text x="${PAD_LEFT}" y="${PAD_TOP + 10}" class="history-axis-label">${escapeHtml(formatCad(max))}</text>` +
		`<text x="${PAD_LEFT}" y="${plotBottom - 4}" class="history-axis-label">${escapeHtml(formatCad(min))}</text>` +
		`<text x="${PAD_LEFT}" y="${CHART_HEIGHT - 4}" class="history-axis-label">${escapeHtml(formatAxisDate(startDate))}</text>` +
		`<text x="${CHART_WIDTH - PAD_RIGHT}" y="${CHART_HEIGHT - 4}" text-anchor="end" class="history-axis-label">${escapeHtml(formatAxisDate(endDate))}</text>` +
		`<path d="${portfolioPath}" class="history-line-portfolio" fill="none" stroke-width="2"/>` +
		`<path d="${benchmarkPath}" class="history-line-benchmark" fill="none" stroke-width="2" stroke-dasharray="6 4"/>` +
		`<text x="${CHART_WIDTH - PAD_RIGHT}" y="${PAD_TOP + 12}" text-anchor="end" class="history-legend">` +
		`<tspan class="history-swatch-portfolio">●</tspan> Portfolio` +
		`<tspan dx="12" class="history-swatch-benchmark">●</tspan> ${escapeHtml(benchmarkSymbol)}` +
		`</text></svg>`
	);
}

function formatCad(amount: number): string {
	return new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 }).format(
		amount,
	);
}

function pct(value: number): string {
	const sign = value > 0 ? "+" : "";
	return sign + value.toFixed(2) + "%";
}

export function historyStatsHtml(stats: PortfolioHistoryStats): string {
	const rows: [string, string][] = [
		["Total return", pct(stats.totalReturnPct)],
		["Benchmark return", pct(stats.benchmarkReturnPct)],
		["Excess return", pct(stats.excessReturnPct)],
		["Annualized volatility", pct(stats.annualizedVolatilityPct)],
		["Max drawdown", pct(-stats.maxDrawdownPct)],
		["Best day", pct(stats.bestDayPct)],
		["Worst day", pct(stats.worstDayPct)],
	];
	return rows
		.map(
			([label, value]) =>
				`<div class="history-stat"><span class="history-stat-label">${escapeHtml(label)}</span>` +
				`<span class="history-stat-value">${escapeHtml(value)}</span></div>`,
		)
		.join("");
}

export function historyContributionsTableHtml(rows: HoldingContributionRow[]): string {
	if (rows.length === 0) {
		return '<p class="muted empty-inline">No holdings in scope.</p>';
	}
	const body = rows
		.map(
			(row) =>
				`<tr><td>${escapeHtml(row.symbol)}</td><td class="history-contrib-pct">${escapeHtml(pct(row.contributionPct))}</td></tr>`,
		)
		.join("");
	return (
		'<table class="history-table"><thead><tr><th scope="col">Symbol</th><th scope="col">Contribution to return</th></tr></thead>' +
		`<tbody>${body}</tbody></table>`
	);
}
