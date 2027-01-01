import type { HistoryRange } from "../historyRange";
import type { PortfolioHistoryData } from "./historyApi";
import { HISTORY_EXPLANATION, historyChartSvg, historyContributionsTableHtml, historyStatsHtml } from "./historyView";

export type HistoryElements = {
	section: HTMLElement;
	rangeGroup: HTMLElement;
	status: HTMLElement;
	chartWrap: HTMLElement;
	explanation: HTMLElement;
	chartNote: HTMLElement;
	dividendsNote: HTMLElement;
	statsGrid: HTMLElement;
	contributions: HTMLElement;
};

export function queryHistoryElements(document: Document): HistoryElements {
	return {
		section: document.querySelector("#history-section") as HTMLElement,
		rangeGroup: document.querySelector("#history-range") as HTMLElement,
		status: document.querySelector("#history-status") as HTMLElement,
		chartWrap: document.querySelector("#history-chart-wrap") as HTMLElement,
		explanation: document.querySelector("#history-explanation") as HTMLElement,
		chartNote: document.querySelector("#history-chart-note") as HTMLElement,
		dividendsNote: document.querySelector("#history-dividends") as HTMLElement,
		statsGrid: document.querySelector("#history-stats") as HTMLElement,
		contributions: document.querySelector("#history-contributions") as HTMLElement,
	};
}

function clearHistoryNotes(elements: HistoryElements): void {
	elements.explanation.textContent = "";
	elements.dividendsNote.textContent = "";
	elements.chartNote.hidden = true;
	elements.chartNote.textContent = "";
}

export function setHistoryRangeActive(elements: HistoryElements, range: HistoryRange): void {
	for (const button of elements.rangeGroup.querySelectorAll("[data-range]")) {
		const el = button as HTMLButtonElement;
		const active = el.dataset.range === range;
		el.classList.toggle("is-active", active);
		el.setAttribute("aria-pressed", String(active));
	}
}

export function renderHistoryLoading(elements: HistoryElements): void {
	clearHistoryNotes(elements);
	elements.status.textContent = "Loading history…";
	elements.chartWrap.innerHTML = "";
	elements.statsGrid.innerHTML = "";
	elements.contributions.innerHTML = "";
}

export function renderHistoryError(elements: HistoryElements, message: string): void {
	clearHistoryNotes(elements);
	elements.status.textContent = message;
	elements.chartWrap.innerHTML = "";
	elements.statsGrid.innerHTML = "";
	elements.contributions.innerHTML = "";
}

export function renderHistoryData(elements: HistoryElements, data: PortfolioHistoryData): void {
	elements.status.textContent = "";
	elements.explanation.textContent = HISTORY_EXPLANATION;
	elements.dividendsNote.textContent = data.dividendsNote;
	if (data.chartStartNote === "") {
		elements.chartNote.hidden = true;
		elements.chartNote.textContent = "";
	} else {
		elements.chartNote.hidden = false;
		elements.chartNote.textContent = data.chartStartNote;
	}
	elements.chartWrap.innerHTML = historyChartSvg(
		data.dates,
		data.portfolioValues,
		data.benchmarkValues,
		data.benchmark,
	);
	elements.statsGrid.innerHTML = historyStatsHtml(data.stats);
	elements.contributions.innerHTML = historyContributionsTableHtml(data.holdings);
	setHistoryRangeActive(elements, data.range);
}

export function renderHistoryEmpty(elements: HistoryElements, message?: string): void {
	clearHistoryNotes(elements);
	elements.status.textContent = message ?? "Add holdings to see hypothetical history.";
	elements.chartWrap.innerHTML = "";
	elements.statsGrid.innerHTML = "";
	elements.contributions.innerHTML = "";
}
