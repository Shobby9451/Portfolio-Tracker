import type { FetchLike } from "./apiTypes";
import { PortfolioPage } from "./portfolioPage";

export function wire(document: Document, fetchLike: FetchLike): PortfolioPage {
	const page = new PortfolioPage(document, fetchLike);
	void page.start();
	return page;
}
