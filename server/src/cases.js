import { query, tx } from './db.js';
import { audit } from './auth.js';
import { HttpError } from './errors.js';

const kinds = {
  complaint: { table: 'complaints', fk: 'complaint_id', extra: 'c.anonymous, c.wage_record_id' },
  welfare: { table: 'welfare_reports', fk: 'welfare_report_id', extra: 'FALSE AS anonymous, NULL::uuid AS wage_record_id' },
};

/** Which status may follow which. The server enforces this, not only the screen. */
export const transitions = {
  submitted: ['under_review'],
  under_review: ['verified', 'more_info', 'unresolved'],
  more_info: ['under_review', 'verified', 'unresolved'],
  verified: ['referred', 'action_taken'],
  referred: ['action_taken', 'unresolved'],
  action_taken: ['resolved', 'unresolved', 'referred'],
  resolved: [],
  unresolved: ['under_review'],
};

function kindOf(name) {
  if (!Object.hasOwn(kinds, name)) throw new HttpError(404, 'not_found');
  return kinds[name];
}

const select = (kind) => `
  SELECT '${kind}' AS kind, c.id, c.case_code, c.category, c.description, c.priority, c.status, c.assigned_to,
    c.created_by, c.recorded_at, c.created_at, c.first_reviewed_at, c.closed_at, c.worker_answer, a.role AS answered_role, c.worker_id, ${kinds[kind].extra},
    g.name AS garden, g.name_en AS garden_en, w.worker_code, o.name AS follow_up, r.name AS recorded_by, r.role AS recorded_role,
    EXISTS (SELECT 1 FROM attachments v WHERE v.${kinds[kind].fk} = c.id) AS voice
  FROM ${kinds[kind].table} c
  JOIN tea_gardens g ON g.id = c.garden_id
  JOIN users r ON r.id = c.created_by
  LEFT JOIN workers w ON w.id = c.worker_id
  LEFT JOIN users o ON o.id = c.assigned_to
  LEFT JOIN users a ON a.id = c.answered_by`;

function scope(user) {
  if (user.role === 'admin') return ['TRUE', []];
  if (user.role === 'worker') return ['c.worker_id = $1', [user.worker_id]];
  return ['(c.created_by = $1 OR c.assigned_to = $1)', [user.id]];
}

export async function listCases(user) {
  const [where, params] = scope(user);
  const { rows } = await query(
    `SELECT * FROM (${select('complaint')} WHERE ${where} UNION ALL ${select('welfare')} WHERE ${where}) x
     ORDER BY created_at DESC LIMIT 500`, params);
  return rows;
}

async function findCase(q, user, kind, id) {
  kindOf(kind);
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(404, 'not_found');
  const [where, params] = scope(user);
  const { rows } = await q(`${select(kind)} WHERE ${where} AND c.id = $${params.length + 1}`, [...params, id]);
  // Not yours and not there look the same, so IDs cannot be probed.
  if (!rows[0]) throw new HttpError(404, 'not_found');
  return rows[0];
}

export async function getCase(user, kind, id) {
  const c = await findCase(query, user, kind, id);
  const { rows: updates } = await query(
    `SELECT u.id, u.action, u.status, u.note, u.created_at, p.name AS by_name, p.role AS by_role
     FROM case_updates u JOIN users p ON p.id = u.updated_by WHERE u.${kinds[kind].fk} = $1 ORDER BY u.id`, [id]);
  let wage = null;
  if (c.wage_record_id) {
    const r = await query(`SELECT work_date::text, payment_date::text, work_type, kg::float8, task, note, expected_amount::float8,
      received_amount::float8, difference::float8 FROM wage_records WHERE id = $1`, [c.wage_record_id]);
    wage = r.rows[0];
  }
  let worker = null;
  // The admin sees the worker's code only; a name needs a stated reason (see admin.js).
  if (c.worker_id && user.role !== 'admin') {
    const r = await query('SELECT name, phone, consent_status FROM workers WHERE id = $1', [c.worker_id]);
    worker = r.rows[0];
  }
  return { ...c, updates, wage, worker, next: user.role === 'admin' ? transitions[c.status] : [] };
}

export async function changeStatus(user, kind, id, status, note) {
  return tx(async (q) => {
    const c = await findCase(q, user, kind, id);
    if (!transitions[c.status].includes(status)) throw new HttpError(409, 'bad_transition');
    // Everything after "under review" must say why, so the history can be read by someone else.
    if (status !== 'under_review' && !note) throw new HttpError(400, 'note_required');
    const closed = status === 'resolved' || status === 'unresolved';
    const { rows } = await q(
      `UPDATE ${kinds[kind].table} SET status = $2, first_reviewed_at = COALESCE(first_reviewed_at, now()),
       closed_at = ${closed ? 'now()' : 'NULL'}${status === 'resolved' ? ', worker_answer = NULL, answered_by = NULL' : ''} WHERE id = $1 AND status = $3 RETURNING 1`, [id, status, c.status]);
    if (!rows.length) throw new HttpError(409, 'bad_transition');
    await q(`INSERT INTO case_updates (${kinds[kind].fk}, updated_by, action, status, note) VALUES ($1,$2,'status',$3,$4)`,
      [id, user.id, status, note]);
    await audit(q, user.id, 'case_status', `${c.case_code}: ${c.status} > ${status}`);
  });
}

/**
 * After "resolved", the worker says whether it really is. "No" reopens the case.
 * An NGO worker may answer for someone without a phone, but the worker can still overrule that answer.
 */
export async function answerCase(q, user, kind, id, solved, note) {
  const c = await findCase(q, user, kind, id);
  if (c.status !== 'resolved') throw new HttpError(409, 'bad_transition');
  if (c.worker_answer && !(user.role === 'worker' && c.answered_role === 'ngo')) throw new HttpError(409, 'already_answered');
  const status = solved ? 'resolved' : 'under_review';
  await q(`UPDATE ${kinds[kind].table} SET worker_answer = $2, answered_by = $3, status = $4${solved ? '' : ', closed_at = NULL'} WHERE id = $1`,
    [id, solved ? 'yes' : 'no', user.id, status]);
  await q(`INSERT INTO case_updates (${kinds[kind].fk}, updated_by, action, status, note) VALUES ($1,$2,$3,$4,$5)`,
    [id, user.id, solved ? 'answer_yes' : 'answer_no', status, note]);
  await audit(q, user.id, solved ? 'answer_yes' : 'answer_no', c.case_code);
}

export async function addNote(user, kind, id, note, feedback) {
  return tx(async (q) => {
    const c = await findCase(q, user, kind, id);
    const action = feedback && user.role !== 'admin' ? 'feedback' : 'note';
    await q(`INSERT INTO case_updates (${kinds[kind].fk}, updated_by, action, note) VALUES ($1,$2,$3,$4)`,
      [id, user.id, action, note]);
    await audit(q, user.id, `case_${action}`, c.case_code);
  });
}

export async function getVoice(user, kind, id) {
  const c = await findCase(query, user, kind, id);
  const { rows } = await query(`SELECT mime, data FROM attachments WHERE ${kinds[kind].fk} = $1`, [id]);
  if (!rows[0]) throw new HttpError(404, 'not_found');
  // A voice can identify someone, so the admin listening to it is recorded like seeing a name.
  if (user.role === 'admin') await audit(query, user.id, 'voice_played', c.case_code);
  return rows[0];
}

export async function assign(user, kind, id, ngoId) {
  return tx(async (q) => {
    const c = await findCase(q, user, kind, id);
    const { rows } = await q(`SELECT name FROM users WHERE id = $1 AND role = 'ngo' AND active`, [ngoId]);
    if (!rows[0]) throw new HttpError(422, 'ngo_not_found');
    await q(`UPDATE ${kinds[kind].table} SET assigned_to = $2 WHERE id = $1`, [id, ngoId]);
    await q(`INSERT INTO case_updates (${kinds[kind].fk}, updated_by, action, note) VALUES ($1,$2,'assigned',$3)`,
      [id, user.id, rows[0].name]);
    await audit(q, user.id, 'case_assigned', `${c.case_code}: ${rows[0].name}`);
  });
}
