import {
	buildMessageMatcher,
	createMessageFormatter,
	evaluateMessage,
	formatMessage,
	parseMessagePattern,
} from "../../src/messageformat";
import { defaultMessageArgConverter } from "../../src/messageformat/evaluation/converter";
import { getPluralRules } from "../../src/plurals";

// ICU's apostrophe mode (DOUBLE_OPTIONAL) by default: an apostrophe quotes only right before
// '{', '}' or (in a plural) '#'; '' is always one apostrophe.
test("apostrophes follow ICU by default", () => {
	const f = createMessageFormatter({ language: "en" });
	const fmt = (m: string, args: Record<string, unknown> = {}) =>
		formatMessage(f, m, [], args);
	expect(fmt("Here's {name}", { name: "Ann" })).toEqual("Here's Ann");
	expect(
		fmt("It's {n, plural, one {# item} other {# items}}", { n: 2 }),
	).toEqual("It's 2 items");
	expect(fmt("l'{item}", { item: "x" })).toEqual("l{item}");
	expect(fmt("l''{item}", { item: "x" })).toEqual("l'x");
	expect(fmt("'{'literal'}'")).toEqual("{literal}");
	expect(fmt("{n, plural, other {'#' is #}}", { n: 3 })).toEqual("# is 3");
	expect(fmt("don''t")).toEqual("don't");

	const code = parseMessagePattern("Here's {name}", buildMessageMatcher([]));
	expect(
		evaluateMessage(
			getPluralRules("en"),
			defaultMessageArgConverter,
			{},
			code,
			[],
			{ name: "A" },
		),
	).toEqual("Here's A");
});

test("cldr-engine 1.x's mode is still available", () => {
	const f = createMessageFormatter({
		language: "en",
		apostropheMode: "double-required",
	});
	expect(formatMessage(f, "Here's {name}", [], { name: "Ann" })).toEqual(
		"Heres {name}",
	);
	expect(formatMessage(f, "Here''s {name}", [], { name: "Ann" })).toEqual(
		"Here's Ann",
	);
});
