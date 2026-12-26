Package.describe({
	name: "vlasky:fibers",
	version: "0.1.0-beta.1",
	summary:
		"Fibers for Meteor 3 servers: synchronous collection APIs inside a fiber",
	git: "https://github.com/vlasky/meteor-fibers",
	documentation: "README.md",
});

Package.onUse((api) => {
	api.versionsFrom("3.5.4");
	api.use("ecmascript");
	api.use("typescript");
	api.use("mongo");
	api.use("promise");
	// Weak: loads first where the app has it, so its hooks can be run in fibers (src/collection-hooks.ts).
	api.use("matb33:collection-hooks@0.0.0 || 1.0.0 || 2.0.0", "server", {
		weak: true,
	});
	// Weak: loads first where the app has it, so HTTP.call answers synchronously in a fiber (src/http.ts).
	api.use("http@0.0.0 || 1.0.0 || 2.0.0 || 3.0.0", "server", { weak: true });
	api.mainModule("src/index.ts", "server");
});

Package.onTest((api) => {
	api.use("ecmascript");
	api.use("typescript");
	api.use("random");
	api.use("mongo");
	api.use("ddp");
	// Meteor.users exists before collection-hooks and this package load, as in the apps.
	api.use("accounts-base");
	api.use("meteortesting:mocha");
	// The packages the backoffice runs this package with.
	api.use("matb33:collection-hooks@2.1.0");
	api.use("cultofcoders:redis-oplog@3.0.1");
	api.use("vlasky:fibers");
	api.mainModule("test/index.test.ts", "server");
});

Npm.depends({
	"@vlasky/fibers": "0.4.0",
});
