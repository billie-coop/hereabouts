import { expect, test } from "vite-plus/test";
import { outputsOf } from "./run-example";

const examples = import.meta.glob<string>("./examples/*.ts", {
	query: "?raw",
	import: "default",
	eager: true,
});

test.each(Object.entries(examples))("%s gives what it says", (_, source) => {
	const outputs = outputsOf(source);
	expect(outputs.length).toBeGreaterThan(0);
	for (const { line, says, gives } of outputs) {
		expect(gives, `line ${line}`).toStrictEqual(says);
	}
});
