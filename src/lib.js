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

// Meteor's server architectures (`meteor build --architecture`) that @vlasky/fibers supports.
const SUPPORTED_ARCHS = [
	"os.linux.x86_64",
	"os.osx.arm64",
	"os.windows.x86_64",
];

/**
 * Whether the Babel plugin and Rspack loader compile async functions to run in a fiber.
 * VLASKY_FIBERS_COMPILE=1 or 0 decides. Otherwise a build for a named server architecture
 * (`arch` from Meteor, e.g. "os.linux.aarch64" with `meteor build --architecture`) is
 * compiled when that architecture is supported, and any other build when the build machine
 * is a supported platform.
 * @param {unknown} [arch]
 */
export const shouldCompile = (arch) => {
	const forced = process.env.VLASKY_FIBERS_COMPILE;
	if (forced === "1") return true;
	if (forced === "0") return false;
	// Meteor names the build machine's own architecture for an ordinary build; that, and an
	// unnamed one, is decided by the machine itself (which also tells glibc from musl,
	// both "os.linux.x86_64" to Meteor).
	if (
		typeof arch === "string" &&
		/^os\.[^.]+\.[^.]+$/.test(arch) &&
		arch !== hostArch()
	) {
		return SUPPORTED_ARCHS.includes(arch);
	}
	return isSupportedPlatform();
};

/** This machine as Meteor names server architectures. */
const hostArch = () => {
	/** @type {Record<string, string>} */
	const oses = { linux: "linux", darwin: "osx", win32: "windows" };
	/** @type {Record<string, string>} */
	const cpus = {
		x64: "x86_64",
		arm64: process.platform === "darwin" ? "arm64" : "aarch64",
	};
	const os = oses[process.platform];
	const cpu = cpus[process.arch];
	return os && cpu ? `os.${os}.${cpu}` : undefined;
};

export const isSupportedPlatform = () =>
	SUPPORTED.includes(`${process.platform}-${process.arch}`) && !isMusl();
