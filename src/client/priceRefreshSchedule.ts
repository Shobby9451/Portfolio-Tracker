import {
	AUTO_PRICE_REFRESH_INTERVAL_MS,
	isPriceFetchStale,
} from "./priceRefresh";
import { autoRefreshLivePrices, type MutationHost } from "./portfolioMutations";

export type PriceRefreshController = {
	stop: () => void;
};

export function startAutoPriceRefresh(
	host: MutationHost,
	document: Document,
	now: () => number = Date.now,
): PriceRefreshController {
	let intervalId: ReturnType<typeof setInterval> | null = null;

	const tick = (): void => {
		if (document.visibilityState !== "visible") {
			return;
		}
		void autoRefreshLivePrices(host);
	};

	const startInterval = (): void => {
		if (intervalId !== null) {
			return;
		}
		intervalId = setInterval(tick, AUTO_PRICE_REFRESH_INTERVAL_MS);
	};

	const stopInterval = (): void => {
		if (intervalId === null) {
			return;
		}
		clearInterval(intervalId);
		intervalId = null;
	};

	const onVisibility = (): void => {
		if (document.visibilityState === "hidden") {
			stopInterval();
			return;
		}
		startInterval();
		if (isPriceFetchStale(host.getLastPriceFetchAt(), now())) {
			void autoRefreshLivePrices(host);
		}
	};

	startInterval();
	document.addEventListener("visibilitychange", onVisibility);

	return {
		stop: (): void => {
			stopInterval();
			document.removeEventListener("visibilitychange", onVisibility);
		},
	};
}