import { access } from "node:fs/promises";
import { type BuildOptions, build, context } from "esbuild";
import { startServer } from "./server/framework/server";
import { routes } from "./server/routes";
import { startService } from "./server/service";

/**
 * Starts the portfolio tracker: `pnpm start`.
 *
 * Builds the service (src/server/service.ts) and starts the REST server on
 * port 3000 (or the PORT environment variable). Uses the routes in
 * src/server/routes.ts, serving any static files in public/. If src/browser.ts exists, it is
 * bundled into public/app.js and rebuilt whenever a source file changes.
 *
 * Open http://localhost:3000/ in a browser once the server is running.
 */

/** The frontend's entry point. Bundled into public/app.js when it exists. */
const BROWSER_ENTRY = "src/browser.ts";

/**
 * Whether a file exists at `path`.
 *
 * @param path the file to look for
 * @returns true when it can be accessed, false otherwise
 */
async function fileExists(path: string): Promise<boolean> {
	try {
		await access(path);
		return true;
	} catch {
		return false;
	}
}

const BROWSER_BUNDLE: BuildOptions = {
	entryPoints: [BROWSER_ENTRY],
	bundle: true,
	outfile: "public/app.js",
	format: "iife",
	target: "es2022",
	logLevel: "warning",
};

/**
 * Bundles the frontend into public/app.js. In development, rebuilds on change.
 * In production, expects `pnpm run build:client` during deploy (builds once if missing).
 *
 * @returns true when the bundle exists or a dev watcher was started
 */
async function bundleFrontend(): Promise<boolean> {
	if (!(await fileExists(BROWSER_ENTRY))) {
		return false;
	}
	if (process.env.NODE_ENV === "production") {
		if (!(await fileExists("public/app.js"))) {
			await build({ ...BROWSER_BUNDLE, sourcemap: false });
		}
		return true;
	}
	const bundler = await context({ ...BROWSER_BUNDLE, sourcemap: true });
	await bundler.watch();
	return true;
}

/**
 * Starts the bundler (if there is a frontend) and the server,
 * and prints where to find them.
 */
async function main(): Promise<void> {
	try {
		const port = Number(process.env.PORT ?? 3000);
		const service = await startService("data/portfolios.json");
		const bundling = await bundleFrontend();
		startServer(routes, service, port, { staticDir: "public" });
		process.stdout.write("Server: http://localhost:" + port + "/\n");
		if (bundling) {
			process.stdout.write(
				"Bundling " + BROWSER_ENTRY + " into public/app.js on every change; reload the page after editing\n",
			);
		}
	} catch (error) {
		process.stderr.write("Could not start: " + String(error) + "\n");
		process.exitCode = 1;
	}
}

// Start the server when this file is executed directly.
main();
