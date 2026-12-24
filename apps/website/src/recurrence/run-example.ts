import * as datetime from "@billie-coop/hereabouts/datetime";
import * as recurrence from "@billie-coop/hereabouts/recurrence";
import ts from "typescript";

/**
 * Runs the docs' examples, for the tests only. An output is written as comment lines right below
 * a statement, with no blank line between. Any other comment is for the reader.
 */

const MODULES: { [name: string]: object } = {
	"@billie-coop/hereabouts/datetime": datetime,
	"@billie-coop/hereabouts/recurrence": recurrence,
};

/** Runs TypeScript that imports the library, and gives what it exports. */
export const run = (source: string): { [name: string]: unknown } => {
	const { outputText } = ts.transpileModule(source, {
		compilerOptions: {
			module: ts.ModuleKind.CommonJS,
			target: ts.ScriptTarget.ES2022,
		},
	});
	const exported = {};
	new Function("require", "exports", outputText)(
		(name: string) => MODULES[name],
		exported,
	);
	return exported;
};

/** Each output in an example: its line, the value it says, and the one the code gives. */
export const outputsOf = (
	source: string,
): { line: number; says: unknown; gives: unknown }[] => {
	const file = ts.createSourceFile(
		"example.ts",
		source,
		ts.ScriptTarget.ES2022,
	);
	const lines: number[] = [];
	const code = file.statements.map((statement) => {
		const text = statement.getText(file);
		const comment = /^[^\n]*\n((?:\/\/[^\n]*(?:\n|$))+)/.exec(
			source.slice(statement.end),
		);
		if (!comment) return text;
		const says = comment[1].replace(/^\/\/ ?/gm, "");
		const name = `output${lines.length}`;
		lines.push(
			file.getLineAndCharacterOfPosition(statement.getStart(file)).line + 1,
		);
		const saysCode = `export const ${name}Says = (${says.trim()});`;
		if (ts.isExpressionStatement(statement)) {
			return `export const ${name} = ${text}\n${saysCode}`;
		}
		if (ts.isVariableStatement(statement)) {
			const variable = statement.declarationList.declarations[0].name;
			return `${text}\nexport const ${name} = ${variable.getText(file)};\n${saysCode}`;
		}
		throw new Error(`An output below something with no value: ${text}`);
	});
	const values = run(code.join("\n"));
	return lines.map((line, i) => ({
		line,
		says: values[`output${i}Says`],
		gives: values[`output${i}`],
	}));
};
