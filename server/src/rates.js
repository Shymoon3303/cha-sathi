import { query, tx } from './db.js';
import { audit } from './auth.js';
import { HttpError } from './errors.js';
import { pickRate } from '../../shared/wage.js';

export const listRates = async (q = query) => (await q(
  `SELECT r.id::int, r.garden_id, g.name AS garden, g.name_en AS garden_en, r.daily_wage::float8, r.target_kg::float8,
    r.extra_rate::float8, r.effective_from::text FROM wage_rates r LEFT JOIN tea_gardens g ON g.id = r.garden_id
   ORDER BY r.effective_from DESC, r.id DESC`)).rows;

export const rateFor = async (q, gardenId, day) => pickRate(await listRates(q), gardenId, day);

export async function addRate(user, { garden_id, daily_wage, target_kg, extra_rate, effective_from }) {
  return tx(async (q) => {
    let garden = null;
    if (garden_id) {
      garden = (await q('SELECT name FROM tea_gardens WHERE id = $1', [garden_id])).rows[0];
      if (!garden) throw new HttpError(422, 'garden_not_found');
    }
    await q(`INSERT INTO wage_rates (garden_id, daily_wage, target_kg, extra_rate, effective_from, created_by)
      VALUES ($1,$2,$3,$4,$5,$6)`, [garden_id ?? null, daily_wage, target_kg, extra_rate, effective_from, user.id]);
    await audit(q, user.id, 'rate_set', `৳${daily_wage} / ${target_kg} kg, +৳${extra_rate}/kg, ${effective_from}${garden ? `, ${garden.name}` : ''}`);
  });
}
