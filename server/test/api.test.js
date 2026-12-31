import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';

// Set TEST_DATABASE_URL to run the same tests on a real PostgreSQL server. It will be wiped.
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || '';
process.env.PGLITE_MEMORY = 'true';
process.env.JWT_SECRET = 'test-only';
const { migrate, dropAll, query, close } = await import('../src/db.js');
const { seedDemo } = await import('../src/seed.js');
const { createApp } = await import('../src/app.js');

let base, server, rep, worker, admin, gardens;
const call = async (who, method, path, data) => {
  const res = await fetch(base + path, { method,
    headers: { 'Content-Type': 'application/json', ...(who ? { Authorization: `Bearer ${who}` } : {}) },
    body: data ? JSON.stringify(data) : undefined });
  return { status: res.status, body: await res.json() };
};
const signIn = async (login_id, password = 'cha-demo-2026') => (await call(null, 'POST', '/auth/login', { login_id, password })).body.token;
const item = (type, payload, client_id = randomUUID()) => ({ client_id, type, recorded_at: new Date().toISOString(), payload });
const sync = async (items, who = rep) => (await call(who, 'POST', '/sync', { items })).body.results;
let n = 0;
const code = () => `CS-TEST-${'23456789ABCDEFGHJKLMNPQRSTUVWXYZ'[n++]}22`;

before(async () => {
  await dropAll(); await migrate(); await seedDemo();
  server = createApp().listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://localhost:${server.address().port}/api`;
  [rep, worker, admin] = await Promise.all([signIn('ngo@demo.cha'), signIn('W-CAFE2026', '202612'), signIn('admin@demo.cha')]);
  gardens = (await call(rep, 'GET', '/my/data')).body.gardens;
});
after(async () => { server.close(); await close(); });

test('wrong password and missing token are refused', async () => {
  assert.equal((await call(null, 'POST', '/auth/login', { login_id: 'ngo@demo.cha', password: 'x' })).status, 401);
  assert.equal((await call(null, 'GET', '/cases')).status, 401);
});

test('the full story: worker, wage gap, complaint, assignment, review, dashboard', async () => {
  const w = item('worker', { name: 'রহিমা বেগম', garden_id: gardens[0].id, consent: true });
  const wage = item('wage', { worker_id: w.client_id, work_date: '2026-12-20', work_type: 'plucking', kg: 25, expected_amount: 9999, received_amount: 150 });
  const c = item('complaint', { case_code: code(), anonymous: false, worker_id: w.client_id, wage_record_id: wage.client_id,
    category: 'wage', description: 'মজুরি কম পেয়েছেন', priority: 'high' });
  const results = await sync([w, wage, c]);
  assert.deepEqual(results.map((r) => r.status), ['synced', 'synced', 'synced']);

  const data = (await call(rep, 'GET', '/my/data')).body;
  assert.equal(data.wages.find((x) => x.id === wage.client_id).difference, 47);

  const path = `/cases/complaint/${c.client_id}`;
  assert.equal((await call(worker, 'GET', path)).status, 404, 'another worker cannot open it');
  assert.equal((await call(rep, 'POST', `${path}/status`, { status: 'under_review' })).status, 403, 'whoever filed it cannot review it');
  const before = (await call(admin, 'GET', '/admin/dashboard')).body.status.under_review || 0;
  assert.equal((await call(admin, 'POST', `${path}/status`, { status: 'verified', note: 'skip' })).status, 409, 'cannot skip review');
  assert.equal((await call(admin, 'POST', `${path}/status`, { status: 'under_review' })).status, 200);
  assert.equal((await call(admin, 'POST', `${path}/status`, { status: 'verified' })).status, 400, 'a reason is needed');
  assert.equal((await call(admin, 'GET', '/admin/dashboard')).body.status.under_review, before + 1);

  const seen = (await call(rep, 'GET', path)).body;
  assert.equal(seen.status, 'under_review');
  assert.equal(seen.wage.difference, 47);
  assert.equal(seen.updates.at(-1).by_role, 'admin');
  assert.equal((await call(admin, 'GET', path)).body.worker, null, 'admin does not get the name');
});

test('pay is worked out from the rate: proportion below target, extra above it, by hand for other work', async () => {
  const { expectedPay } = await import('../../shared/wage.js');
  const rate = { daily_wage: 187, target_kg: 23, extra_rate: 5 };
  assert.deepEqual([20, 23, 25.5].map((kg) => expectedPay(rate, kg)), [162.61, 187, 199.5]);

  const w = item('worker', { name: 'হিসাব', garden_id: gardens[0].id, consent: true });
  const day = (work_date, more) => item('wage', { worker_id: w.client_id, work_date, work_type: 'plucking', kg: 20, received_amount: 162, ...more });
  const r = await sync([w, day('2026-12-02'), day('2026-12-02', { kg: 30 }), day('2025-12-31'), day('2025-12-30', { expected_amount: 170 }),
    day('2999-01-01'), day('2026-12-02', { work_type: 'other', kg: null, task: 'নিড়ানি', expected_amount: 187, received_amount: 187 })]);
  assert.deepEqual(r.map((x) => x.error || x.status), ['synced', 'synced', 'day_exists', 'no_rate', 'synced', 'future_date', 'synced']);
  const mine = async () => (await call(rep, 'GET', '/my/data')).body.wages.filter((x) => x.worker_id === w.client_id);
  assert.deepEqual((await mine()).map((x) => x.expected_amount).sort(), [162.61, 170, 187]);

  // A new rate counts from its own date, one garden's rate wins over the general one, and old sums stay.
  const set = (more) => call(admin, 'POST', '/admin/rates', { daily_wage: 196.8, target_kg: 23, extra_rate: 5, effective_from: '2026-12-10', ...more });
  assert.equal((await call(rep, 'POST', '/admin/rates', {})).status, 403);
  assert.equal((await set({ target_kg: 0 })).status, 400);
  assert.equal((await set({ garden_id: gardens[0].id })).status, 201);
  assert.equal((await set({ daily_wage: 300, effective_from: '2026-12-11' })).status, 201);
  await sync([day('2026-12-09', { kg: 23 }), day('2026-12-12', { kg: 23 })]);
  assert.deepEqual((await mine()).filter((x) => x.kg === 23).map((x) => x.expected_amount), [196.8, 187]);
  assert.equal((await mine()).find((x) => x.work_date === '2026-12-02' && x.kg).expected_amount, 162.61);
});

test('five workers short in one garden and month raise an alert, four do not, and no one is named', async () => {
  const garden = gardens.find((g) => g.district_en === 'Chattogram');
  const alert = async () => (await call(admin, 'GET', '/admin/dashboard')).body.joint.filter((j) => j.name === garden.name);
  const add = async (received) => {
    const w = item('worker', { name: 'গোপন নাম', garden_id: garden.id, consent: true });
    const day = (d) => item('wage', { worker_id: w.client_id, work_date: d, work_type: 'other', expected_amount: 187, received_amount: received });
    await sync([w, day('2026-06-03'), day('2026-06-04')]);
  };
  for (let i = 0; i < 4; i++) await add(180);
  await add(186.5); // rounding, not a shortfall
  assert.deepEqual(await alert(), []);
  await add(177);
  assert.deepEqual(await alert(), [{ name: garden.name, name_en: garden.name_en, month: '2026-06', workers: 5, total: 76 }]);
});

test('the worker says whether a solved case is really solved', async () => {
  const c = item('welfare', { case_code: code(), worker_id: 'cafe2026-0000-4000-8000-000000000001', category: 'water', description: 'নলকূপ নষ্ট', priority: 'normal' });
  await sync([c]);
  const path = `/cases/welfare/${c.client_id}`;
  const status = async (s) => assert.equal((await call(admin, 'POST', `${path}/status`, { status: s, note: 'কারণ' })).status, 200);
  const answer = async (who, solved) => { const [r] = await sync([item('case_answer', { kind: 'welfare', case_id: c.client_id, solved })], who); return r.error || r.status; };
  assert.equal(await answer(worker, true), 'bad_transition', 'not before it is resolved');
  for (const s of ['under_review', 'verified', 'action_taken', 'resolved']) await status(s);
  assert.equal(await answer(rep, true), 'synced', 'an NGO worker can answer for the worker');
  assert.equal(await answer(rep, false), 'already_answered');
  assert.equal(await answer(worker, false), 'synced', 'the worker can overrule that');
  let seen = (await call(admin, 'GET', path)).body;
  assert.equal(seen.status, 'under_review');
  assert.equal(seen.closed_at, null);
  assert.deepEqual([seen.worker_answer, seen.updates.at(-1).action], ['no', 'answer_no']);
  for (const s of ['verified', 'action_taken', 'resolved']) await status(s);
  assert.equal((await call(worker, 'GET', path)).body.worker_answer, null, 'asked again after the second fix');
  assert.equal(await answer(worker, true), 'synced');
  assert.equal(await answer(worker, false), 'already_answered');
});

test('a new case left unopened too long is counted as late, sooner when it is urgent', async () => {
  const count = async () => (await call(admin, 'GET', '/admin/dashboard')).body.overdue;
  const before = await count();
  const add = async (priority, daysOld) => {
    const c = item('welfare', { case_code: code(), garden_id: gardens[0].id, category: 'water', description: 'নলকূপ নষ্ট', priority });
    await sync([c]);
    await query(`UPDATE welfare_reports SET created_at = now() - $2 * interval '1 day' WHERE id = $1`, [c.client_id, daysOld]);
    return `/cases/welfare/${c.client_id}`;
  };
  await add('normal', 2.9);
  await add('urgent', 0.9);
  assert.equal(await count(), before, 'still within the limit');
  const late = await add('normal', 3.1);
  await add('urgent', 1.1);
  assert.equal(await count(), before + 2);
  await call(admin, 'POST', `${late}/status`, { status: 'under_review' });
  assert.equal(await count(), before + 1, 'opening it clears the alert');
});

test('a complaint letter states only days that were really short, with exact totals', async () => {
  const { letterFacts } = await import('../../shared/letter.js');
  const { wages } = (await call(worker, 'GET', '/my/data')).body;
  const month = wages[0].work_date.slice(0, 7);
  const facts = letterFacts(wages.filter((w) => w.work_date.startsWith(month)));
  assert.deepEqual([facts.days.length, facts.due, facts.received, facts.short], [2, 374, 94, 280]);
  assert.ok(facts.days[0].work_date < facts.days[1].work_date, 'oldest first');
  const rounding = { work_date: '2026-12-01', expected_amount: 162.61, received_amount: 162, difference: 0.61 };
  const odd = { work_date: '2026-12-02', expected_amount: 162.61, received_amount: 120.1, difference: 42.51 };
  assert.deepEqual(letterFacts([rounding]).days, []);
  assert.equal(letterFacts([odd, { ...odd, work_date: '2026-12-03' }, rounding]).short, 85.02);
});

test('reading aloud: amounts become the right recorded pieces, and every piece exists', async () => {
  const { amountClips, monthClips, letterClips, caseClips, reportClips, helplineClips, heardKgClips, heardTakaClips } = await import('../../shared/voice.js');
  const { complaintCategories, welfareCategories, statuses } = await import('../../client/src/lib/labels.js');
  const { clips } = JSON.parse(readFileSync(new URL('../../client/src/voice/bn.json', import.meta.url)));
  assert.deepEqual(amountClips(1108.48), ['1k', '100', '8t', '48p']);
  assert.deepEqual([amountClips(280), amountClips(500), amountClips(2000)], [['200', '80t'], ['500t'], ['2k', 'taka']]);
  assert.deepEqual([amountClips(99999.99), amountClips(100000)], [['99k', '900', '99t', '99p'], ['overLakh']]);
  assert.deepEqual([amountClips(0), amountClips(0.5), amountClips(0.1 + 0.2)], [['0t'], ['50p'], ['30p']]);
  assert.deepEqual([heardKgClips(20), heardKgClips(120.5), heardKgClips(1.5)], [['youPicked', '20kg', 0.4, 'ifWrong'], ['youPicked', 'half', '100', '20kg', 0.4, 'ifWrong'], ['youPicked', '1.5kg', 0.4, 'ifWrong']]);
  assert.deepEqual(heardKgClips(20.25), ['ifWrong'], 'a number that was not recorded is not said wrongly');
  const said = [...reportClips, ...helplineClips, ...amountClips(100000), ...heardTakaClips(120, 42.61), ...heardKgClips(1.5), ...heardKgClips(2.5), ...heardKgClips(20.5), 'sayKg', 'sayTaka', 'notHeard', 'noNet'];
  for (let kg = 1; kg <= 500; kg++) said.push(...heardKgClips(kg));
  for (let taka = 0; taka < 1100; taka++) said.push(...amountClips(taka));
  for (let n = 0; n < 100; n++) said.push(...amountClips(n * 1000 + n + n / 100));
  for (let m = 1; m <= 12; m++) said.push(...monthClips({ month: `2026-${`${m}`.padStart(2, '0')}`, expected: 9, received: 9, short: 0 }));
  for (let days = 1; days <= 31; days++) said.push(...letterClips({ month: `2026-${`${(days % 12) + 1}`.padStart(2, '0')}`, days, due: 374, received: 94, short: 280, named: days % 2 }));
  for (const category of Object.keys({ ...complaintCategories, ...welfareCategories })) for (const status of Object.keys(statuses)) said.push(...caseClips({ category, status }, true));
  said.push(...monthClips({ month: null, expected: 9, received: 1, short: 8 }), ...caseClips({ category: 'wage', status: 'resolved', worker_answer: 'yes', answered_role: 'worker' }));
  assert.deepEqual([...new Set(said)].filter((c) => typeof c !== 'number' && !clips[c]), []);
  assert.deepEqual(Object.keys(clips).filter((c) => !said.includes(c)), [], 'nothing recorded for no use');
  assert.ok(!caseClips({ category: 'wage', status: 'resolved' }, false).includes('askYes'), 'no talk of buttons that are not on the screen');
});

test('spoken numbers: every Bengali number is read, and anything unclear is refused', async () => {
  const { spokenNumber } = await import('../../shared/spokenNumber.js');
  const cases = {
    kg: { '২০ কেজি': 20, 'বিশ': 20, 'কুড়ি কেজি': 20, 'আজ আমি বিশ কেজি পাতা তুলেছি': 20, 'সাড়ে বিশ কেজি': 20.5, '২০.৫ কেজি': 20.5, 'বিশ দশমিক পাঁচ কেজি': 20.5, 'দেড় কেজি': 1.5, 'পৌনে দুই কেজি': 1.75,
      'বিশ কেজি পাঁচশো গ্রাম': 20.5, 'ষোল কেজি': 16, 'উনত্রিশ': 29, 'বিশ কেজি একশো বিশ টাকা': 20, 'একশো বিশ টাকা': null, 'বিশ পঁচিশ': null, 'ছয়শো কেজি': null, 'জানি না': null, '': null },
    taka: { '১২০টাকা': 120, 'একশো বিশ টাকা': 120, 'একশ কুড়ি': 120, 'দেড়শ টাকা': 150, 'আড়াইশো টাকা': 250, 'সাড়ে তিনশো টাকা': 350, '1,108 টাকা': 1108, 'এক হাজার একশো আট টাকা আটচল্লিশ পয়সা': 1108.48,
      'সাড়ে পাঁচ হাজার টাকা': 5500, 'শূন্য টাকা': 0, 'এক দুই শূন্য': null, 'এক লাখ টাকা': null },
  };
  for (const [unit, list] of Object.entries(cases)) for (const [said, n] of Object.entries(list)) assert.equal(spokenNumber(said, unit), n, `${said} (${unit})`);
  assert.equal(spokenNumber(['গরু', 'বিশ কেজি'], 'kg'), 20, 'a later guess is used when the first is not a number');
});

test('sample wages look like real ones: six days come to about 1,100 taka', async () => {
  const { wages } = (await call(worker, 'GET', '/my/data')).body;
  const rows = wages.filter((x) => x.work_date.slice(0, 7) === wages[0].work_date.slice(0, 7));
  const sum = (k) => rows.reduce((n, x) => n + x[k], 0);
  assert.equal(rows.length, 6);
  assert.ok(Math.abs(sum('expected_amount') - 1100) < 25, `${sum('expected_amount')}`);
  assert.equal(Math.round(rows.filter((x) => x.difference >= 1).reduce((n, x) => n + x.difference, 0) * 100) / 100, 280);
  assert.equal((await call(admin, 'GET', '/admin/dashboard')).body.joint.filter((j) => j.name === 'সবুজছায়া চা বাগান').length, 1);
});

test('a card and PIN let the worker follow their own case, and nothing else', async () => {
  const w = item('worker', { name: 'নতুন শ্রমিক', garden_id: gardens[0].id, consent: true });
  await sync([w, item('worker_pin', { worker_id: w.client_id, pin: '112233' })]);
  const mine = await signIn(`W-${w.client_id.slice(0, 8)}`, '112233');
  const data = (await call(mine, 'GET', '/my/data')).body;
  assert.deepEqual(data.workers.map((x) => x.id), [w.client_id]);
  assert.equal(data.cases.length, 0);
  const other = (await call(rep, 'GET', '/my/data')).body.workers.find((x) => x.id !== w.client_id);
  const r = await sync([
    item('wage', { worker_id: other.id, work_date: '2026-12-01', work_type: 'other', expected_amount: 1, received_amount: 1 }),
    item('worker', { name: 'x', garden_id: gardens[0].id, consent: true }),
    item('welfare', { case_code: code(), category: 'water', description: 'পানি নেই এখানে', priority: 'normal' }),
  ], mine);
  assert.deepEqual(r.map((x) => x.error || x.status), ['worker_not_found', 'not_allowed', 'synced']);
  assert.ok((await call(rep, 'GET', '/cases')).body.some((c) => c.id === r[2].client_id), 'the NGO worker who registered them follows up');
});

test('a worker can keep a case from the NGO worker, and send a voice message', async () => {
  const sound = Buffer.from('not really audio').toString('base64');
  const c = item('complaint', { case_code: code(), anonymous: false, worker_id: 'cafe2026-0000-4000-8000-000000000001', category: 'treatment',
    description: '', audio: { mime: 'audio/webm;codecs=opus', data: sound }, priority: 'normal', admin_only: true });
  assert.equal((await sync([c], worker))[0].status, 'synced');
  assert.equal((await call(rep, 'GET', `/cases/complaint/${c.client_id}`)).status, 404);
  const res = await fetch(`${base}/cases/complaint/${c.client_id}/voice`, { headers: { Authorization: `Bearer ${admin}` } });
  assert.equal(await res.text(), 'not really audio');
  assert.equal((await call(admin, 'GET', '/admin/audit')).body[0].action, 'voice_played');
  const empty = item('welfare', { case_code: code(), category: 'water', description: '', priority: 'normal' });
  assert.equal((await sync([empty], worker))[0].status, 'rejected');
});

test('guessing a PIN is stopped after a few tries', async () => {
  let last;
  for (let i = 0; i < 9; i++) last = await call(null, 'POST', '/auth/login', { login_id: 'w-00000000', password: '000000' });
  assert.equal(last.status, 429);
});

test('sending the same record again does not save it twice', async () => {
  const w = item('worker', { name: 'একবার', garden_id: gardens[0].id, consent: true });
  assert.equal((await sync([w]))[0].status, 'synced');
  assert.equal((await sync([w]))[0].status, 'duplicate');
  const both = await Promise.all([1, 2, 3].map(() => sync([item('welfare', { case_code: 'CS-DUPE-222', garden_id: gardens[0].id,
    category: 'water', description: 'নলকূপ নষ্ট', priority: 'normal' }, '11111111-1111-4111-8111-111111111111')])));
  assert.equal(both.flat().filter((r) => r.status === 'synced').length, 1);
  const { rows } = await query('SELECT count(*)::int AS n FROM workers WHERE id = $1', [w.client_id]);
  assert.equal(rows[0].n, 1);
});

test('one bad record does not block the good ones, and a taken case code is replaced', async () => {
  const make = (category) => item('welfare', { case_code: 'CS-SAME-222', garden_id: gardens[0].id, category, description: 'বিবরণ এখানে', priority: 'normal' });
  const r = await sync([make('nonsense'), make('water'), make('medical')]);
  assert.deepEqual(r.map((x) => x.status), ['rejected', 'synced', 'synced']);
  assert.equal(r[1].case_code, 'CS-SAME-222');
  assert.notEqual(r[2].case_code, 'CS-SAME-222');
});

test('no consent, no worker record; withdrawn consent erases the name', async () => {
  assert.equal((await sync([item('worker', { name: 'ক', garden_id: gardens[0].id, consent: false })]))[0].status, 'rejected');
  const w = item('worker', { name: 'খ', phone: '01', garden_id: gardens[0].id, consent: true });
  await sync([w, item('consent_withdraw', { worker_id: w.client_id })]);
  const { rows } = await query('SELECT name, phone, consent_status FROM workers WHERE id = $1', [w.client_id]);
  assert.deepEqual(rows[0], { name: null, phone: null, consent_status: 'withdrawn' });
  const [r] = await sync([item('wage', { worker_id: w.client_id, work_date: '2026-12-01', work_type: 'other', expected_amount: 1, received_amount: 1 })]);
  assert.equal(r.error, 'consent_withdrawn');
});

test('an anonymous complaint never keeps the worker, even if the device sends one', async () => {
  const worker = (await call(rep, 'GET', '/my/data')).body.workers.find((w) => w.consent_status === 'given');
  const c = item('complaint', { case_code: code(), anonymous: true, worker_id: worker.id, garden_id: worker.garden_id,
    category: 'treatment', description: 'নাম প্রকাশ করতে চান না', priority: 'normal' });
  await sync([c]);
  const { rows } = await query('SELECT worker_id, wage_record_id FROM complaints WHERE id = $1', [c.client_id]);
  assert.deepEqual(rows[0], { worker_id: null, wage_record_id: null });
});

test('roles stay in their lane', async () => {
  const c = (await call(rep, 'GET', '/cases')).body[0];
  for (const who of [rep, worker]) {
    assert.equal((await call(who, 'POST', `/cases/${c.kind}/${c.id}/status`, { status: 'under_review' })).status, 403);
    assert.equal((await call(who, 'GET', '/admin/audit')).status, 403);
  }
  assert.equal((await call(admin, 'POST', '/sync', { items: [] })).status, 403);
});

test('the audit log cannot be edited, and revealing a name is recorded', async () => {
  await assert.rejects(query('DELETE FROM audit_logs'), /append-only/);
  await assert.rejects(query(`UPDATE audit_logs SET action = 'x'`), /append-only/);
  const w = (await call(admin, 'GET', '/admin/workers')).body[0];
  assert.equal(w.name, undefined);
  assert.equal((await call(admin, 'POST', `/admin/workers/${w.id}/identity`, { reason: '' })).status, 400);
  assert.equal((await call(admin, 'POST', `/admin/workers/${w.id}/identity`, { reason: 'পরিচয় যাচাই' })).status, 200);
  assert.equal((await call(admin, 'GET', '/admin/audit')).body[0].action, 'identity_revealed');
});

test('a disabled account is locked out at once', async () => {
  const users = (await call(admin, 'GET', '/admin/users')).body;
  const o2 = users.find((u) => u.login_id === 'ngo2@demo.cha');
  const token = await signIn('ngo2@demo.cha');
  await call(admin, 'PATCH', `/admin/users/${o2.id}`, { active: false });
  assert.equal((await call(token, 'GET', '/cases')).status, 401);
});
