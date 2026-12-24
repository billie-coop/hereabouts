import { Fragment, type ReactNode } from "react";
import { RepeatingDatesDocs } from "./recurrence/RepeatingDatesDocs";
import { Code } from "./ui";

const GUIDE = "https://github.com/billie-coop/hereabouts/blob/main/README.md";
const topics: [id: string, title: string, parts?: [string, string][]][] = [
	["install", "Install"],
	["locale-data", "Load locale data"],
	["formatting", "Numbers and currencies"],
	["decimal", "Decimal math"],
	["days", "Days and time zones"],
	[
		"repeating-dates",
		"Repeating dates",
		[
			["repeating-dates-try", "Try it"],
			["repeating-dates-examples", "Examples"],
			["repeating-dates-api", "Every function and type"],
			["repeating-dates-limits", "What it doesn’t do"],
		],
	],
	["translations", "App translations"],
	["entry-points", "Entry points"],
];

export const Docs = ({ repeatingDates }: { repeatingDates: ReactNode }) => (
	<main id="docs-main" tabIndex={-1} className="site-container docs-page">
		<div className="docs-heading">
			<h1>Docs</h1>
		</div>
		<div className="docs-layout">
			<aside className="docs-toc">
				<nav aria-label="Documentation sections">
					{topics.map(([id, title, parts = []]) => (
						<Fragment key={id}>
							<a href={`#docs/${id}`}>{title}</a>
							{parts.map(([part, name]) => (
								<a key={part} href={`#docs/${part}`} className="docs-toc-part">
									{name}
								</a>
							))}
						</Fragment>
					))}
					<a href={GUIDE}>Full reference on GitHub ↗</a>
				</nav>
			</aside>
			<article className="docs-content">
				<section id="docs-install">
					<h2>Install</h2>
					<Code>{"npm install @billie-coop/hereabouts"}</Code>
					<p>
						One package for JavaScript and TypeScript. Node loads CommonJS;
						bundlers get ES modules and keep the functions you import.
						TypeScript types are included.
					</p>
					<p>
						Hereabouts is in its early releases (0.x). Until 1.0, a minor
						version may change the API.
					</p>
				</section>
				<section id="docs-locale-data">
					<h2>Load locale data</h2>
					<p>
						Locale data is imported like code: a language&rsquo;s core data,
						plus the regions and sections the app uses. A bundler includes only
						what you import, and a missing section throws an error that names
						its import.
					</p>
					<Code>{`import { createFramework, loadLocale, formatDecimal } from '@billie-coop/hereabouts';
import deData from '@billie-coop/hereabouts/data/de';
import deCH from '@billie-coop/hereabouts/data/de/regions/CH';
import deCurrencyNames from '@billie-coop/hereabouts/data/de/currency-names';

const framework = createFramework({ data: [deData, deCH, deCurrencyNames] });
const de = loadLocale(framework, 'de-DE');
formatDecimal(de, '1234.567', { maximumFractionDigits: 2 });
// '1.234,57'`}</Code>
					<p>
						The core data (<code>data/de</code>) covers numbers, currency
						symbols, dates, plurals and lists. Names of currencies, languages,
						regions and time zones, relative times and units are sections such
						as <code>data/de/region-names</code> and{" "}
						<code>data/de/units-duration</code>. Add more later with{" "}
						<code>addLocaleData</code>, for example after a dynamic{" "}
						<code>import()</code>. Loaded locales are cached per framework.
					</p>
					<p>
						A locale whose region or script wasn&rsquo;t imported uses the
						language&rsquo;s default (de-AT without{" "}
						<code>data/de/regions/AT</code> formats like de-DE). The{" "}
						<code>localeFallback</code> option says how loudly:{" "}
						<code>'warn'</code> (the default) logs the import to add,{" "}
						<code>'throw'</code> throws an error naming it, and{" "}
						<code>'silent'</code> says nothing.
					</p>
					<p>
						<a href={`${GUIDE}#locale-data`}>
							See every section and what needs it ↗
						</a>
					</p>
				</section>
				<section id="docs-formatting">
					<h2>Numbers and currencies</h2>
					<p>
						Pass exact decimal digits as strings, or use numbers or decimals.
						Currency formatting applies each currency’s rounding rules. The{" "}
						<code>…ToParts</code> variants return typed parts for your own
						markup.
					</p>
					<Code>{`import { formatDecimal, formatCurrency, formatQuantity } from '@billie-coop/hereabouts';

formatDecimal(de, '1234567.891', { style: 'short' });
formatCurrency(de, '1234.5', 'EUR'); // '1.234,50 €'
formatQuantity(de, { value: '42.195', unit: 'kilometer' }, { length: 'short' });`}</Code>
					<a href="#numbers">Try the live number examples →</a>
				</section>
				<section id="docs-decimal">
					<h2>Decimal math</h2>
					<p>
						Immutable decimal values keep arithmetic exact and survive JSON
						serialization. Add, subtract and multiply exactly; division and
						rounding accept a precision or scale.
					</p>
					<Code>{`import { decimal, decimalAdd, decimalToString } from '@billie-coop/hereabouts/decimal';

const total = decimalAdd(decimal('0.1'), '0.2');
decimalToString(total); // '0.3'`}</Code>
				</section>
				<section id="docs-days">
					<h2>Days and time zones</h2>
					<p>
						A <code>Day</code> has no time or zone, so a due date stays the same
						day. A <code>TimeOfDay</code> is a wall clock time. Instants are
						epoch milliseconds; use an explicit IANA zone when converting or
						formatting them.
					</p>
					<Code>{`import { dayFromString, dayAdd } from '@billie-coop/hereabouts/datetime';
import { formatDay, formatInstant } from '@billie-coop/hereabouts';

const due = dayFromString('2026-01-31');
formatDay(de, dayAdd(due, { months: 1 })); // '28.02.2026'
formatInstant(de, Date.UTC(2026, 2, 29, 12), 'Europe/Berlin', {
  datetime: 'short',
});`}</Code>
					<a href={`${GUIDE}#days-times-and-time-zones`}>
						Read about date math and daylight saving time ↗
					</a>
				</section>
				<RepeatingDatesDocs example={repeatingDates} />
				<section id="docs-translations">
					<h2>App translations</h2>
					<p>
						Keep an English source catalog and one catalog per language. Message
						keys and placeholders are checked by TypeScript;{" "}
						<code>checkCatalogs</code> checks catalog coverage. Missing
						translations fall back to the source language.
					</p>
					<Code>{`import { createTranslator, translate } from '@billie-coop/hereabouts';

const translator = createTranslator({
  source: { 'Due date': 'Due date' },
  catalogs: { de: { 'Due date': 'Fälligkeitsdatum' } },
});
translate(translator, 'de-DE', 'Due date'); // 'Fälligkeitsdatum'`}</Code>
					<p>
						The live examples on the overview use this translator.{" "}
						<a href={`${GUIDE}#translating-an-app`}>
							Read the translation guide ↗
						</a>
					</p>
				</section>
				<section id="docs-entry-points">
					<h2>Entry points</h2>
					<p>
						Import from the root for locale functions, or use a focused subpath.
						A subpath and the root share the same function.
					</p>
					<div className="docs-table-wrap">
						<table>
							<thead>
								<tr>
									<th>Subpath</th>
									<th>Use it for</th>
								</tr>
							</thead>
							<tbody>
								{[
									["/datetime", "Days, times, instants and zones"],
									["/recurrence", "Repeating dates and RRULE text"],
									["/decimal", "Exact decimals and rationals"],
									["/timezone", "IANA time zone data"],
									["/messageformat", "ICU messages and app translations"],
									["/plurals", "Plural rules"],
									["/language-tag", "BCP 47 language tags"],
									["/locale", "Locale resolution and emoji flags"],
									["/locale-matcher", "Matching user language preferences"],
									["/unit-converter", "Unit conversion"],
								].map(([path, use]) => (
									<tr key={path}>
										<td>
											<code>{path}</code>
										</td>
										<td>{use}</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
					<p>
						<a href={GUIDE}>Read the full README ↗</a> for units, messages,
						plurals, locale matching, the convenience object, and project
						history.
					</p>
				</section>
			</article>
		</div>
	</main>
);
