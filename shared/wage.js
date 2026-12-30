/**
 * The one place plucking pay is worked out. The server uses it to decide the amount,
 * and the app uses the same file to show the sum before saving, even offline.
 */

/** Pay in taka for one day. At or above target: daily + extra kg x extra rate. Below: in proportion. */
export function expectedPay(rate, kg) {
  const paisa = kg >= rate.target_kg
    ? rate.daily_wage * 100 + (kg - rate.target_kg) * rate.extra_rate * 100
    : (rate.daily_wage * 100 * kg) / rate.target_kg;
  return Math.round(paisa) / 100;
}

/**
 * The rate for a garden on a day: the latest one that had started by then.
 * A rate set for that garden comes before one set for all gardens.
 * If two start on the same day, the one entered later (higher id) corrects the earlier.
 */
export function pickRate(rates, gardenId, day) {
  const latest = (list) => list.filter((r) => r.effective_from <= day)
    .sort((a, b) => b.effective_from.localeCompare(a.effective_from) || b.id - a.id)[0];
  return latest(rates.filter((r) => r.garden_id === gardenId)) || latest(rates.filter((r) => !r.garden_id)) || null;
}

/** Less than one taka is cash rounding, not a shortfall. */
export const minShort = 1;
export const isShort = (record) => record.difference >= minShort;

/** A joint alert needs at least this many different workers, so it cannot point at anyone. */
export const jointMinimum = 5;
