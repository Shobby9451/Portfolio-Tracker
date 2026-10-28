import { Portfolio } from "../portfolio";

/**
 * The state your handlers work on. Every handler receives this state.
 *
 * Currently, just a name. In Phase 2, you can make it contain any model
 * elements you need to share across your system.
 * 
 * We want the appservice to contain the portfolios class and path 
 * handlers will be working on portofolios
 */
export type AppService = {
	portfolios: Portfolio[]
	path: string
};

/**
 * Builds the service the server runs with. `start.ts` calls it
 * when the server is started. In Phase 2, load saved state from
 * disk here. Tests build their own AppService to control their state.
 *
 * @returns the service handlers will be given
 */
export async function startService(path: string): Promise<AppService> {
	const service: AppService = { portfolios: [], path }
	return service
}
