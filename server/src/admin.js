import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { query, tx } from './db.js';
import { audit } from './auth.js';
import { HttpError } from './errors.js';
import { jointMinimum, minShort } from '../../shared/wage.js';
import { isOverdue } from '../../shared/overdue.js';

const all = (part) => `(SELECT ${part}, 'complaint' AS kind FROM complaints UNION ALL SELECT ${part}, 'welfare' AS kind FROM welfare_reports)`;

/** Totals only. Nothing here can identify a worker. */
export async function dashboard() {
  const cols = 'garden_id, category, status, created_at, first_reviewed_at, closed_at, assigned_to';
  const [totals, byStatus, byCategory, byGarden, wages, workers, joint, unopened] = await Promise.all([
    query(`SELECT count(*)::int AS total,
      (avg(EXTRACT(EPOCH FROM first_reviewed_at - created_at)) / 3600)::float8 AS hours_to_review,
      (avg(EXTRACT(EPOCH FROM closed_at - created_at)) / 86400)::float8 AS days_to_close
      FROM ${all(cols)} c`),
    query(`SELECT status, count(*)::int AS n FROM ${all(cols)} c GROUP BY status`),
    query(`SELECT kind, category, count(*)::int AS n FROM ${all(cols)} c GROUP BY kind, category ORDER BY n DESC, category`),
    query(`SELECT g.district AS name, g.district_en AS name_en, count(c.garden_id)::int AS n FROM tea_gardens g
      LEFT JOIN ${all(cols)} c ON c.garden_id = g.id GROUP BY g.district, g.district_en ORDER BY n DESC, g.district_en`),
    query(`SELECT count(*)::int AS records, count(*) FILTER (WHERE difference >= $1)::int AS short,
      COALESCE(sum(difference) FILTER (WHERE difference >= $1), 0)::float8 AS short_total FROM wage_records`, [minShort]),
    query(`SELECT count(*)::int AS n FROM workers WHERE consent_status = 'given'`),
    // Many short in one garden in one month points at the garden, not at a person. Smaller groups are
    // left out here, in the query, so they never leave the database.
    query(`SELECT g.name, g.name_en, to_char(r.work_date, 'YYYY-MM') AS month,
        count(DISTINCT r.worker_id)::int AS workers, sum(r.difference)::float8 AS total
      FROM wage_records r JOIN workers w ON w.id = r.worker_id JOIN tea_gardens g ON g.id = w.garden_id
      WHERE r.difference >= $1 GROUP BY g.id, g.name, g.name_en, to_char(r.work_date, 'YYYY-MM')
      HAVING count(DISTINCT r.worker_id) >= $2 ORDER BY month DESC, workers DESC LIMIT 6`, [minShort, jointMinimum]),
    query(`SELECT status, priority, created_at FROM ${all('status, priority, created_at')} c WHERE status = 'submitted'`),
  ]);
  return {
    ...totals.rows[0],
    status: Object.fromEntries(byStatus.rows.map((r) => [r.status, r.n])),
    categories: byCategory.rows,
    districts: byGarden.rows,
    wages: wages.rows[0],
    workers: workers.rows[0].n,
    joint: joint.rows,
    overdue: unopened.rows.filter((c) => isOverdue(c)).length,
  };
}

export const listWorkers = async () => (await query(
  `SELECT w.id, w.worker_code, w.consent_status, w.created_at, g.name AS garden, g.name_en AS garden_en,
    (SELECT count(*) FROM wage_records r WHERE r.worker_id = w.id)::int AS wages,
    ((SELECT count(*) FROM complaints c WHERE c.worker_id = w.id)
      + (SELECT count(*) FROM welfare_reports c WHERE c.worker_id = w.id))::int AS cases
   FROM workers w JOIN tea_gardens g ON g.id = w.garden_id ORDER BY w.created_at DESC LIMIT 500`)).rows;

export async function revealWorker(user, id, reason) {
  return tx(async (q) => {
    const { rows } = await q('SELECT worker_code, name, phone FROM workers WHERE id = $1', [id]);
    if (!rows[0]) throw new HttpError(404, 'not_found');
    await audit(q, user.id, 'identity_revealed', `${rows[0].worker_code}: ${reason}`);
    return { name: rows[0].name, phone: rows[0].phone };
  });
}

export const listWages = async () => (await query(
  `SELECT r.id, r.work_date::text, r.work_type, r.kg::float8, r.task, r.expected_amount::float8, r.received_amount::float8, r.difference::float8,
    w.worker_code, g.name AS garden, g.name_en AS garden_en, c.id AS complaint_id, c.case_code
   FROM wage_records r JOIN workers w ON w.id = r.worker_id JOIN tea_gardens g ON g.id = w.garden_id
   LEFT JOIN LATERAL (SELECT id, case_code FROM complaints WHERE wage_record_id = r.id ORDER BY created_at LIMIT 1) c ON TRUE
   ORDER BY r.work_date DESC LIMIT 500`)).rows;

export const listAudit = async () => (await query(
  `SELECT a.id::int, a.action, a.detail, a.created_at, u.name, u.role FROM audit_logs a
   LEFT JOIN users u ON u.id = a.user_id ORDER BY a.id DESC LIMIT 200`)).rows;

export const listUsers = async () => (await query(
  'SELECT id, name, login_id, role, active FROM users ORDER BY role, name')).rows;

export async function createUser(admin, { name, login_id, password, role }) {
  const hash = await bcrypt.hash(password, 10);
  return tx(async (q) => {
    const { rows } = await q(`INSERT INTO users (id, name, login_id, password_hash, role) VALUES ($1,$2,$3,$4,$5)
      ON CONFLICT (login_id) DO NOTHING RETURNING id`, [randomUUID(), name, login_id.toLowerCase(), hash, role]);
    if (!rows.length) throw new HttpError(409, 'email_taken');
    await audit(q, admin.id, 'user_created', `${login_id.toLowerCase()} (${role})`);
  });
}

export async function setActive(admin, id, active) {
  if (id === admin.id) throw new HttpError(409, 'own_account');
  return tx(async (q) => {
    const { rows } = await q('UPDATE users SET active = $2 WHERE id = $1 RETURNING login_id', [id, active]);
    if (!rows.length) throw new HttpError(404, 'not_found');
    await audit(q, admin.id, active ? 'user_enabled' : 'user_disabled', rows[0].login_id);
  });
}
