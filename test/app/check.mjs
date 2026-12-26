#!/usr/bin/env node
// Creates a Meteor app (release from argv[2], default 3.5.4) in a temporary directory, copies
// this package into its packages/ folder, adds test/app/server/main.js with the Babel plugin
// set up as the README describes, and runs it once with `meteor run --once`. The server checks
// itself and prints APP-CHECK PASS or FAIL. Exits non-zero unless it passed.
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const release = process.argv[2] ?? "3.5.4";
const port = process.argv[3] ?? "4610";
const pkg = resolve(import.meta.dirname, "../..");
const base = mkdtempSync(
	join(process.env.RUNNER_TEMP ?? tmpdir(), "vlasky-fibers-app-"),
);
const app = join(base, "app");

function meteor(args, cwd, capture = false) {
	console.log(`$ meteor ${args.join(" ")}`);
	const result = spawnSync("meteor", args, {
		cwd,
		shell: process.platform === "win32",
		stdio: capture ? ["ignore", "pipe", "pipe"] : "inherit",
		encoding: "utf8",
		env: { ...process.env, METEOR_DISABLE_OPTIMISTIC_CACHING: "1" },
	});
	if (capture) process.stdout.write(`${result.stdout}${result.stderr}`);
	return result;
}

if (
	meteor(["create", "--release", release, "--bare", "app"], base).status !== 0
)
	process.exit(1);
cpSync(pkg, join(app, "packages", "meteor-fibers"), {
	recursive: true,
	filter: (src) => !/[\\/](\.git|\.npm|node_modules|test)$/.test(src),
});
cpSync(join(import.meta.dirname, "server"), join(app, "server"), {
	recursive: true,
});
writeFileSync(
	join(app, ".babelrc"),
	JSON.stringify({ plugins: ["./packages/meteor-fibers/babel-plugin.js"] }),
);
const packageJson = JSON.parse(readFileSync(join(app, "package.json"), "utf8"));
packageJson.meteor = {
	...packageJson.meteor,
	mainModule: { server: "server/main.js" },
	modern: { transpiler: { excludeApp: ["^server/"] } },
};
writeFileSync(join(app, "package.json"), JSON.stringify(packageJson, null, 2));
if (meteor(["add", "vlasky:fibers"], app).status !== 0) process.exit(1);

const run = meteor(["run", "--once", "--port", port], app, true);
const output = `${run.stdout}${run.stderr}`;
const line = output.split(/\r?\n/).find((l) => l.includes("APP-CHECK"));
console.log(line ?? "APP-CHECK line not found");
// Nothing the package should not log (an async write callback's promise refused by Fiber.run).
const unexpected = output.match(
	/.*(ERR_FIBER_RUN_RETURNED_PROMISE|Exception in callback).*/,
)?.[0];
if (unexpected) console.log(`unexpected output: ${unexpected}`);
process.exit(line?.includes("APP-CHECK PASS") && !unexpected ? 0 : 1);
