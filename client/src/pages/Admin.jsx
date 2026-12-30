import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, Hourglass, Users as UsersIcon, UsersRound, XCircle } from 'lucide-react';
import { useLang } from '../lib/i18n.jsx';
import { useApp } from '../lib/store.jsx';
import { today } from './Ngo.jsx';
import { auditActions, roles, statuses } from '../lib/labels.js';
import { isShort } from '../../../shared/wage.js';
import { waitLimit } from '../../../shared/overdue.js';
import { Banner, Empty, Field, Loading, Page, Stat, useError, useLoad, useWork } from '../ui.jsx';

// Fixed colour per topic, in an order checked for colour-blind readers. Labels always sit beside them.
const topicGroups = [
  [['মজুরি', 'Wages'], '#257de0', ['wage']],
  [['স্বাস্থ্য', 'Health'], '#f47230', ['medical', 'medicine', 'facility', 'healthcare']],
  [['পানি ও শৌচাগার', 'Water and toilets'], '#00b894', ['water', 'sanitation']],
  [['বাসস্থান', 'Housing'], '#f2a600', ['housing']],
  [['নিরাপত্তা ও অন্যান্য', 'Safety and other'], '#ee7fac', ['workplace_safety', 'treatment', 'other']],
];

function Donut({ rows, total }) {
  const { t, num } = useLang();
  const [on, setOn] = useState(null);
  const r = 70, round = 2 * Math.PI * r, gap = rows.filter((x) => x.n).length > 1 ? 3 : 0;
  let at = 0;
  const shown = rows.find((x) => x.label === on);
  return <div className="flex flex-wrap items-center gap-x-8 gap-y-5"><svg viewBox="0 0 200 200" className="w-52 shrink-0" role="img" aria-label={rows.map((x) => `${x.label}: ${num(x.n)}`).join(', ')}>
    {rows.filter((x) => x.n).map((x) => { const len = (x.n / total) * round; const dash = <circle key={x.label} cx="100" cy="100" r={r} fill="none" stroke={x.color} strokeWidth={on === x.label ? 40 : 34} strokeDasharray={`${len - gap} ${round - len + gap}`} strokeDashoffset={-at} transform="rotate(-90 100 100)" onPointerEnter={() => setOn(x.label)} onPointerLeave={() => setOn(null)} />; at += len; return dash; })}
    <text x="100" y="104" textAnchor="middle" className="fill-ink text-[34px] font-extrabold">{num(shown ? shown.n : total)}</text><text x="100" y="124" textAnchor="middle" className="fill-soft text-[12px]">{shown ? shown.label : t('মোট কেস', 'cases in all')}</text></svg>
    <ul className="min-w-52 flex-1 space-y-2.5">{rows.map((x) => <li key={x.label} className="flex items-center gap-3"><span aria-hidden className="size-3.5 rounded-sm" style={{ background: x.color }} /><span className="mr-auto">{x.label}</span><strong>{num(x.n)}</strong><span className="w-12 text-right text-soft">{num((x.n / total) * 100)}%</span></li>)}</ul></div>;
}

function Columns({ rows }) {
  const { num } = useLang();
  const max = Math.max(1, ...rows.map((r) => r.n));
  return <ul className="flex h-60 items-stretch gap-4 md:gap-7">{rows.map((r) => <li key={r.label} title={`${r.label}: ${num(r.n)}`} className="flex min-w-0 flex-1 flex-col items-center"><div className="flex w-full max-w-16 flex-1 flex-col justify-end"><strong className="text-center text-lg">{num(r.n)}</strong><div className="rounded-t bg-leaf" style={{ height: `${(r.n / max) * 80}%` }} /></div>
    <span className="w-full border-t-2 border-line pt-2 text-center text-[15px] leading-tight">{r.label}</span></li>)}</ul>;
}

function Bars({ rows }) {
  const { num } = useLang();
  const max = Math.max(1, ...rows.map((r) => r.n));
  return <ul className="grid gap-x-10 gap-y-3 md:grid-cols-2">{rows.map((r) => <li key={r.label} title={`${r.label}: ${num(r.n)}`}><div className="flex justify-between gap-3"><span>{r.label}</span><strong className="tabular-nums">{num(r.n)}</strong></div>
    <div className="mt-1 h-2.5 rounded-r bg-mist"><div className="h-full rounded-r bg-leaf" style={{ width: `${(r.n / max) * 100}%` }} /></div></li>)}</ul>;
}

export function Dashboard() {
  const { t, num, money, pick, month } = useLang();
  const { data: d, error, reload } = useLoad('/admin/dashboard');
  if (!d) return <Page title={t('অ্যাডমিন প্যানেল', 'Admin panel')}><Loading error={error} reload={reload} /></Page>;
  const n = (...keys) => keys.reduce((sum, k) => sum + (d.status[k] || 0), 0);
  const hours = d.hours_to_review;
  const topics = topicGroups.map(([label, color, cats]) => ({ label: t(...label), color, n: d.categories.filter((c) => cats.includes(c.category)).reduce((s, c) => s + c.n, 0) }));
  const waiting = n('submitted');
  const card = 'panel p-5 md:p-6';
  return <Page><Banner title={t('অ্যাডমিন প্যানেল', 'Admin panel')}><p className="mt-2 max-w-[40ch] text-xl text-[#DDF0CF]">{waiting ? t(`${num(waiting)}টি নতুন কেস পর্যালোচনার অপেক্ষায়`, `${num(waiting)} new cases are waiting for review`) : t('সব নতুন কেস দেখা হয়েছে', 'Every new case has been looked at')}</p>
      {waiting > 0 && <Link className="btn mt-4 bg-bud text-deep hover:bg-white" to="/app/cases?show=waiting">{t('পর্যালোচনা শুরু করুন', 'Start reviewing')}</Link>}</Banner>
    {d.overdue > 0 && <section className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-4 rounded-2xl border-2 border-alarm/40 bg-t-rose p-5 md:p-6"><Clock size={36} className="text-alarm" aria-hidden />
      <div className="mr-auto min-w-0"><h2 className="text-xl font-extrabold text-alarm">{t(`${num(d.overdue)}টি কেস দেখতে দেরি হচ্ছে`, d.overdue === 1 ? '1 case is waiting too long' : `${d.overdue} cases are waiting too long`)}</h2>
        <p>{t(`${num(waitLimit.normal)} দিনের বেশি কেউ দেখেননি। অতি জরুরি হলে ${num(waitLimit.urgent)} দিন।`, `Not opened for more than ${waitLimit.normal} days, or ${waitLimit.urgent} day if urgent.`)}</p></div>
      <Link className="btn btn-main" to="/app/cases?show=overdue">{t('কেসগুলো দেখুন', 'See these cases')}</Link></section>}
    {d.joint.length > 0 && <section className="mt-6 rounded-2xl border-2 border-alarm/40 bg-t-rose p-5 md:p-6"><h2 className="flex items-center gap-3 text-xl font-extrabold text-alarm"><UsersRound size={30} aria-hidden />{t('যৌথ সমস্যা: এক বাগানে অনেকের মজুরি কম', 'Joint problem: many workers short in one garden')}</h2>
      <ul className="mt-3 divide-y divide-alarm/20">{d.joint.map((j) => <li key={j.name + j.month} className="flex flex-wrap items-baseline justify-between gap-x-6 py-3"><span className="text-lg"><strong>{pick(j, 'name')}</strong>, {month(j.month)}</span><span className="text-lg">{t(`${num(j.workers)} জন শ্রমিক, মোট `, `${num(j.workers)} workers, `)}<strong className="text-2xl text-alarm">{money(j.total)}</strong>{t(' কম', ' short in total')}</span></li>)}</ul>
      <p className="mt-2 text-[15px]">{t('জানানো হিসাব, প্রমাণিত নয়। ৫ জনের কম হলে দেখানো হয় না, যাতে কাউকে চেনা না যায়।', 'As reported, not proven. Groups under 5 are not shown, so no one can be singled out.')}</p></section>}
    <dl className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
      <Stat icon={UsersIcon} tone="sky" label={t('মোট শ্রমিক', 'Workers')} value={num(d.workers)} />
      <Stat icon={Hourglass} tone="peach" label={t('চলমান কেস', 'Open cases')} value={num(d.total - n('resolved', 'unresolved'))} />
      <Stat icon={CheckCircle2} tone="green" label={t('সমাধান হয়েছে', 'Resolved')} value={num(n('resolved'))} />
      <Stat icon={XCircle} tone="rose" label={t('সমাধান হয়নি', 'Unresolved')} value={num(n('unresolved'))} /></dl>
    <div className="mt-5 grid gap-5 lg:grid-cols-2">
      <section className={card}><h2 className="mb-4 text-xl font-extrabold">{t('সমস্যার ধরন', 'Types of problem')}</h2>{d.total ? <Donut rows={topics} total={d.total} /> : <Empty>{t('এখনও কোনো কেস নেই।', 'No cases yet.')}</Empty>}</section>
      <section className={card}><h2 className="mb-4 text-xl font-extrabold">{t('জেলা অনুযায়ী কেস', 'Cases by district')}</h2><Columns rows={d.districts.map((g) => ({ label: pick(g, 'name'), n: g.n }))} /></section>
      <section className={card}><h2 className="mb-4 text-xl font-extrabold">{t('কোন ধাপে কত কেস', 'Cases by status')}</h2><Bars rows={Object.keys(statuses).map((s) => ({ label: t(...statuses[s]), n: d.status[s] || 0 }))} /></section>
      <section className={card}><h2 className="text-xl font-extrabold">{t('মজুরি ও সময়', 'Wages and time')}</h2><p className="mt-3 text-4xl font-extrabold text-alarm">{money(d.wages.short_total)}</p><p>{t(`${num(d.wages.records)}টি হিসাবের ${num(d.wages.short)}টিতে মোট এত কম পাওয়া গেছে। জানানো হিসাব, প্রমাণিত নয়।`, `short in total, across ${num(d.wages.short)} of ${num(d.wages.records)} wage records. As reported, not proven.`)}</p>
        <dl className="mt-4 divide-y divide-line border-t border-line">{[[t('প্রথম পর্যালোচনা পর্যন্ত গড় সময়', 'Average time to first review'), hours == null ? '–' : hours < 48 ? t(`${num(hours, 1)} ঘণ্টা`, `${num(hours, 1)} hours`) : t(`${num(hours / 24, 1)} দিন`, `${num(hours / 24, 1)} days`)], [t('শেষ হতে গড় সময়', 'Average time to close'), d.days_to_close == null ? '–' : t(`${num(d.days_to_close, 1)} দিন`, `${num(d.days_to_close, 1)} days`)]].map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-3"><dt className="text-soft">{k}</dt><dd className="font-bold">{v}</dd></div>)}</dl></section>
    </div>
    <p className="mt-4 text-soft">{t('এখানে শুধু মোট হিসাব, কোনো শ্রমিকের নাম নেই।', 'Totals only. No worker is named here.')}</p>
  </Page>;
}

function Table({ head, children }) {
  return <div className="panel overflow-x-auto"><table className="w-full min-w-[46rem] text-left"><thead className="bg-t-green"><tr>{head.map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead><tbody className="divide-y divide-line">{children}</tbody></table></div>;
}
const td = 'px-4 py-3 align-top';

export function AdminWorkers() {
  const { t, num, date, pick } = useLang();
  const { api, say } = useApp();
  const why = useError();
  const { data, error, reload } = useLoad('/admin/workers');
  const [open, setOpen] = useState(null);
  const [reason, setReason] = useState('');
  const [shown, setShown] = useState({});
  const reveal = async (e) => { e.preventDefault(); try { const w = await api('POST', `/admin/workers/${open}/identity`, { reason }); setShown({ ...shown, [open]: w }); setOpen(null); setReason(''); } catch (x) { say(why(x), true); } };
  return <Page title={t('শ্রমিক', 'Workers')} intro={t('এখানে শুধু কোড দেখানো হয়। নাম দেখতে কারণ লিখতে হবে, আর সেটি কার্যবিবরণীতে থেকে যাবে।', 'Only codes are shown. To see a name you must give a reason, and that stays in the audit log.')}>
    {!data ? <Loading error={error} reload={reload} /> : <Table head={[t('কোড', 'Code'), t('বাগান', 'Garden'), t('মজুরির হিসাব', 'Wage records'), t('কেস', 'Cases'), t('নিবন্ধন', 'Registered'), t('নাম', 'Name')]}>{data.map((w) => <tr key={w.id}>
      <td className={`${td} whitespace-nowrap font-semibold`}>{w.worker_code}</td><td className={td}>{pick(w, 'garden')}</td><td className={td}>{num(w.wages)}</td><td className={td}>{num(w.cases)}</td><td className={td}>{date(w.created_at)}</td>
      <td className={td}>{w.consent_status === 'withdrawn' ? t('মুছে ফেলা হয়েছে', 'Erased') : shown[w.id] ? <strong>{shown[w.id].name}</strong> : open === w.id
        ? <form onSubmit={reveal} className="w-56 space-y-2"><Field label={t('কেন দরকার', 'Why you need it')}>{(p) => <input {...p} required minLength="5" maxLength="300" autoFocus value={reason} onChange={(e) => setReason(e.target.value)} />}</Field><button className="btn btn-main">{t('নাম দেখুন', 'Show name')}</button></form>
        : <button type="button" className="min-h-8 font-semibold text-garden underline" onClick={() => { setOpen(w.id); setReason(''); }}>{t('নাম দেখুন', 'Show name')}</button>}</td></tr>)}</Table>}
  </Page>;
}

function Rates() {
  const { t, num, money, date, pick } = useLang();
  const { api, say } = useApp();
  const why = useError();
  const { data: rates, error, reload } = useLoad('/admin/rates');
  const { data: gardens } = useLoad('/admin/gardens');
  const [f, setF] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const place = (r) => (r.garden_id ? pick(r, 'garden') : t('সব বাগান', 'All gardens'));
  if (!rates) return <Loading error={error} reload={reload} />;
  const start = () => setF({ garden_id: '', daily_wage: rates[0]?.daily_wage ?? '', target_kg: rates[0]?.target_kg ?? '', extra_rate: rates[0]?.extra_rate ?? '', effective_from: today() });
  const save = async (e) => {
    e.preventDefault();
    try { await api('POST', '/admin/rates', { ...f, garden_id: f.garden_id || null }); say(t('নতুন হার জমা হয়েছে', 'New rate saved')); setF(null); reload(); } catch (x) { say(why(x), true); }
  };
  const number = (label, key, min) => <Field label={label}>{(p) => <input {...p} type="number" inputMode="decimal" min={min} step="0.01" required value={f[key]} onChange={set(key)} />}</Field>;
  return <section className="mb-10"><div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl font-extrabold">{t('পাতা তোলার মজুরির হার', 'Plucking rates')}</h2>{!f && <button type="button" className="btn btn-main" onClick={start}>{t('নতুন হার দিন', 'Set a new rate')}</button>}</div>
    {f && <form onSubmit={save} className="mb-5 rounded-2xl bg-t-green p-5"><div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {number(t('দিনের মজুরি (টাকা)', 'Daily wage (taka)'), 'daily_wage', '0.01')}{number(t('লক্ষ্য (কেজি)', 'Target (kg)'), 'target_kg', '0.01')}{number(t('বাড়তি প্রতি কেজি (টাকা)', 'Each extra kg (taka)'), 'extra_rate', '0')}
      <Field label={t('কোন তারিখ থেকে', 'Starting from')}>{(p) => <input {...p} type="date" required value={f.effective_from} onChange={set('effective_from')} />}</Field>
      <Field label={t('কোন বাগান', 'Which garden')}>{(p) => <select {...p} value={f.garden_id} onChange={set('garden_id')}><option value="">{t('সব বাগান', 'All gardens')}</option>{(gardens || []).map((g) => <option key={g.id} value={g.id}>{pick(g, 'name')}</option>)}</select>}</Field></div>
      <p className="mt-4 max-w-[70ch] text-soft">{t('আগের লেখা হিসাব বদলাবে না। একটি বাগানের নিজের হার থাকলে সেটিই ধরা হবে।', 'Records already saved will not change. A garden’s own rate is used before the one for all gardens.')}</p>
      <div className="mt-4 flex gap-3"><button className="btn btn-main">{t('হার জমা রাখুন', 'Save rate')}</button><button type="button" className="btn btn-line" onClick={() => setF(null)}>{t('থাক', 'Cancel')}</button></div></form>}
    {rates.length ? <Table head={[t('শুরুর তারিখ', 'Starts'), t('বাগান', 'Garden'), t('দিনের মজুরি', 'Daily wage'), t('লক্ষ্য', 'Target'), t('বাড়তি প্রতি কেজি', 'Each extra kg')]}>{rates.map((r) => <tr key={r.id}><td className={td}>{date(r.effective_from)}</td><td className={td}>{place(r)}</td><td className={`${td} font-bold`}>{money(r.daily_wage)}</td><td className={td}>{num(r.target_kg, 2)} {t('কেজি', 'kg')}</td><td className={td}>{money(r.extra_rate)}</td></tr>)}</Table>
      : <Empty>{t('এখনও কোনো হার দেওয়া হয়নি। হার দিলে কেজি থেকে পাওনা নিজে হিসাব হবে।', 'No rate yet. Once you set one, pay is worked out from the kilos.')}</Empty>}</section>;
}

export function AdminWages() {
  const { t, date, money, pick } = useLang();
  const work = useWork();
  const { data, error, reload } = useLoad('/admin/wages');
  return <Page title={t('মজুরি', 'Wages')} intro={t('পার্থক্য মানেই অন্যায় নয়। অভিযোগ হলে তবেই যাচাই করা হয়।', 'A difference is not proof of wrongdoing. It is checked once there is a complaint.')}>
    <Rates />
    <h2 className="mb-3 text-2xl font-extrabold">{t('লেখা হিসাব', 'Recorded wages')}</h2>
    {!data ? <Loading error={error} reload={reload} /> : !data.length ? <Empty>{t('এখনও কোনো মজুরি লেখা হয়নি।', 'No wages recorded yet.')}</Empty> : <Table head={[t('তারিখ', 'Date'), t('শ্রমিক', 'Worker'), t('বাগান', 'Garden'), t('কাজ', 'Work'), t('পাওয়ার কথা', 'Expected'), t('পেয়েছেন', 'Received'), t('পার্থক্য', 'Difference'), t('অভিযোগ', 'Complaint')]}>{data.map((r) => <tr key={r.id} className="tabular-nums">
      <td className={td}>{date(r.work_date)}</td><td className={`${td} whitespace-nowrap`}>{r.worker_code}</td><td className={td}>{pick(r, 'garden')}</td><td className={td}>{work(r)}</td><td className={td}>{money(r.expected_amount)}</td><td className={td}>{money(r.received_amount)}</td><td className={`${td} font-semibold ${isShort(r) ? 'text-alarm' : ''}`}>{money(r.difference)}</td>
      <td className={td}>{r.case_code ? <Link className="whitespace-nowrap font-semibold text-garden underline" to={`/app/cases/complaint/${r.complaint_id}`}>{r.case_code}</Link> : '–'}</td></tr>)}</Table>}
  </Page>;
}

export function Audit() {
  const { t, time } = useLang();
  const { data, error, reload } = useLoad('/admin/audit');
  return <Page title={t('কার্যবিবরণী', 'Audit log')} intro={t('কে, কবে, কী করেছেন। এই তালিকা কেউ বদলাতে বা মুছতে পারে না।', 'Who did what, and when. Nobody can change or delete these entries in the app.')}>
    {!data ? <Loading error={error} reload={reload} /> : <Table head={[t('সময়', 'Time'), t('কে', 'Who'), t('কী করেছেন', 'Action'), t('বিবরণ', 'Details')]}>{data.map((a) => <tr key={a.id}><td className={`${td} whitespace-nowrap`}>{time(a.created_at)}</td><td className={td}>{a.name}<span className="block text-[15px] text-soft">{t(...roles[a.role])}</span></td><td className={td}>{t(...(auditActions[a.action] || [a.action, a.action]))}</td>
      <td className={td}>{a.action === 'case_status' ? a.detail.replace(/(\w+) > (\w+)$/, (_, x, y) => `${t(...statuses[x])} → ${t(...statuses[y])}`) : a.detail}</td></tr>)}</Table>}
  </Page>;
}

export function Users() {
  const { t } = useLang();
  const { api, say, user: me } = useApp();
  const why = useError();
  const { data, error, reload } = useLoad('/admin/users');
  const blank = { name: '', login_id: '', password: '', role: 'ngo' };
  const [f, setF] = useState(blank);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const run = async (method, path, body, done) => { try { await api(method, path, body); say(done); await reload(); return true; } catch (e) { say(why(e), true); return false; } };
  return <Page title={t('ব্যবহারকারী', 'Users')}>
    {!data ? <Loading error={error} reload={reload} /> : <Table head={[t('নাম', 'Name'), t('ইমেইল বা কার্ড', 'Email or card'), t('ভূমিকা', 'Role'), t('অবস্থা', 'Access')]}>{data.map((u) => <tr key={u.id}><td className={`${td} font-semibold`}>{u.name}</td><td className={td}>{u.login_id}</td><td className={td}>{t(...roles[u.role])}</td>
      <td className={td}>{u.active ? t('চালু', 'On') : t('বন্ধ', 'Off')}{u.id !== me.id && <button type="button" className="ml-3 min-h-8 font-semibold text-garden underline" onClick={() => run('PATCH', `/admin/users/${u.id}`, { active: !u.active }, u.active ? t('অ্যাকাউন্ট বন্ধ হয়েছে', 'Account turned off') : t('অ্যাকাউন্ট চালু হয়েছে', 'Account turned on'))}>{u.active ? t('বন্ধ করুন', 'Turn off') : t('চালু করুন', 'Turn on')}</button>}</td></tr>)}</Table>}
    <h2 className="mb-4 mt-10 text-2xl font-bold">{t('নতুন ব্যবহারকারী', 'New user')}</h2>
    <form className="grid max-w-2xl gap-5 sm:grid-cols-2" onSubmit={async (e) => { e.preventDefault(); if (await run('POST', '/admin/users', f, t('ব্যবহারকারী যোগ হয়েছে', 'User added'))) setF(blank); }}>
      <Field label={t('নাম', 'Name')}>{(p) => <input {...p} required minLength="2" maxLength="120" value={f.name} onChange={set('name')} />}</Field>
      <Field label={t('ইমেইল', 'Email')}>{(p) => <input {...p} type="email" required value={f.login_id} onChange={set('login_id')} />}</Field>
      <Field label={t('পাসওয়ার্ড', 'Password')} hint={t('অন্তত ৮ অক্ষর।', 'At least 8 characters.')}>{(p) => <input {...p} type="password" autoComplete="new-password" required minLength="8" maxLength="72" value={f.password} onChange={set('password')} />}</Field>
      <Field label={t('ভূমিকা', 'Role')}>{(p) => <select {...p} value={f.role} onChange={set('role')}>{Object.entries(roles).filter(([k]) => k !== 'worker').map(([k, l]) => <option key={k} value={k}>{t(...l)}</option>)}</select>}</Field>
      <div><button className="btn btn-main">{t('ব্যবহারকারী যোগ করুন', 'Add user')}</button></div></form>
  </Page>;
}
