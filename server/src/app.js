import { existsSync } from 'node:fs';
import { join } from 'node:path';
import express from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { query } from './db.js';
import { clientDist, demoMode, production } from './config.js';
import { login, requireUser, allow, publicUser } from './auth.js';
import { applyBatch } from './sync.js';
import * as cases from './cases.js';
import * as admin from './admin.js';
import { addRate, listRates } from './rates.js';
import { demoAccounts } from './seed.js';
import { HttpError } from './errors.js';

const body = (schema, req) => {
  const r = schema.safeParse(req.body);
  if (!r.success) throw new HttpError(400, 'invalid', r.error.issues[0]?.path.join('.'));
  return r.data;
};
const uuidParam = (value) => {
  if (!z.guid().safeParse(value).success) throw new HttpError(404, 'not_found');
  return value;
};
const note = z.string().trim().max(3000);

export function createApp() {
  const app = express();
  if (production) app.set('trust proxy', 1);
  app.use(helmet({ contentSecurityPolicy: { directives: { upgradeInsecureRequests: null, 'media-src': ["'self'", 'blob:', 'data:'] } } }));
  app.use(express.json({ limit: '12mb' }));

  const api = express.Router();
  api.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

  api.get('/health', async (_req, res) => { await query('SELECT 1'); res.json({ ok: true }); });
  api.get('/config', (_req, res) => res.json({ demo: demoMode, accounts: demoMode ? demoAccounts : [] }));

  const slowDown = (options) => rateLimit({ windowMs: 10 * 60_000, skipSuccessfulRequests: true,
    handler: () => { throw new HttpError(429, 'too_many'); }, ...options });
  // A worker's PIN is short, so guesses are counted per account as well as per address.
  api.post('/auth/login', slowDown({ limit: 60 }),
    slowDown({ limit: 8, keyGenerator: (req) => String(req.body?.login_id).trim().toLowerCase() }),
  async (req, res) => {
    const { login_id, password } = body(z.object({ login_id: z.string().max(200), password: z.string().max(200) }), req);
    res.json(await login(login_id, password));
  });

  api.use(requireUser);
  api.get('/me', async (req, res) => res.json(await publicUser(req.user)));

  // Tea worker and NGO worker: what they record, and what their device keeps for offline use
  api.post('/sync', allow('worker', 'ngo'), async (req, res) => res.json({ results: await applyBatch(req.user, req.body?.items) }));
  api.get('/my/data', allow('worker', 'ngo'), async (req, res) => {
    const me = req.user;
    const own = me.role === 'worker' ? ['w.id = $1', [me.worker_id]] : ['w.created_by = $1', [me.id]];
    const [gardens, workers, wages, list, facilities, rates] = await Promise.all([
      query('SELECT id, name, name_en, district, district_en FROM tea_gardens ORDER BY name_en'),
      query(`SELECT id, worker_code, name, phone, garden_id, consent_status, created_at,
        EXISTS (SELECT 1 FROM users u WHERE u.worker_id = w.id) AS has_card FROM workers w WHERE ${own[0]} ORDER BY created_at DESC`, own[1]),
      query(`SELECT r.id, r.worker_id, r.work_date::text, r.work_type, r.kg::float8, r.task, r.expected_amount::float8,
        r.received_amount::float8, r.difference::float8, r.payment_date::text, r.note, u.role = 'ngo' AS by_ngo, u.name AS recorded_by,
        s.daily_wage::float8, s.target_kg::float8, s.extra_rate::float8
        FROM wage_records r JOIN workers w ON w.id = r.worker_id JOIN users u ON u.id = r.created_by
        LEFT JOIN wage_rates s ON s.id = r.rate_id
        WHERE ${own[0]} ORDER BY r.work_date DESC, r.created_at DESC`, own[1]),
      cases.listCases(me),
      query('SELECT id, garden_id, type, name, name_en, detail, detail_en FROM facilities ORDER BY name_en'),
      listRates(),
    ]);
    res.json({ gardens: gardens.rows, workers: workers.rows, wages: wages.rows, cases: list, facilities: facilities.rows, rates });
  });

  // Cases: each role only reaches the cases it is allowed to see
  api.get('/cases', async (req, res) => res.json(await cases.listCases(req.user)));
  api.get('/cases/:kind/:id', async (req, res) => res.json(await cases.getCase(req.user, req.params.kind, req.params.id)));
  api.get('/cases/:kind/:id/voice', async (req, res) => {
    const v = await cases.getVoice(req.user, req.params.kind, req.params.id);
    res.type(v.mime).send(Buffer.from(v.data));
  });
  api.post('/cases/:kind/:id/status', allow('admin'), async (req, res) => {
    const b = body(z.object({ status: z.enum(Object.keys(cases.transitions)), note: note.default('') }), req);
    await cases.changeStatus(req.user, req.params.kind, req.params.id, b.status, b.note || null);
    res.json({ ok: true });
  });
  api.post('/cases/:kind/:id/notes', allow('worker', 'ngo', 'admin'), async (req, res) => {
    const b = body(z.object({ note: note.min(2), feedback: z.boolean().default(false) }), req);
    await cases.addNote(req.user, req.params.kind, req.params.id, b.note, b.feedback);
    res.json({ ok: true });
  });
  api.post('/cases/:kind/:id/assign', allow('admin'), async (req, res) => {
    await cases.assign(req.user, req.params.kind, req.params.id, body(z.object({ ngo_id: z.guid() }), req).ngo_id);
    res.json({ ok: true });
  });

  // Admin
  const adminApi = express.Router();
  adminApi.use(allow('admin'));
  adminApi.get('/dashboard', async (_req, res) => res.json(await admin.dashboard()));
  adminApi.get('/workers', async (_req, res) => res.json(await admin.listWorkers()));
  adminApi.post('/workers/:id/identity', async (req, res) => {
    const { reason } = body(z.object({ reason: z.string().trim().min(5).max(300) }), req);
    res.json(await admin.revealWorker(req.user, uuidParam(req.params.id), reason));
  });
  adminApi.get('/wages', async (_req, res) => res.json(await admin.listWages()));
  adminApi.get('/rates', async (_req, res) => res.json(await listRates()));
  adminApi.post('/rates', async (req, res) => {
    const amount = (max) => z.coerce.number().max(max).multipleOf(0.01);
    await addRate(req.user, body(z.object({
      garden_id: z.guid().nullish(), daily_wage: amount(100_000).positive(), target_kg: amount(500).positive(),
      extra_rate: amount(10_000).min(0), effective_from: z.iso.date(),
    }), req));
    res.status(201).json({ ok: true });
  });
  adminApi.get('/gardens', async (_req, res) => res.json((await query('SELECT id, name, name_en FROM tea_gardens ORDER BY name_en')).rows));
  adminApi.get('/audit', async (_req, res) => res.json(await admin.listAudit()));
  adminApi.get('/users', async (_req, res) => res.json(await admin.listUsers()));
  adminApi.post('/users', async (req, res) => {
    await admin.createUser(req.user, body(z.object({
      name: z.string().trim().min(2).max(120), login_id: z.email().max(200), password: z.string().min(8).max(72),
      role: z.enum(['ngo', 'admin']),
    }), req));
    res.status(201).json({ ok: true });
  });
  adminApi.patch('/users/:id', async (req, res) => {
    await admin.setActive(req.user, uuidParam(req.params.id), body(z.object({ active: z.boolean() }), req).active);
    res.json({ ok: true });
  });
  api.use('/admin', adminApi);
  api.use(() => { throw new HttpError(404, 'not_found'); });

  app.use('/api', api);

  if (existsSync(clientDist)) {
    app.use(express.static(clientDist, {
      setHeaders: (res, path) => res.set('Cache-Control',
        /[\\/]assets[\\/]/.test(path) ? 'public, max-age=31536000, immutable' : 'no-cache'),
    }));
    app.get('/{*path}', (_req, res) => res.sendFile(join(clientDist, 'index.html')));
  }

  app.use((err, _req, res, _next) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.code, detail: err.message });
    if (err.type === 'entity.parse.failed' || err.type === 'entity.too.large') return res.status(400).json({ error: 'invalid' });
    console.error(err);
    res.status(500).json({ error: 'server' });
  });
  return app;
}
