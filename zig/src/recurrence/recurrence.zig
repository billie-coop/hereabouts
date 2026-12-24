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
