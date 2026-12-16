import {
	addLocaleData,
	availableLocales,
	createFramework,
	createLocaleMatcher,
	type DataPart,
	hasLanguage,
	type LocaleData,
	loadLocale as load,
	matchLocale,
	resolveLocale,
} from "@billie-coop/hereabouts";

// Each language's locale data (`data/<language>/all`, every section and region) is its own
// chunk, fetched the first time a locale of that language is chosen. The data comes from the
// @billie-coop/hereabouts build (`bun run build`).
const DATA = "../../../packages/hereabouts/data/";
const data = import.meta.glob<DataPart>(
	"../../../packages/hereabouts/data/*/all.js",
	{
		import: "default",
	},
);

// Set in vite.config.ts from the compiler's cldrversion.
declare const __CLDR_VERSION__: string;

/** The CLDR release the locale data is built from. */
export const cldrDataVersion: string = __CLDR_VERSION__;

const framework = createFramework({});

const addLanguage = async (language: string): Promise<void> => {
	// The language's default script is data/<language>, its others data/<language>-<Script>.
	const keys = Object.keys(data).filter(
		(k) =>
			k.startsWith(`${DATA}${language}/`) ||
			k.startsWith(`${DATA}${language}-`),
	);
	if (!keys.length) {
		throw new Error("No locale data found. Run `bun run build` first.");
	}
	addLocaleData(framework, ...(await Promise.all(keys.map((k) => data[k]()))));
};

/** Locale data for a locale id; each language's data is downloaded once. */
export const loadLocale = async (id: string): Promise<LocaleData> => {
	const language = resolveLocale(id).tag.language ?? "en";
	if (!hasLanguage(framework.store, language)) {
		await addLanguage(language);
	}
	return load(framework, id);
};
/** Every locale the data covers, e.g. 'en-US', 'sr-Latn', 'zh-Hant-TW'. */
export const LOCALES: string[] = availableLocales().map((l) => l.id);

/** The supported locale closest to the browser's languages. */
export const initialLocale = (): string => {
	const wanted =
		typeof navigator !== "undefined" ? [...navigator.languages] : [];
	const match = matchLocale(
		createLocaleMatcher(["en-US", ...LOCALES]),
		wanted.length ? wanted : "en-US",
	);
	return match.locale.id;
};
