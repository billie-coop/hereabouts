import type { ReactNode } from "react";
import { Code } from "../ui";
import { type ApiFunction, type ApiType, FUNCTIONS, TYPES } from "./api";
import changes from "./examples/changes.ts?raw";
import ends from "./examples/ends.ts?raw";
import first from "./examples/first.ts?raw";
import json from "./examples/json.ts?raw";
import lastDay from "./examples/last-day.ts?raw";
import nextPrevious from "./examples/next-previous.ts?raw";
import rruleText from "./examples/rrule-text.ts?raw";
import timeZone from "./examples/time-zone.ts?raw";
import weekdays from "./examples/weekdays.ts?raw";

// `examples.test.ts` runs these and compares the outputs in their comments.
const EXAMPLES: { title: string; text: ReactNode; code: string }[] = [
	{
		title: "Every other Tuesday and Thursday",
		text: (
			<>
				<code>interval: 2</code> is every other week.
			</>
		),
		code: weekdays,
	},
	{
		title: "The last day of each month",
		text: "A negative number counts from the end. It works for weekdays too, such as the last Friday.",
		code: lastDay,
	},
	{
		title: "9:00 in New York, when the clocks change",
		text: (
			<>
				Add a <code>zone</code>, and use the functions that end in{" "}
				<code>InZone</code>. They take a moment, such as <code>Date.now()</code>
				, and a range can also have days there. Each date has its moment too.
				New York’s clocks change on 14 March: the meeting stays at 9:00 there,
				and is an hour earlier in UTC.
			</>
		),
		code: timeZone,
	},
	{
		title: "Until a date, or a number of times",
		text: (
			<>
				<code>until</code> includes that day, and <code>count</code> includes
				the first date. After the last one, you get <code>undefined</code>.
			</>
		),
		code: ends,
	},
	{
		title: "Cancel one, move one, add one",
		text: (
			<>
				Each function gives you a new series, with the change in it. Use a
				date’s <code>id</code> to cancel or move it. The <code>id</code> stays
				the same after a move, so a note, a booking or a payment that you keep
				under it stays with the right date. <code>recurrenceRestore</code> puts
				a date back.
			</>
		),
		code: changes,
	},
	{
		title: "The next date, and the previous one",
		text: "It’s 10 March. When is the rent due, and when was it last due?",
		code: nextPrevious,
	},
	{
		title: "Save it as JSON",
		text: (
			<>
				A series is plain data, with its changes.{" "}
				<code>isRecurrenceSeries</code> checks one that you read back.
			</>
		),
		code: json,
	},
	{
		title: "RRULE text",
		text: "RRULE is how calendar apps write a rule. The text has only the rule: keep the start, the zone and the changed dates next to it.",
		code: rruleText,
	},
];

const Functions = ({ functions }: { functions: ApiFunction[] }) => (
	<dl className="api-functions">
		{functions.map(({ name, signature, about }) => (
			<div key={name + signature}>
				<dt>
					<code>
						<strong>{name}</strong>
						{signature}
					</code>
				</dt>
				<dd>{about}</dd>
			</div>
		))}
	</dl>
);

const Type = ({ name, about, is, and, fields }: ApiType) => (
	<div
		className={`api-type ${fields && fields.length > 5 ? "api-type-long" : ""}`}
	>
		<p>
			<code>
				<strong>{name}</strong>
			</code>{" "}
			{about}
			{and && (
				<>
					{" "}
					Also has the fields of <code>{and}</code>.
				</>
			)}
		</p>
		{is && <code className="api-is">{is}</code>}
		{fields && (
			<table>
				<tbody>
					{fields.map(([field, type, use]) => (
						<tr key={field}>
							<th scope="row">
								<code>{field}</code>
							</th>
							<td>
								<code>{type}</code>
							</td>
							<td>{use}</td>
						</tr>
					))}
				</tbody>
			</table>
		)}
	</div>
);

export const RepeatingDatesDocs = ({ example }: { example: ReactNode }) => (
	<section id="docs-repeating-dates">
		<h2>Repeating dates</h2>
		<p>
			Rent on the first of the month, a class every other week, a meeting at
			9:00 in New York. You store when it starts and how it repeats, and ask for
			the dates.
		</p>
		<Code>{first}</Code>
		<p>
			A start is a <code>Day</code>, or a <code>LocalDateTime</code> for
			something at a time. You ask with the same kind, and get the same kind
			back. Each date has a <code>start</code>, which is when it is, and an{" "}
			<code>id</code>, which is its name.
		</p>
		<p>
			<a href="#docs/repeating-dates-api">Every function and type ↓</a>
		</p>

		<h3 id="docs-repeating-dates-try">Try it</h3>
		<p>Change something, and see the dates and the code change.</p>
		<div className="docs-example">{example}</div>

		<div id="docs-repeating-dates-examples">
			{EXAMPLES.map(({ title, text, code }) => (
				<div key={title}>
					<h3>{title}</h3>
					<p>{text}</p>
					<Code>{code}</Code>
				</div>
			))}
		</div>

		<h3 id="docs-repeating-dates-api">Every function and type</h3>
		<p>
			All of it comes from <code>@billie-coop/hereabouts/recurrence</code>.{" "}
			<code>T</code> is <code>Day</code> or <code>LocalDateTime</code>,
			whichever your start is. <code>S</code> is your series, with a time zone
			or without. Every field is read-only.
		</p>
		{FUNCTIONS.map(([group, functions]) => (
			<div key={group}>
				<h4>{group}</h4>
				<Functions functions={functions} />
			</div>
		))}
		{TYPES.map(([group, types]) => (
			<div key={group}>
				<h4>{group}</h4>
				<div className="api-types">
					{types.map((type) => (
						<Type key={type.name} {...type} />
					))}
				</div>
			</div>
		))}

		<h3 id="docs-repeating-dates-limits">What it doesn’t do</h3>
		<ul>
			<li>Say a rule in words, such as “every other Tuesday”.</li>
			<li>
				Know how long something takes. A date has a start, and the length is
				yours to keep.
			</li>
			<li>
				Change “this one and all after it”. End the series with{" "}
				<code>until</code>, and start another one.
			</li>
			<li>Have two rules in one series.</li>
			<li>Read or write calendar files (.ics), only the RRULE text in them.</li>
			<li>
				Find dates in other calendars, such as Hebrew or Chinese. A rule can
				name one, and looking for its dates is an error.
			</li>
			<li>Run in the Zig package. That comes after this API settles.</li>
		</ul>

		<h3>Odd cases</h3>
		<ul>
			<li>
				The start is always the first date, even when it doesn’t fit the rule.
			</li>
			<li>
				Monthly on the 31st leaves out the shorter months.{" "}
				<code>skip: 'backward'</code> uses their last day.
			</li>
			<li>
				When the clocks skip 2:30, that date is at 3:30, and its <code>id</code>{" "}
				still says 2:30. When 1:30 happens twice, it’s the first one.
			</li>
			<li>
				A rule’s <code>count</code> includes cancelled dates, and doesn’t
				include added ones. A range’s <code>count</code> is the dates you get.
			</li>
			<li>
				Two dates can be at the same time, after a move.{" "}
				<code>recurrenceBetween</code> gives both, and{" "}
				<code>recurrenceNext</code> gives one.
			</li>
			<li>
				A new start or rule can give the dates new ids, and a new time always
				does. To keep the old ones, end the series and start another.
			</li>
		</ul>
	</section>
);
