import {
	type Day,
	dayAdd,
	dayParse,
	dayRange,
	dayStartOfWeek,
	dayToday,
	dayToString,
	firstDayOfWeek,
	formatDay,
	formatTimeOfDay,
	type LocaleData,
	type TimeOfDay,
	timeOfDay,
	timeOfDayParse,
	timeOfDayToString,
} from "@billie-coop/hereabouts";
import { type ReactNode, useState } from "react";
import { rich, type T } from "../i18n";
import {
	addDate,
	cancelDate,
	type ChosenDate,
	type Choices,
	codeOf,
	datesOf,
	dayOf,
	firstChoices,
	goesOn,
	isLastOfMonth,
	keepChanges,
	moveDate,
	nthOfMonth,
	restoreDate,
	rruleOf,
	weekdayOf,
} from "../recurrence/choices";
import { Code, Field, Section, Select } from "../ui";

const timeText = (time: TimeOfDay): string =>
	timeOfDayToString(time).slice(0, 5);

/** An input that keeps what's typed, and passes on only what it can read. */
const ParsedField = <V,>({
	value,
	onChange,
	parse,
	...props
}: {
	label: string;
	type: string;
	value: string;
	onChange: (v: V) => void;
	parse: (text: string) => V | undefined;
	min?: number;
	className?: string;
}) => {
	const [text, setText] = useState(value);
	return (
		<Field
			{...props}
			value={text}
			onChange={(next) => {
				setText(next);
				const parsed = parse(next);
				if (parsed !== undefined) onChange(parsed);
			}}
		/>
	);
};

const DayField = (props: {
	label: string;
	value: Day;
	onChange: (d: Day) => void;
}) => (
	<ParsedField
		{...props}
		type="date"
		value={dayToString(props.value)}
		parse={dayParse}
		className="w-38"
	/>
);

const TimeField = (props: {
	label: string;
	value: TimeOfDay;
	onChange: (time: TimeOfDay) => void;
}) => (
	<ParsedField
		{...props}
		type="time"
		value={timeText(props.value)}
		parse={timeOfDayParse}
		className="w-30"
	/>
);

const NumberField = (props: {
	label: string;
	value: number;
	onChange: (n: number) => void;
}) => (
	<ParsedField
		{...props}
		type="number"
		min={1}
		value={String(props.value)}
		parse={(text) => (text ? Number(text) : undefined)}
		className="w-20"
	/>
);

/** A day, and a time when the series has one, with a button. */
const WhenForm = (props: {
	label: string;
	day: Day;
	time?: TimeOfDay;
	action: string;
	onSubmit: (d: Day, time?: TimeOfDay) => void;
	t: T;
}) => {
	const [day, setDay] = useState(props.day);
	const [time, setTime] = useState(props.time);
	return (
		<form
			className="when-form"
			onSubmit={(e) => {
				e.preventDefault();
				props.onSubmit(day, time);
			}}
		>
			<DayField label={props.label} value={day} onChange={setDay} />
			{props.time && (
				<TimeField
					label={props.t("Its time")}
					value={props.time}
					onChange={setTime}
				/>
			)}
			<button type="submit" className="small-button">
				{props.action}
			</button>
		</form>
	);
};

const DateRow = ({
	cldr,
	date,
	open,
	onToggle,
	onChange,
	choices,
	t,
}: {
	cldr: LocaleData;
	date: ChosenDate;
	open: boolean;
	onToggle: () => void;
	onChange: (c: Choices) => void;
	choices: Choices;
	t: T;
}) => {
	const { id, start, instant, change } = date;
	const day = dayOf(start);
	const time = "time" in start ? start.time : undefined;
	const text = (d: Day) => formatDay(cldr, d, { skeleton: "yMMMEd" });
	return (
		<li className={change && `date-${change}`}>
			<button
				type="button"
				className="date-button"
				aria-expanded={open}
				onClick={onToggle}
			>
				<span className="date-when">
					{text(day)}
					{time && ` · ${formatTimeOfDay(cldr, time)}`}
				</span>
				{change && (
					<small>
						{change === "removed"
							? t("Cancelled")
							: change === "added"
								? t("Added")
								: t("Moved from {date}", {
										date: text(dayParse(id.slice(0, 10)) as Day),
									})}
					</small>
				)}
			</button>
			{open && (
				<div className="date-panel">
					<code dir="ltr">
						id: '{id}'{instant !== undefined && `, instant: ${instant}`}
					</code>
					{change !== "removed" && (
						<WhenForm
							label={t("Move to")}
							day={day}
							time={time}
							action={t("Move")}
							onSubmit={(d, at) => onChange(moveDate(choices, id, d, at))}
							t={t}
						/>
					)}
					<div className="date-actions">
						{change !== "removed" && (
							<button
								type="button"
								className="small-button"
								onClick={() => onChange(cancelDate(choices, id))}
							>
								{t("Cancel it")}
							</button>
						)}
						{(change === "removed" || change === "moved") && (
							<button
								type="button"
								className="small-button"
								onClick={() => onChange(restoreDate(choices, id))}
							>
								{t("Put it back")}
							</button>
						)}
					</div>
				</div>
			)}
		</li>
	);
};

const Controls = ({
	cldr,
	choices: c,
	onChange,
	zone,
	zonePicker,
	t,
}: ExampleProps) => {
	const change = (next: Partial<Choices>) =>
		onChange(keepChanges({ ...c, ...next }));
	const weekday = formatDay(cldr, c.start, { skeleton: "EEEE" });
	const week = dayStartOfWeek(c.start, firstDayOfWeek(cldr));
	const ends = !c.ends ? "never" : "until" in c.ends ? "until" : "count";
	return (
		<div className="example-controls">
			<Select
				label={t("Repeats")}
				value={c.repeats}
				onChange={(v) => change({ repeats: v as Choices["repeats"] })}
				options={[
					{ value: "daily", label: t("Daily") },
					{ value: "weekly", label: t("Weekly") },
					{ value: "monthly", label: t("Monthly") },
					{ value: "yearly", label: t("Yearly") },
				]}
			/>
			<NumberField
				label={t("Interval")}
				value={c.interval}
				onChange={(interval) => change({ interval })}
			/>
			{c.repeats === "weekly" && (
				<fieldset className="weekday-field">
					<legend>{t("Weekdays")}</legend>
					{dayRange(week, dayAdd(week, { days: 6 })).map((d) => {
						const id = weekdayOf(d);
						const on = c.weekdays.includes(id);
						return (
							<button
								key={id}
								type="button"
								aria-pressed={on}
								aria-label={formatDay(cldr, d, { skeleton: "EEEE" })}
								onClick={() =>
									change({
										weekdays: on
											? c.weekdays.filter((w) => w !== id)
											: [...c.weekdays, id],
									})
								}
							>
								{formatDay(cldr, d, { skeleton: "EEE" })}
							</button>
						);
					})}
				</fieldset>
			)}
			{c.repeats === "monthly" && (
				<Select
					label={t("Which day")}
					value={c.monthlyOn}
					onChange={(v) => change({ monthlyOn: v as Choices["monthlyOn"] })}
					options={[
						{ value: "day", label: t("On day {day}", { day: c.start.day }) },
						{ value: "last-day", label: t("On the last day") },
						{
							value: "nth-weekday",
							label: t(
								"On the {n, selectordinal, one {#st} two {#nd} few {#rd} other {#th}} {weekday}",
								{ n: nthOfMonth(c.start), weekday },
							),
						},
						...(isLastOfMonth(c.start) || c.monthlyOn === "last-weekday"
							? [
									{
										value: "last-weekday",
										label: t("On the last {weekday}", { weekday }),
									},
								]
							: []),
					]}
				/>
			)}
			<DayField
				label={t("Start")}
				value={c.start}
				onChange={(start) => change({ start })}
			/>
			<Select
				label={t("Time")}
				value={!c.time ? "none" : c.zone ? "zone" : "local"}
				onChange={(v) =>
					change({
						time: v === "none" ? undefined : (c.time ?? timeOfDay(9)),
						zone: v === "zone" ? zone : undefined,
					})
				}
				options={[
					{ value: "none", label: t("All day") },
					{ value: "local", label: t("At a time") },
					{ value: "zone", label: t("At a time in a zone") },
				]}
			/>
			{c.time && (
				<TimeField
					label={t("Start time")}
					value={c.time}
					onChange={(time) => change({ time })}
				/>
			)}
			{c.time && c.zone && <div className="zone-field">{zonePicker}</div>}
			<Select
				label={t("Ends")}
				value={ends}
				onChange={(v) => {
					// The fifth date, so that the end is in the list.
					const fifth = datesOf({ ...c, ends: undefined })[4]?.start ?? c.start;
					change({
						ends:
							v === "until"
								? { until: dayOf(fifth) }
								: v === "count"
									? { count: 5 }
									: undefined,
					});
				}}
				options={[
					{ value: "never", label: t("Never") },
					{ value: "until", label: t("On a date") },
					{ value: "count", label: t("After a number of dates") },
				]}
			/>
			{c.ends && "until" in c.ends && (
				<DayField
					label={t("Last date")}
					value={c.ends.until}
					onChange={(until) => change({ ends: { until } })}
				/>
			)}
			{c.ends && "count" in c.ends && (
				<NumberField
					label={t("Number of dates")}
					value={c.ends.count}
					onChange={(count) => change({ ends: { count } })}
				/>
			)}
		</div>
	);
};

interface ExampleProps {
	cldr: LocaleData;
	choices: Choices;
	onChange: (c: Choices) => void;
	/** The page's time zone, and the control that changes it. */
	zone: string;
	zonePicker: ReactNode;
	t: T;
}

/** What's chosen, in the page's time zone when it's in one. */
const inPageZone = (c: Choices, zone: string): Choices =>
	c.zone ? { ...c, zone } : c;

const useChoices = (zone: string) =>
	useState(() => firstChoices(dayToday(zone), zone));

const Example = (props: ExampleProps) => {
	const { cldr, onChange, t } = props;
	const choices = inPageZone(props.choices, props.zone);
	const [openId, setOpenId] = useState<string>();
	let shown: {
		dates: ChosenDate[];
		more: boolean;
		code: string;
		rrule: ReturnType<typeof rruleOf>;
	};
	let result: ReactNode;
	try {
		shown = {
			dates: datesOf(choices),
			more: goesOn(choices),
			code: codeOf(choices),
			rrule: rruleOf(choices),
		};
		result = (
			<div className="example-result">
				<div>
					<p className="example-label">
						{t("Tap a date to cancel or move it.")}
					</p>
					<ul className="date-list">
						{shown.dates.map((date) => (
							<DateRow
								// A date that moved gets new fields.
								key={`${date.id} ${date.change ?? ""}`}
								cldr={cldr}
								date={date}
								open={date.id === openId}
								onToggle={() =>
									setOpenId(date.id === openId ? undefined : date.id)
								}
								onChange={(c) => {
									setOpenId(undefined);
									onChange(c);
								}}
								choices={choices}
								t={t}
							/>
						))}
					</ul>
					<p className="example-label">
						{shown.more ? t("And so on") : t("No more dates")}
					</p>
					<WhenForm
						// Whole days have no time to choose.
						key={choices.time ? "time" : "day"}
						label={t("Add a date")}
						day={dayAdd(choices.start, { days: 4 })}
						time={choices.time}
						action={t("Add")}
						onSubmit={(d, time) => onChange(addDate(choices, d, time))}
						t={t}
					/>
				</div>
				<div className="example-code">
					<Code>{shown.code}</Code>
					<p className="example-label">{t("As RRULE text")}</p>
					<Code>{`${shown.rrule.code};\n// '${shown.rrule.text}'`}</Code>
				</div>
			</div>
		);
	} catch (e) {
		// Such as an interval of 0. The library's message says which field is wrong.
		result = (
			<p role="alert" className="example-label" dir="ltr">
				⚠ {e instanceof Error ? e.message : String(e)}
			</p>
		);
	}
	return (
		<div className="repeating-dates">
			<Controls {...props} choices={choices} />
			{result}
		</div>
	);
};

type PageProps = Omit<ExampleProps, "choices" | "onChange">;

/** The example on its own, for the docs. */
export const RepeatingDatesExample = (props: PageProps) => {
	const [choices, setChoices] = useChoices(props.zone);
	return <Example {...props} choices={choices} onChange={setChoices} />;
};

export const RepeatingDates = (props: PageProps) => {
	const { cldr, zone, t } = props;
	const [choices, setChoices] = useChoices(zone);
	let dates: ChosenDate[] = [];
	try {
		dates = datesOf(inPageZone(choices, zone)).slice(0, 6);
	} catch {
		// The example says what's wrong.
	}
	return (
		<Section
			moreLabel={t("More examples")}
			id="repeating-dates"
			size="full"
			preview={
				<div className="date-stamps">
					{dates.map(({ id, start, change }) => (
						<div
							key={id}
							className={`calendar-stamp ${change ? `date-${change}` : ""}`}
						>
							<span>{formatDay(cldr, dayOf(start), { skeleton: "MMM" })}</span>
							<strong>
								{formatDay(cldr, dayOf(start), { skeleton: "d" })}
							</strong>
							<small>
								{formatDay(cldr, dayOf(start), { skeleton: "EEE" })}
							</small>
						</div>
					))}
				</div>
			}
			title={t("Repeating dates")}
			intro={
				<>
					{rich(
						t(
							"A start and a rule, stored as plain data, give the dates. Each date has an `id` that stays the same when it moves, so what your app keeps with it stays with it.",
						),
					)}{" "}
					<a className="docs-link" href="#docs/repeating-dates">
						{t("Read the docs")}
					</a>
				</>
			}
		>
			<Example {...props} choices={choices} onChange={setChoices} />
		</Section>
	);
};
