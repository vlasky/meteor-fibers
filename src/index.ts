import type { FiberApi } from "@vlasky/fibers";
import { createAsyncRuntime } from "./async-runtime";
import { isSupportedPlatform } from "./lib";
import { startMontiFiberMetrics } from "./monti";

/** The addon, or why it was not loaded. */
async function loadFibers(): Promise<
	| { Fiber: FiberApi; reason?: undefined }
	| { Fiber?: undefined; reason: string }
> {
	if (!isSupportedPlatform()) {
		return {
			reason: `@vlasky/fibers does not support this platform (${process.platform} ${process.arch}; it supports x64 Linux with glibc, arm64 macOS and x64 Windows)`,
		};
	}
	try {
		const { Fiber } = await import("@vlasky/fibers");
		return { Fiber };
	} catch (error) {
		// For example a Windows node.exe newer than the installed @vlasky/fibers
		// (ERR_FIBER_UNSUPPORTED_NODE), or a glibc older than its prebuilt binary needs.
		const { code, message } = error as { code?: string; message?: string };
		return {
			reason: `@vlasky/fibers could not be loaded (${code ?? "error"}: ${message ?? String(error)})`,
		};
	}
}

export const Fiber: FiberApi = await (async () => {
	const loaded = await loadFibers();

	if (loaded.Fiber) {
		await Promise.all([
			import("./collections"),
			import("./promise"),
			import("./ddp"),
			import("./collection-hooks"),
			import("./http"),
		]);

		startMontiFiberMetrics(loaded.Fiber);

		return loaded.Fiber;
	}

	const { Fiber } = await import("./fiber-stub");

	console.error(
		`Fibers not loaded: ${loaded.reason}. Server will likely still start, but running code with Fibers will throw.`,
	);

	return Fiber;
})();

/** For async functions compiled by babel-plugin.js; not meant to be called directly. */
export const _asyncRuntime = createAsyncRuntime(Fiber);
