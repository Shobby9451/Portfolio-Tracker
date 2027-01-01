import type { PortfolioElements } from "./portfolioDom";

const PORTFOLIO_SECTION_IDS = [
	"hero-summary",
	"summary-cards",
	"holdings-section",
	"history-section",
	"allocation-section",
	"prices-section",
	"trade-section",
	"performance-section",
	"contribution-room-section",
] as const;

export function setPortfolioSectionsVisible(el: PortfolioElements, visible: boolean): void {
	el.onboarding.hidden = visible;
	el.accountTabs.hidden = !visible;
	for (const id of PORTFOLIO_SECTION_IDS) {
		const section = el.overview.querySelector("#" + id) as HTMLElement | null;
		if (section !== null) {
			section.hidden = !visible;
		}
	}
}
