// The app check (test/app/check.mjs): a Meteor app with this package in packages/, checked
// from its own server at startup. Prints one APP-CHECK line and exits.
import { Meteor } from "meteor/meteor";
import { Mongo } from "meteor/mongo";
import { Fiber } from "meteor/vlasky:fibers";

const Items = new Mongo.Collection("appcheck");
const tick = () => new Promise((resolve) => setTimeout(resolve, 5));

// Compiled by the Babel plugin (.babelrc): the whole body runs in one fiber, so synchronous
// collection calls still work after an await.
async function compiled() {
	const before = Items.findOne({ _id: "a" }).n;
	await tick();
	const after = Items.findOne({ _id: "a" }).n;
	return [before, after, Fiber.inFiber()];
}

Meteor.methods({
	// Async code in a method: the *Async cursor methods still return promises.
	asyncCursor() {
		const cursor = () => Items.find({ _id: "a" });
		return Promise.all([
			cursor()
				.fetchAsync()
				.then((rows) => rows.length),
			cursor()
				.mapAsync((row) => row.n)
				.then((ns) => ns[0]),
			cursor()
				.forEachAsync(() => {})
				.then(() => "each"),
			cursor()
				.countAsync()
				.then((n) => n),
		]);
	},
	// Method handlers run in a fiber: synchronous calls as on Meteor 2.
	syncMethod() {
		Items.upsert({ _id: "m" }, { $set: { n: 2 } });
		return [
			Items.findOne({ _id: "m" }).n,
			Items.find({ _id: { $in: ["a", "m"] } }).count(),
		];
	},
});

Meteor.startup(async () => {
	const results = {};
	try {
		results.run = await Fiber.run(() => {
			Items.remove({});
			Items.insert({ _id: "a", n: 1 });
			// An async write callback: runs after the write, and logs nothing (check.mjs).
			Items.insert({ _id: "cb", n: 0 }, async () => {
				await tick();
				Items.remove({ _id: "cb" });
			});
			return Items.find({ _id: "a" })
				.fetch()
				.map((item) => item.n);
		});
		results.compiled = await compiled();
		results.method = await Meteor.callAsync("syncMethod");
		results.asyncCursor = await Meteor.callAsync("asyncCursor");
		results.outside = Array.isArray(await Items.find().fetch());
		const expected = {
			run: [1],
			compiled: [1, 1, true],
			method: [2, 2],
			asyncCursor: [1, 1, "each", 1],
			outside: true,
		};
		const ok = JSON.stringify(results) === JSON.stringify(expected);
		console.log(
			`APP-CHECK ${ok ? "PASS" : "FAIL"} ${JSON.stringify({ ...results, platform: process.platform, arch: process.arch, node: process.version, stats: Fiber.stats() })}`,
		);
		process.exit(ok ? 0 : 1);
	} catch (error) {
		console.log(
			`APP-CHECK FAIL ${JSON.stringify(results)} ${error?.stack ?? error}`,
		);
		process.exit(1);
	}
});
