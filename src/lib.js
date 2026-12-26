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

export const isSupportedPlatform = () =>
	SUPPORTED.includes(`${process.platform}-${process.arch}`) && !isMusl();
