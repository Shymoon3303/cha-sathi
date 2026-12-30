import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { query, tx } from './db.js';
import { applyBatch } from './sync.js';
import { changeStatus } from './cases.js';
import { addRate } from './rates.js';
import { expectedPay } from '../../shared/wage.js';

// Everything in this file is invented sample data. The gardens and people are not real.
const password = 'cha-demo-2026';
const rahima = 'cafe2026-0000-4000-8000-000000000001'; // gives the easy card number W-CAFE2026
export const demoAccounts = [
  { role: 'worker', login_id: 'W-CAFE2026', password: '202612' },
  { role: 'ngo', name: 'সুমি আক্তার', login_id: 'ngo@demo.cha', password },
  { role: 'admin', name: 'নাসরিন সুলতানা', login_id: 'admin@demo.cha', password },
];
const secondNgo = { role: 'ngo', name: 'মিতা দেব', login_id: 'ngo2@demo.cha', password };

const gardens = [
  ['সবুজছায়া চা বাগান', 'Sobujchhaya Tea Garden', 'মৌলভীবাজার', 'Moulvibazar'],
  ['নীলপাহাড় চা বাগান', 'Nilpahar Tea Garden', 'সিলেট', 'Sylhet'],
  ['শিশিরভেজা চা বাগান', 'Shishirbheja Tea Garden', 'হবিগঞ্জ', 'Habiganj'],
  ['রোদেলা চা বাগান', 'Rodela Tea Garden', 'চট্টগ্রাম', 'Chattogram'],
];
const facilities = [
  ['health', 'বাগানের ডিসপেনসারি', 'Garden dispensary', 'সকাল ৮টা থেকে বিকাল ৪টা, শুক্রবার বন্ধ', '8 am to 4 pm, closed on Friday'],
  ['health', 'কমিউনিটি ক্লিনিক', 'Community clinic', 'সকাল ৯টা থেকে দুপুর ৩টা', '9 am to 3 pm'],
  ['water', '৩ নম্বর লাইনের নলকূপ', 'Line 3 tube well', 'সবার জন্য খোলা', 'Open to everyone'],
  ['sanitation', '২ নম্বর লাইনের শৌচাগার', 'Line 2 toilets', 'নারী ও পুরুষের আলাদা', 'Separate for women and men'],
  ['other', 'শ্রমিক কল্যাণ কেন্দ্র', 'Worker welfare centre', 'রবি থেকে বৃহস্পতি', 'Sunday to Thursday'],
];

const daysAgo = (n) => new Date(Date.now() - n * 86_400_000).toISOString();

// Sample wages sit together in one month, so a demo early in a new month does not open on an empty screen:
// from the 12th they end today, before that they end on the last day of the month before.
const wageDay = (back) => {
  const end = new Date();
  if (end.getUTCDate() < 12) end.setUTCDate(0);
  end.setUTCDate(end.getUTCDate() - back);
  return end.toISOString().slice(0, 10);
};
const rate = { daily_wage: 187, target_kg: 23, extra_rate: 5 };

export async function seedDemo() {
  const { rows } = await query('SELECT 1 FROM users LIMIT 1');
  if (rows.length) return false;

  const hash = await bcrypt.hash(password, 10);
  const users = {};
  const gardenIds = [];
  await tx(async (q) => {
    for (const u of [...demoAccounts.slice(1), secondNgo]) {
      const id = randomUUID();
      users[u.login_id.split('@')[0]] = { id, role: u.role };
      await q('INSERT INTO users (id, name, login_id, password_hash, role) VALUES ($1,$2,$3,$4,$5)', [id, u.name, u.login_id, hash, u.role]);
    }
    for (const [name, nameEn, district, districtEn] of gardens) {
      const id = randomUUID();
      gardenIds.push(id);
      await q('INSERT INTO tea_gardens (id, name, name_en, district, district_en, location) VALUES ($1,$2,$3,$4,$5,$6)',
        [id, name, nameEn, district, districtEn, 'Fictional sample garden']);
      for (const f of facilities) {
        await q('INSERT INTO facilities (id, garden_id, type, name, name_en, detail, detail_en) VALUES ($1,$2,$3,$4,$5,$6,$7)', [randomUUID(), id, ...f]);
      }
    }
  });

  const save = async (type, days, payload, client_id = randomUUID(), user = users.ngo) => {
    const [r] = await applyBatch(user, [{ client_id, type, recorded_at: daysAgo(days), payload }]);
    if (r.status !== 'synced') throw new Error(`Seed ${type} failed: ${r.error} ${r.field || ''}`);
    return client_id;
  };

  await addRate(users.admin, { ...rate, garden_id: null, effective_from: '2026-01-01' });

  // Name and garden. Six from the first garden were paid short, enough for the joint alert.
  const people = [['রহিমা বেগম', 0], ['মালতী মুন্ডা', 0], ['সুরেশ তাঁতি', 2], ['জোছনা ওরাওঁ', 3], ['বিমল কৈরি', 0], ['পার্বতী সাঁওতাল', 1],
    ['লক্ষ্মী রবিদাস', 2], ['কমলা বাউরি', 0], ['সুমিত্রা ভূমিজ', 0], ['রাধিকা গোয়ালা', 0], ['শান্তি কর্মকার', 1], ['মনিকা পাশী', 3]];
  const workers = [];
  for (const [i, [name, garden]] of people.entries()) {
    workers.push(await save('worker', 60 - i, { name, phone: null, garden_id: gardenIds[garden], consent: true }, i ? undefined : rahima));
  }
  await save('worker_pin', 47, { worker_id: rahima, pin: demoAccounts[0].password });

  /** A day's plucking. Leave out `received` for a day that was paid in full. */
  const pluck = (w, back, kg, received = expectedPay(rate, kg)) => save('wage', back, {
    worker_id: workers[w], work_date: wageDay(back), work_type: 'plucking', kg, received_amount: received });
  // Rahima: six days, about 1,100 taka expected and 280 short (one day unpaid, one day half paid).
  const r1 = await pluck(0, 10, 23, 0);
  for (const [back, kg, received] of [[9, 24], [7, 20], [5, 25], [3, 23, 94], [2, 22]]) await pluck(0, back, kg, received);
  await pluck(0, 33, 21);
  await pluck(0, 35, 26);
  for (const [w, back, kg, received] of [[1, 8, 23, 140], [4, 6, 25, 150], [7, 9, 23, 100], [8, 4, 22, 120], [9, 5, 23, 150]]) await pluck(w, back, kg, received);
  const w1 = await pluck(6, 20, 23, 100);
  const w2 = await pluck(2, 11, 24, 98);
  const w3 = await pluck(5, 4, 23, 140);
  await pluck(3, 9, 23);
  await pluck(10, 6, 27);
  await save('wage', 5, { worker_id: workers[11], work_date: wageDay(5), work_type: 'other', task: 'আগাছা পরিষ্কার', expected_amount: 187, received_amount: 187 });

  const closed = ['under_review', 'verified', 'referred', 'action_taken', 'resolved'];
  const cases = [
    // kind, days ago, category, priority, text, extra, route through the lifecycle
    ['complaint', 19, 'wage', 'high', 'এক দিনের মজুরি থেকে ৮৭ টাকা কম দেওয়া হয়েছে। কারণ জানানো হয়নি।', { worker_id: workers[6], wage_record_id: w1 }, closed],
    ['welfare', 17, 'medical', 'high', 'জ্বর নিয়ে তিন দিন কাজে যেতে পারেননি। ডাক্তার দেখানো দরকার।', { worker_id: rahima }, closed],
    ['welfare', 16, 'water', 'urgent', 'লাইনের একমাত্র নলকূপ চার দিন ধরে নষ্ট। খাবার পানি আনতে দূরে যেতে হয়।', { garden_id: gardenIds[1] }, closed.slice(0, 3)],
    ['welfare', 14, 'facility', 'normal', 'হাসপাতালে যাওয়ার গাড়ি পাওয়া যায় না।', { garden_id: gardenIds[3] }, ['under_review', 'unresolved']],
    ['complaint', 11, 'wage', 'high', 'হাজিরা খাতার হিসাবের সঙ্গে পাওয়া মজুরির মিল নেই।', { worker_id: workers[2], wage_record_id: w2 }, closed.slice(0, 2)],
    ['welfare', 9, 'medicine', 'normal', 'ডিসপেনসারিতে জ্বরের ওষুধ পাওয়া যাচ্ছে না।', { garden_id: gardenIds[2] }, ['under_review', 'more_info']],
    ['complaint', 7, 'wage', 'high', 'এক দিন ২৩ কেজি পাতা তুলেছি, কিন্তু সেই দিনের মজুরি পাইনি।', { worker_id: rahima, wage_record_id: r1 }, ['under_review']],
    ['welfare', 8, 'sanitation', 'high', 'দশটি পরিবারের জন্য একটি শৌচাগার, সেটির দরজা ভাঙা।', { garden_id: gardenIds[1] }, ['under_review', 'verified', 'action_taken']],
    ['complaint', 6, 'workplace_safety', 'normal', 'কীটনাশক ছিটানোর সময় গ্লাভস ও মাস্ক দেওয়া হয় না।', { garden_id: gardenIds[0], anonymous: true }, ['under_review']],
    ['complaint', 3, 'wage', 'normal', 'শেষ মজুরিতে ৪৭ টাকা কম পেয়েছেন বলে জানিয়েছেন।', { worker_id: workers[5], wage_record_id: w3 }, []],
    ['welfare', 2, 'water', 'high', 'পানির রং হলদে, গন্ধ আছে। পরীক্ষা করা দরকার।', { garden_id: gardenIds[0] }, []],
    ['welfare', 1, 'housing', 'normal', 'বৃষ্টিতে ঘরের চাল দিয়ে পানি পড়ে।', { worker_id: workers[3] }, []],
  ];
  const notes = {
    verified: 'হাজিরা খাতা ও শ্রমিকের কথা মিলিয়ে দেখা হয়েছে।',
    more_info: 'কোন তারিখ থেকে ওষুধ নেই, তা জানা দরকার।',
    referred: 'সংশ্লিষ্ট কল্যাণ সংস্থার কাছে পাঠানো হয়েছে।',
    action_taken: 'বাগান কর্তৃপক্ষের সঙ্গে আলোচনা হয়েছে, ব্যবস্থা নেওয়া শুরু হয়েছে।',
    resolved: 'সমস্যাটি মিটেছে বলে বাগান কর্তৃপক্ষ জানিয়েছে।',
    unresolved: 'এই মুহূর্তে গাড়ির ব্যবস্থা করার মতো কোনো সংস্থা পাওয়া যায়নি।',
  };
  const code = () => 'CS-' + Array.from({ length: 7 }, () => '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 32)]).join('').replace(/^(.{4})/, '$1-');
  for (const [kind, days, category, priority, description, extra, route] of cases) {
    const id = await save(kind, days, { case_code: code(), category, priority, description,
      ...(kind === 'complaint' ? { anonymous: false } : {}), ...extra });
    for (const s of route) await changeStatus(users.admin, kind, id, s, notes[s] || null);

    // Spread the sample history over the past days so averages mean something.
    const table = kind === 'complaint' ? 'complaints' : 'welfare_reports';
    const fk = kind === 'complaint' ? 'complaint_id' : 'welfare_report_id';
    const { rows: ups } = await query(`SELECT id FROM case_updates WHERE ${fk} = $1 ORDER BY id`, [id]);
    for (const [i, u] of ups.entries()) {
      await query('UPDATE case_updates SET created_at = $2 WHERE id = $1', [u.id, daysAgo(Math.max(days - i * 0.9, 0.05))]);
    }
    await query(`UPDATE ${table} SET created_at = $2, first_reviewed_at = CASE WHEN first_reviewed_at IS NULL THEN NULL ELSE $3::timestamptz END,
      closed_at = CASE WHEN closed_at IS NULL THEN NULL ELSE $4::timestamptz END WHERE id = $1`,
    [id, daysAgo(days), daysAgo(days - 0.9), daysAgo(Math.max(days - (ups.length - 1) * 0.9, 0))]);
  }
  // The first solved case is already confirmed; Rahima's own is left for the demo.
  const { rows: [done] } = await query(`SELECT id FROM complaints WHERE worker_id = $1`, [workers[6]]);
  await save('case_answer', 14, { kind: 'complaint', case_id: done.id, solved: true, note: null });
  await query(`UPDATE workers SET created_at = consent_at`);
  return true;
}
