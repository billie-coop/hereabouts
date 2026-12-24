//! Port of `packages/hereabouts/src/recurrence`. A rule written as a struct borrows
//! its lists. Free a rule read from text with deinit(gpa), and a string with gpa.free.

const rule = @import("rule.zig");
pub const RecurrenceRule = rule.RecurrenceRule;
pub const RecurrenceFrequency = rule.RecurrenceFrequency;
pub const RecurrenceWeekday = rule.RecurrenceWeekday;
pub const RecurrenceSkip = rule.RecurrenceSkip;
pub const RecurrenceDay = rule.RecurrenceDay;
pub const isRecurrenceRule = rule.isRecurrenceRule;
pub const RuleError = rule.RuleError;
pub const TextError = rule.TextError;

const dates = @import("dates.zig");
pub const RecurrenceSeries = dates.RecurrenceSeries;
pub const RecurrenceSeriesInZone = dates.RecurrenceSeriesInZone;
pub const RecurrenceRange = dates.RecurrenceRange;
pub const RecurrenceDate = dates.RecurrenceDate;
pub const RecurrenceDateInZone = dates.RecurrenceDateInZone;
pub const RecurrenceChanges = @import("changes.zig").RecurrenceChanges;
pub const isRecurrenceSeries = dates.isRecurrenceSeries;
