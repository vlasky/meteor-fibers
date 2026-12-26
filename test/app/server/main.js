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
	// Method handlers run in a fiber: synchronous calls as on Meteor 2.
	syncMethod() {
		Items.upsert({ _id: "m" }, { $set: { n: 2 } });
		return [Items.findOne({ _id: "m" }).n, Items.find().count()];
	},
});

Meteor.startup(async () => {
	const results = {};
	try {
		results.run = await Fiber.run(() => {
			Items.remove({});
			Items.insert({ _id: "a", n: 1 });
			return Items.find()
				.fetch()
				.map((item) => item.n);
		});
		results.compiled = await compiled();
		results.method = await Meteor.callAsync("syncMethod");
		results.outside = (await Items.find().fetch()) instanceof Array;
		const expected = {
			run: [1],
			compiled: [1, 1, true],
			method: [2, 2],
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
