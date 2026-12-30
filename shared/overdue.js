/**
 * Late-case alert: a new case that no one has opened for too long.
 * The admin dashboard and the case list both use this one rule.
 */

/** Days a case may wait before it counts as late. */
export const waitLimit = { normal: 3, high: 3, urgent: 1 };

const day = 24 * 60 * 60 * 1000;

/** Whole days since the case reached the server. */
export const daysWaiting = (c, now = Date.now()) => Math.floor((now - new Date(c.created_at)) / day);

/** Late: still "submitted" (no one has started a review) and past its limit. */
export const isOverdue = (c, now = Date.now()) => c.status === 'submitted' && now - new Date(c.created_at) > waitLimit[c.priority] * day;
