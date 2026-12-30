import { randomInt, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { tx } from './db.js';
import { audit } from './auth.js';
import { answerCase } from './cases.js';
import { expectedPay } from '../../shared/wage.js';
import { rateFor } from './rates.js';
import { HttpError } from './errors.js';

/**
 * Everything a tea worker or NGO worker records arrives here, whether they were online or not.
 * One route means one set of rules: validation, consent, ownership and duplicate checks.
 */
const text = (max) => z.string().trim().max(max);
const optional = (max) => text(max).nullish().transform((v) => v || null);
const uuid = z.guid();
const day = z.iso.date();
const optionalDay = day.nullish().or(z.literal('')).transform((v) => v || null);
const money = z.coerce.number().min(0).max(99_999_999).multipleOf(0.01);
const priority = z.enum(['normal', 'high', 'urgent']);
// A voice message, at most about a minute long.
const audio = z.object({ mime: z.string().regex(/^audio\/(webm|mp4|ogg)/).max(60), data: z.base64().max(1_400_000) }).nullish();
const told = (p) => p.description.length >= 5 || !!p.audio;
const caseCode = z.string().regex(/^CS-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{3}$/);

export const complaintCategories = ['wage', 'workplace_safety', 'healthcare', 'housing', 'treatment', 'other'];
export const welfareCategories = ['medical', 'medicine', 'facility', 'water', 'sanitation', 'housing', 'other'];

const payloads = {
  worker: z.object({
    name: text(120).min(1), phone: optional(20), garden_id: uuid, consent: z.literal(true),
  }),
  worker_update: z.object({ worker_id: uuid, name: text(120).min(1), phone: optional(20) }),
  worker_pin: z.object({ worker_id: uuid, pin: z.string().regex(/^\d{6}$/) }),
  consent_withdraw: z.object({ worker_id: uuid }),
  wage: z.object({
    worker_id: uuid, work_date: day, work_type: z.enum(['plucking', 'other']), kg: z.coerce.number().positive().max(500).multipleOf(0.01).nullish(),
    task: optional(200), expected_amount: money.nullish(), received_amount: money, payment_date: optionalDay, note: optional(1000),
  }),
  case_answer: z.object({ kind: z.enum(['complaint', 'welfare']), case_id: uuid, solved: z.boolean(), note: optional(1000) }),
  complaint: z.object({
    case_code: caseCode, anonymous: z.boolean(), worker_id: uuid.nullish(), garden_id: uuid.nullish(),
    wage_record_id: uuid.nullish(), category: z.enum(complaintCategories),
    description: text(3000), audio, priority, admin_only: z.boolean().default(false),
  }).refine(told, { path: ['description'] }),
  welfare: z.object({
    case_code: caseCode, worker_id: uuid.nullish(), garden_id: uuid.nullish(),
    category: z.enum(welfareCategories), description: text(3000), audio, priority, admin_only: z.boolean().default(false),
  }).refine(told, { path: ['description'] }),
};

/** What each role may record. */
const mayRecord = {
  ngo: Object.keys(payloads),
  worker: ['wage', 'complaint', 'welfare', 'case_answer', 'consent_withdraw'],
};

const envelope = z.object({
  client_id: uuid,
  type: z.enum(Object.keys(payloads)),
  recorded_at: z.iso.datetime(),
  payload: z.unknown(),
});

const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const pick = (n) => Array.from({ length: n }, () => alphabet[randomInt(alphabet.length)]).join('');

/** The slip may already be in the worker's hand, so keep its code unless it is truly taken. */
async function freeCaseCode(q, wanted) {
  let code = wanted;
  for (;;) {
    const { rows } = await q(
      'SELECT 1 FROM complaints WHERE case_code = $1 UNION ALL SELECT 1 FROM welfare_reports WHERE case_code = $1', [code]);
    if (!rows.length) return code;
    code = `CS-${pick(4)}-${pick(3)}`;
  }
}

async function ownWorker(q, user, workerId) {
  // A tea worker can only write about themselves; an NGO worker, about people they registered.
  const { rows } = user.role === 'worker'
    ? await q('SELECT * FROM workers WHERE id = $1 AND id = $2', [workerId, user.worker_id])
    : await q('SELECT * FROM workers WHERE id = $1 AND created_by = $2', [workerId, user.id]);
  if (!rows[0]) throw new HttpError(422, 'worker_not_found');
  if (rows[0].consent_status !== 'given') throw new HttpError(422, 'consent_withdrawn');
  return rows[0];
}

async function gardenExists(q, id) {
  const { rows } = await q('SELECT 1 FROM tea_gardens WHERE id = $1', [id ?? null]);
  if (!rows.length) throw new HttpError(422, 'garden_not_found');
}

async function keepVoice(q, column, id, audioIn) {
  if (!audioIn) return;
  await q(`INSERT INTO attachments (${column}, evidence_type, mime, data) VALUES ($1, 'voice', $2, $3)`,
    [id, audioIn.mime, Buffer.from(audioIn.data, 'base64')]);
}

/** Who follows up: the NGO worker who took the case, or who registered the worker, unless told otherwise. */
const followUp = (user, worker, p) => (p.admin_only ? null : user.role === 'ngo' ? user.id : worker.created_by);

const handlers = {
  async worker(q, user, id, p, at) {
    await gardenExists(q, p.garden_id);
    await q(`INSERT INTO workers (id, worker_code, name, phone, garden_id, consent_status, consent_at, created_by)
      VALUES ($1, $2, $3, $4, $5, 'given', $6, $7)`,
    [id, `W-${id.slice(0, 8).toUpperCase()}`, p.name, p.phone, p.garden_id, at, user.id]);
    await audit(q, user.id, 'worker_registered', `W-${id.slice(0, 8).toUpperCase()}`);
  },

  async worker_update(q, user, _id, p) {
    const w = await ownWorker(q, user, p.worker_id);
    await q('UPDATE workers SET name = $2, phone = $3 WHERE id = $1', [w.id, p.name, p.phone]);
    await audit(q, user.id, 'worker_updated', w.worker_code);
  },

  async worker_pin(q, user, _id, p) {
    const w = await ownWorker(q, user, p.worker_id);
    const hash = await bcrypt.hash(p.pin, 10);
    await q(`INSERT INTO users (id, name, login_id, password_hash, role, worker_id) VALUES ($1,$2,$3,$4,'worker',$5)
      ON CONFLICT (worker_id) DO UPDATE SET password_hash = EXCLUDED.password_hash`,
    [randomUUID(), w.worker_code, w.worker_code.toLowerCase(), hash, w.id]);
    await audit(q, user.id, 'worker_card', w.worker_code);
  },

  async consent_withdraw(q, user, _id, p) {
    const w = await ownWorker(q, user, p.worker_id);
    await q(`UPDATE workers SET name = NULL, phone = NULL, consent_status = 'withdrawn' WHERE id = $1`, [w.id]);
    await audit(q, user.id, 'consent_withdrawn', w.worker_code);
  },

  async wage(q, user, id, p, at) {
    const w = await ownWorker(q, user, p.worker_id);
    if (p.work_date > new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' })) throw new HttpError(422, 'future_date');
    let expected = p.expected_amount, rate = null;
    if (p.work_type === 'plucking') {
      if (!p.kg) throw new HttpError(422, 'invalid');
      const { rows } = await q(`SELECT 1 FROM wage_records WHERE worker_id = $1 AND work_date = $2 AND work_type = 'plucking'`, [w.id, p.work_date]);
      if (rows.length) throw new HttpError(422, 'day_exists');
      // The server's sum counts, whatever the device worked out. With no rate for that day, the typed amount stands.
      rate = await rateFor(q, w.garden_id, p.work_date);
      if (rate) expected = expectedPay(rate, p.kg);
    }
    if (expected == null) throw new HttpError(422, 'no_rate');
    await q(`INSERT INTO wage_records (id, worker_id, work_date, work_type, kg, rate_id, task, expected_amount, received_amount,
      payment_date, note, created_by, recorded_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
    [id, w.id, p.work_date, p.work_type, p.work_type === 'plucking' ? p.kg : null, rate?.id ?? null, p.task, expected, p.received_amount,
      p.payment_date, p.note, user.id, at]);
    await audit(q, user.id, 'wage_recorded', w.worker_code);
  },

  async case_answer(q, user, _id, p) {
    await answerCase(q, user, p.kind, p.case_id, p.solved, p.note);
  },

  async complaint(q, user, id, p, at) {
    if (p.anonymous && (user.role === 'worker' || p.audio)) throw new HttpError(422, 'not_anonymous');
    // Anonymous: drop the identity here too, whatever the device sent.
    const worker = !p.anonymous && p.worker_id ? await ownWorker(q, user, p.worker_id) : null;
    if (!p.anonymous && !worker) throw new HttpError(422, 'worker_not_found');
    const gardenId = worker ? worker.garden_id : p.garden_id;
    await gardenExists(q, gardenId);
    let wageId = null;
    if (worker && p.wage_record_id) {
      const { rows } = await q('SELECT id FROM wage_records WHERE id = $1 AND worker_id = $2', [p.wage_record_id, worker.id]);
      if (!rows[0]) throw new HttpError(422, 'wage_not_found');
      wageId = rows[0].id;
    }
    const code = await freeCaseCode(q, p.case_code);
    await q(`INSERT INTO complaints (id, case_code, worker_id, garden_id, wage_record_id, anonymous, category,
      description, priority, created_by, recorded_at, assigned_to) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
    [id, code, worker?.id ?? null, gardenId, wageId, p.anonymous, p.category, p.description, p.priority, user.id, at, followUp(user, worker, p)]);
    await keepVoice(q, 'complaint_id', id, p.audio);
    await q(`INSERT INTO case_updates (complaint_id, updated_by, action, status) VALUES ($1, $2, 'status', 'submitted')`, [id, user.id]);
    await audit(q, user.id, 'complaint_submitted', code);
    return code;
  },

  async welfare(q, user, id, p, at) {
    const worker = p.worker_id || user.role === 'worker' ? await ownWorker(q, user, p.worker_id ?? user.worker_id) : null;
    const gardenId = worker ? worker.garden_id : p.garden_id;
    await gardenExists(q, gardenId);
    const code = await freeCaseCode(q, p.case_code);
    await q(`INSERT INTO welfare_reports (id, case_code, worker_id, garden_id, category, description, priority,
      created_by, recorded_at, assigned_to) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [id, code, worker?.id ?? null, gardenId, p.category, p.description, p.priority, user.id, at, followUp(user, worker, p)]);
    await keepVoice(q, 'welfare_report_id', id, p.audio);
    await q(`INSERT INTO case_updates (welfare_report_id, updated_by, action, status) VALUES ($1, $2, 'status', 'submitted')`, [id, user.id]);
    await audit(q, user.id, 'welfare_submitted', code);
    return code;
  },
};

async function applyOne(user, raw) {
  const item = envelope.safeParse(raw);
  if (!item.success) return { client_id: raw?.client_id ?? null, status: 'rejected', error: 'invalid' };
  const { client_id, type, recorded_at } = item.data;
  if (!mayRecord[user.role]?.includes(type)) return { client_id, status: 'rejected', error: 'not_allowed' };
  const payload = payloads[type].safeParse(item.data.payload);
  if (!payload.success) {
    return { client_id, status: 'rejected', error: 'invalid', field: payload.error.issues[0]?.path.join('.') };
  }
  try {
    return await tx(async (q) => {
      // Claiming the client ID and saving the record commit together, so a retry can never save twice.
      const claim = await q(
        'INSERT INTO sync_records (client_record_id, user_id, type) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING RETURNING 1',
        [client_id, user.id, type]);
      if (!claim.rows.length) {
        const { rows } = await q('SELECT user_id, case_code FROM sync_records WHERE client_record_id = $1', [client_id]);
        if (rows[0]?.user_id !== user.id) throw new HttpError(409, 'id_conflict');
        return { client_id, status: 'duplicate', case_code: rows[0].case_code };
      }
      // A device clock can be wrong; never accept a time in the future.
      const at = new Date(Math.min(Date.parse(recorded_at), Date.now())).toISOString();
      const code = (await handlers[type](q, user, client_id, payload.data, at)) ?? null;
      if (code) await q('UPDATE sync_records SET case_code = $2 WHERE client_record_id = $1', [client_id, code]);
      return { client_id, status: 'synced', case_code: code };
    });
  } catch (e) {
    if (e instanceof HttpError) return { client_id, status: 'rejected', error: e.code };
    console.error('Sync failed for one record:', e.message);
    return { client_id, status: 'retry', error: 'server' };
  }
}

export async function applyBatch(user, items) {
  if (!Array.isArray(items) || items.length > 100) throw new HttpError(400, 'invalid');
  const results = [];
  // In order: a wage record may depend on a worker registered just before it.
  for (const item of items) results.push(await applyOne(user, item));
  return results;
}
