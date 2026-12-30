import { isShort } from './wage.js';

/** The figures a complaint letter states: only days that were really short, and totals exact to the paisa. */
export function letterFacts(records) {
  const days = records.filter(isShort).sort((a, b) => a.work_date.localeCompare(b.work_date));
  const total = (key) => days.reduce((n, r) => n + Math.round(r[key] * 100), 0) / 100;
  return { days, due: total('expected_amount'), received: total('received_amount'), short: total('difference') };
}
