/**
 * Spread into a User query that lists or counts STAFF (owner, 2026-12-15): it
 * leaves out support logins (`isInternal`), which sign in and work with their
 * role's full access but are nobody's colleague — no picker, team list,
 * attendance, payroll or live map.
 *
 * Not for looking a person up by id (a name on an old record must still
 * resolve), nor for "tell every admin" notifications.
 *
 * `$ne: true`: accounts saved before this field existed do not have it.
 */
export const STAFF_ONLY = Object.freeze({ isInternal: { $ne: true } });
