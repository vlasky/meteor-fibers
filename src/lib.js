// The platforms @vlasky/fibers supports (its README, "Requirements"): x64 Linux (glibc),
// arm64 macOS and x64 Windows. On any other the addon refuses to load.
const SUPPORTED = ["linux-x64", "darwin-arm64", "win32-x64"];

const isMusl = () => {
	if (process.platform !== "linux") return false;
	const report =
		/** @type {{ header?: { glibcVersionRuntime?: string } } | undefined} */ (
			process.report?.getReport?.()
		);
	return !report?.header?.glibcVersionRuntime;
};

/**
 * Whether the Babel plugin and Rspack loader compile async functions to run in a fiber. By
 * default, when the build machine is a supported platform. A build made on one platform and
 * run on another (for example built on a Mac, deployed to Linux arm64) can set
 * VLASKY_FIBERS_COMPILE=1 or 0 to decide for the server it will run on.
 */
export const shouldCompile = () => {
	const forced = process.env.VLASKY_FIBERS_COMPILE;
	if (forced === "1") return true;
	if (forced === "0") return false;
	return isSupportedPlatform();
};

export const isSupportedPlatform = () =>
	SUPPORTED.includes(`${process.platform}-${process.arch}`) && !isMusl();
