import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { HeartPulse, Megaphone, Printer, RefreshCw, UserPlus, Wallet } from 'lucide-react';
import { useLang } from '../lib/i18n.jsx';
import { useApp } from '../lib/store.jsx';
import { newCaseCode } from '../lib/vault.js';
import { expectedPay, isShort, minShort, pickRate } from '../../../shared/wage.js';
import { heardKgClips, heardTakaClips } from '../../../shared/voice.js';
import { VoiceRecorder } from '../lib/Voice.jsx';
import { SayNumber, canSayNumbers } from '../lib/SayNumber.jsx';
import { complaintCategories, errorText, priorities, recordTypes, welfareCategories } from '../lib/labels.js';
import { Banner, CaseList, Choices, Empty, Field, Notice, Page, Slip, tones, useError } from '../ui.jsx';

export const today = () => new Date().toLocaleDateString('en-CA');

export function NgoHome() {
  const { t, num } = useLang();
  const { user, data } = useApp();
  const actions = [
    ['/app/workers/new', UserPlus, 'green', t('শ্রমিক নিবন্ধন', 'Register a worker')],
    ['/app/wage', Wallet, 'sun', t('মজুরি লিখুন', 'Record wages')],
    ['/app/complaint', Megaphone, 'rose', t('অভিযোগ নিন', 'Take a complaint')],
    ['/app/welfare', HeartPulse, 'sky', t('কল্যাণ সমস্যা জানান', 'Report a welfare problem')],
  ];
  const asks = data.cases.filter((c) => c.status === 'more_info');
  const unanswered = data.cases.filter((c) => c.status === 'resolved' && !c.worker_answer);
  const active = data.cases.filter((c) => !['resolved', 'unresolved'].includes(c.status));
  return <Page><Banner image="hill" title={t(`স্বাগতম, ${user.name}!`, `Welcome, ${user.name}!`)}><p className="mt-2 text-xl text-[#DDF0CF]">{t('আজ কার কথা লিখবেন?', 'Whose story will you record today?')}</p></Banner>
    <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">{actions.map(([to, Icon, tone, label]) => <Link key={to} to={to} className={`rounded-2xl border-2 border-transparent p-5 text-center text-xl font-bold leading-snug hover:border-leaf ${tones[tone][0]}`}><Icon size={46} strokeWidth={1.8} className={`mx-auto mb-3 ${tones[tone][1]}`} aria-hidden />{label}</Link>)}</div>
    <dl className="mt-6 grid gap-x-10 rounded-2xl border border-line bg-white px-6 sm:grid-cols-3">{[[t('আমার শ্রমিক', 'My workers'), data.workers.length], [t('চলমান কেস', 'Open cases'), active.length], [t('মজুরি কম পাওয়ার হিসাব', 'Short wage records'), data.wages.filter(isShort).length]].map(([k, v]) => <div key={k} className="flex items-baseline justify-between gap-3 py-4"><dt className="text-soft">{k}</dt><dd className="text-3xl font-extrabold text-garden">{num(v)}</dd></div>)}</dl>
    {unanswered.length > 0 && <section className="mt-9"><h2 className="mb-3 text-2xl font-extrabold">{t('শ্রমিককে জিজ্ঞেস করুন: সত্যিই মিটেছে?', 'Ask the worker: is it really solved?')}</h2><CaseList cases={unanswered} /></section>}
    {asks.length > 0 && <section className="mt-9"><h2 className="mb-3 text-2xl font-extrabold">{t('অ্যাডমিন আরও তথ্য চেয়েছেন', 'The admin needs more information')}</h2><CaseList cases={asks} /></section>}
    <section className="mt-9"><div className="mb-3 flex items-baseline justify-between gap-4"><h2 className="text-2xl font-extrabold">{t('সাম্প্রতিক কেস', 'Recent cases')}</h2>{data.cases.length > 5 && <Link to="/app/cases" className="py-2 font-bold text-garden underline underline-offset-4">{t('সব দেখুন', 'See all')}</Link>}</div>
      <CaseList cases={data.cases.slice(0, 5)} empty={t('এখনও কোনো কেস নেই। অভিযোগ বা কল্যাণ সমস্যা লিখলে এখানে দেখাবে।', 'No cases yet. Complaints and welfare problems you record will show here.')} /></section>
  </Page>;
}

/** After sending: the slip with the case number, the same for a tea worker and an NGO worker. */
export function SlipDone({ id, kind, code, category, garden }) {
  const { t } = useLang();
  const { queue, user } = useApp();
  const row = queue.find((q) => q.client_id === id);
  const synced = row?.status === 'synced';
  return <Page title={user.role === 'worker' ? t('আপনার কথা জমা হয়েছে', 'Your report is saved') : t('কেস নম্বরটি শ্রমিককে দিন', 'Give the worker this case number')}
    intro={synced ? t('কেসটি পাঠানো হয়েছে।', 'The case has been sent.') : t('কেসটি এই ফোনে জমা আছে। সংযোগ এলে নিজে থেকেই যাবে।', 'The case is saved on this device and will be sent when there is a connection.')}>
    <div className="relative isolate overflow-hidden rounded-3xl bg-leaf p-6 print:bg-white print:p-0 md:p-10"><img src="/img/leaves.webp" alt="" className="no-print absolute inset-0 -z-10 size-full object-cover" /><Slip animate code={row?.case_code || code} kind={kind} category={category} garden={garden} day={new Date().toISOString()} /></div>
    <div className="no-print mt-6 flex flex-wrap gap-3"><button type="button" className="btn btn-main" onClick={() => print()}><Printer size={20} aria-hidden />{t('কাগজ ছাপুন', 'Print slip')}</button>
      <Link className="btn btn-line" to={`/app/cases/${kind}/${id}`}>{t('কেসটি খুলুন', 'Open the case')}</Link></div>
  </Page>;
}

export function WorkerSelect({ value, onChange, ...props }) {
  const { t } = useLang();
  const { data } = useApp();
  return <select {...props} required value={value} onChange={(e) => onChange(e.target.value)}>
    <option value="">{t('শ্রমিক বেছে নিন', 'Choose a worker')}</option>
    {data.workers.filter((w) => w.consent_status === 'given').map((w) => <option key={w.id} value={w.id}>{w.name} ({w.worker_code})</option>)}</select>;
}
export function GardenSelect({ value, onChange, ...props }) {
  const { t, pick } = useLang();
  const { data } = useApp();
  return <select {...props} required value={value} onChange={(e) => onChange(e.target.value)}>
    <option value="">{t('বাগান বেছে নিন', 'Choose a garden')}</option>
    {data.gardens.map((g) => <option key={g.id} value={g.id}>{pick(g, 'name')}, {pick(g, 'district')}</option>)}</select>;
}
function NoWorkers() {
  const { t } = useLang();
  return <Empty><p className="mb-4">{t('আগে একজন শ্রমিক নিবন্ধন করুন।', 'Register a worker first.')}</p><Link className="btn btn-main" to="/app/workers/new">{t('শ্রমিক নিবন্ধন', 'Register a worker')}</Link></Empty>;
}

/** Wage slip arithmetic, laid out the way it would be written in a khata. */
export function WageSum({ expected, received }) {
  const { t, money } = useLang();
  const diff = Math.round((expected - received) * 100) / 100;
  return <div className={`rounded-2xl border-2 px-5 py-4 ${diff >= minShort ? 'border-alarm/40 bg-t-rose' : 'border-line bg-mist'}`}>
    <dl className="grid grid-cols-[1fr_auto] gap-y-1 text-lg tabular-nums">
      <dt>{t('পাওয়ার কথা', 'Expected')}</dt><dd className="text-right">{money(expected)}</dd>
      <dt>{t('পেয়েছেন', 'Received')}</dt><dd className="text-right">− {money(received)}</dd>
      <dt className="border-t border-current pt-1 font-bold">{diff < 0 ? t('বেশি পেয়েছেন', 'Paid over') : t('কম পেয়েছেন', 'Short by')}</dt><dd className={`border-t border-current pt-1 text-right text-2xl font-bold ${diff >= minShort ? 'text-alarm' : ''}`}>{money(Math.abs(diff))}</dd>
    </dl>
    {diff >= minShort && <p className="mt-2 text-[15px]">{t('এটি শুধু হিসাবের পার্থক্য। যাচাই ছাড়া একে অন্যায় বলা যাবে না।', 'This is only a difference in the figures. It is not proof of wrongdoing until it is checked.')}</p>}
  </div>;
}

/** How the pay was worked out, written as the sum itself. */
function PaySum({ rate, kg }) {
  const { t, num, money, date } = useLang();
  const pay = expectedPay(rate, kg);
  const kilos = (n) => `${num(n, 2)} ${t('কেজি', 'kg')}`;
  return <div className="rounded-2xl bg-t-green px-5 py-4"><p className="text-soft">{t('পাওনা', 'Pay due')}</p><p className="text-3xl font-extrabold text-garden">{money(pay)}</p>
    <p className="mt-1 text-lg tabular-nums">{kg >= rate.target_kg ? (kg > rate.target_kg ? `${money(rate.daily_wage)} + ${kilos(Math.round((kg - rate.target_kg) * 100) / 100)} × ${money(rate.extra_rate)}` : t('লক্ষ্য পূরণ, পুরো মজুরি', 'Target met, full pay')) : `${money(rate.daily_wage)} × ${num(kg, 2)} ÷ ${kilos(rate.target_kg)}`}</p>
    <p className="mt-1 text-[15px] text-soft">{t(`লক্ষ্য ${kilos(rate.target_kg)}, ${date(rate.effective_from)} থেকে চালু হার`, `Target ${kilos(rate.target_kg)}, rate in force from ${date(rate.effective_from)}`)}</p></div>;
}

export function WageForm() {
  const { t, lang, date } = useLang();
  const { user, data, record, say } = useApp();
  const why = useError();
  const [params] = useSearchParams();
  const self = user.role === 'worker';
  const blank = { worker_id: self ? user.worker_id : params.get('worker') || '', work_date: today(), work_type: 'plucking', kg: '', task: '', expected_amount: '', received_amount: '', payment_date: '', note: '' };
  const [f, setF] = useState(blank);
  const [saved, setSaved] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const plucking = f.work_type === 'plucking';
  const worker = data.workers.find((w) => w.id === f.worker_id);
  const rate = plucking && worker ? pickRate(data.rates, worker.garden_id, f.work_date) : null;
  const byHand = !plucking || (worker && !rate);
  const expected = byHand ? f.expected_amount : rate && Number(f.kg) > 0 ? expectedPay(rate, Number(f.kg)) : '';
  const taken = plucking && data.wages.some((w) => w.worker_id === f.worker_id && w.work_date === f.work_date && w.work_type === 'plucking');

  if (!data.workers.some((w) => w.consent_status === 'given')) return <Page title={t('মজুরি লিখুন', 'Record wages')}>{self ? <Empty>{t('আপনার তথ্য এখনও আসেনি, অথবা আপনি সম্মতি প্রত্যাহার করেছেন।', 'Your details have not loaded yet, or you have withdrawn consent.')}</Empty> : <NoWorkers />}</Page>;
  if (saved) return <Page title={t('মজুরি লেখা হয়েছে', 'Wages recorded')}><div className="max-w-md space-y-5">
    {saved.rate && <PaySum rate={saved.rate} kg={saved.kg} />}
    <WageSum expected={saved.expected_amount} received={saved.received_amount} />
    {saved.expected_amount - saved.received_amount >= minShort && <Link className="btn btn-main w-full" to={self ? `/app/report?topic=wage&wage=${saved.id}` : `/app/complaint?worker=${saved.worker_id}&wage=${saved.id}`}>{self ? t('এটি নিয়ে অভিযোগ জানান', 'Complain about this') : t('এই পার্থক্য নিয়ে অভিযোগ নিন', 'Take a complaint about this')}</Link>}
    <button type="button" className="btn btn-line w-full" onClick={() => { setSaved(null); setF({ ...blank, worker_id: saved.worker_id }); }}>{t('আরেকটি মজুরি লিখুন', 'Record another')}</button>
  </div></Page>;

  const submit = async (e) => {
    e.preventDefault();
    const payload = { worker_id: f.worker_id, work_date: f.work_date, work_type: f.work_type, kg: plucking ? Number(f.kg) : null, task: plucking ? '' : f.task,
      expected_amount: Number(expected), received_amount: Number(f.received_amount), payment_date: f.payment_date, note: f.note };
    try { setSaved({ ...payload, rate, id: await record('wage', payload) }); scrollTo(0, 0); } catch (err) { say(why(err), true); }
  };
  // Workers can say the two numbers instead of typing them. The voice is Bengali, so the buttons are too.
  const speaks = self && lang === 'bn' && canSayNumbers;
  const shortBy = (received) => { const gap = Number(expected) - received; return expected !== '' && gap >= minShort ? gap : 0; };
  const taka = { type: 'number', inputMode: 'decimal', min: '0', max: '99999999', step: '0.01', required: true };
  return <Page back={self ? '/app/wages' : '/app'} title={self ? t('কাজ ও মজুরি লিখুন', 'Add work and wages') : t('মজুরি লিখুন', 'Record wages')}>
    <form onSubmit={submit} className="panel max-w-2xl space-y-5 p-5 md:p-7">
      {!self && <Field label={t('শ্রমিক', 'Worker')}>{(p) => <WorkerSelect {...p} value={f.worker_id} onChange={(v) => setF({ ...f, worker_id: v })} />}</Field>}
      <Field label={t('কাজের তারিখ', 'Work date')}>{(p) => <input {...p} type="date" required max={today()} value={f.work_date} onChange={set('work_date')} />}</Field>
      <Choices legend={t('কী কাজ', 'What work')} value={f.work_type} onChange={(v) => setF({ ...f, work_type: v })} options={{ plucking: ['পাতা তোলা', 'Plucking'], other: ['অন্য কাজ', 'Other work'] }} />
      {taken && <Notice bad>{t(`${date(f.work_date)} তারিখের পাতা তোলার হিসাব আগেই লেখা আছে। এক দিনে একটিই লেখা যায়।`, `Plucking for ${date(f.work_date)} is already recorded. Each day can have only one.`)}</Notice>}
      {plucking ? <Field label={t('কত কেজি পাতা তুলেছেন', 'Kilos plucked')}>{(p) => <><input {...p} type="number" inputMode="decimal" min="0.01" max="500" step="0.01" required value={f.kg} onChange={set('kg')} />
        {speaks && <SayNumber unit="kg" ask="sayKg" label="কত কেজি পাতা তুলেছেন" onNumber={(n) => setF((old) => ({ ...old, kg: `${n}` }))} reply={heardKgClips} />}</>}</Field>
        : <Field label={t('কাজের নাম', 'Name of the work')}>{(p) => <input {...p} required maxLength="200" placeholder={t('যেমন: আগাছা পরিষ্কার', 'For example: weeding')} value={f.task} onChange={set('task')} />}</Field>}
      {plucking && byHand && <Notice>{t('এই তারিখের মজুরির হার অ্যাডমিন ঠিক করেননি, তাই পাওনা হাতে লিখুন।', 'The admin has not set a rate for this date, so type the amount due.')}</Notice>}
      <div aria-live="polite">{rate && expected !== '' && <PaySum rate={rate} kg={Number(f.kg)} />}</div>
      <div className="grid gap-5 sm:grid-cols-2">
        {byHand && <Field label={t('পাওয়ার কথা (টাকা)', 'Expected (taka)')}>{(p) => <input {...p} {...taka} value={f.expected_amount} onChange={set('expected_amount')} />}</Field>}
        <Field label={t('পেয়েছেন (টাকা)', 'Received (taka)')}>{(p) => <><input {...p} {...taka} value={f.received_amount} onChange={set('received_amount')} />
          {speaks && <SayNumber unit="taka" ask="sayTaka" label="কত টাকা পেয়েছেন" onNumber={(n) => setF((old) => ({ ...old, received_amount: `${n}` }))} reply={(n) => heardTakaClips(n, shortBy(n))} />}</>}</Field>
      </div>
      {speaks && <p className="text-[15px] text-soft">{t('“মুখে বলুন” চাপলে ব্রাউজার আপনার কথা থেকে সংখ্যা বোঝে। এর জন্য কথাটি ব্রাউজার কোম্পানির (যেমন Google) সার্ভারে যেতে পারে। অ্যাপ শব্দ জমা রাখে না।', 'When you press “Say it”, the browser works out the number. Your words may go to the browser company’s server (Google, for example). The app does not keep the sound.')}</p>}
      <div aria-live="polite">{expected !== '' && f.received_amount !== '' && <WageSum expected={Number(expected)} received={Number(f.received_amount)} />}</div>
      <details className="panel px-4 py-3"><summary className="min-h-8 font-semibold">{t('আরও বিবরণ যোগ করুন', 'Add more details')}</summary><div className="mt-4 space-y-5">
        <Field label={t('টাকা পাওয়ার তারিখ', 'Payment date')} optional>{(p) => <input {...p} type="date" value={f.payment_date} onChange={set('payment_date')} />}</Field>
        <Field label={t('নোট', 'Note')} optional>{(p) => <textarea {...p} rows="3" maxLength="1000" value={f.note} onChange={set('note')} />}</Field></div></details>
      <button className="btn btn-main w-full sm:w-auto" disabled={taken}>{t('মজুরি জমা রাখুন', 'Save wages')}</button>
    </form></Page>;
}

export function CaseForm({ kind }) {
  const { t, pick, date, money } = useLang();
  const { data, record, say } = useApp();
  const why = useError();
  const [params] = useSearchParams();
  const complaint = kind === 'complaint';
  const start = params.get('worker') || '';
  const [f, setF] = useState({ who: start || complaint ? 'worker' : 'garden', worker_id: start, garden_id: '', wage_record_id: params.get('wage') || '',
    category: complaint ? 'wage' : 'water', description: '', audio: null, priority: 'normal' });
  const [done, setDone] = useState(null);
  const put = (k) => (v) => setF((old) => ({ ...old, [k]: v }));
  const wages = data.wages.filter((w) => w.worker_id === f.worker_id && isShort(w));

  const submit = async (e) => {
    e.preventDefault();
    const named = f.who === 'worker';
    if (f.description.trim().length < 5 && !f.audio) return say(t('কী হয়েছে লিখুন, অথবা শ্রমিকের কথা রেকর্ড করুন।', 'Write what happened, or record the worker’s words.'), true);
    const payload = { case_code: newCaseCode(), category: f.category, description: f.description, priority: f.priority, audio: complaint && !named ? null : f.audio,
      ...(named ? { worker_id: f.worker_id } : { garden_id: f.garden_id }),
      ...(complaint && { anonymous: !named, ...(named && f.category === 'wage' && f.wage_record_id && { wage_record_id: f.wage_record_id }) }) };
    try {
      const id = await record(kind, payload);
      const g = data.gardens.find((x) => x.id === (named ? data.workers.find((w) => w.id === f.worker_id)?.garden_id : f.garden_id)) || {};
      setDone({ id, kind, code: payload.case_code, category: f.category, garden: pick(g, 'name') });
      scrollTo(0, 0);
    } catch (err) { say(why(err), true); }
  };

  if (done) return <SlipDone {...done} />;
  return <Page title={complaint ? t('অভিযোগ নিন', 'Take a complaint') : t('কল্যাণ সমস্যা জানান', 'Report a welfare problem')} back="/app">
    <form onSubmit={submit} className="panel max-w-2xl space-y-6 p-5 md:p-7">
      <Choices legend={complaint ? t('নাম থাকবে?', 'Include the worker’s name?') : t('কার সমস্যা', 'Who is affected')} value={f.who} onChange={put('who')}
        options={complaint ? { worker: ['নাম থাকবে', 'Yes, with name'], garden: ['নাম প্রকাশ নয়', 'No, keep anonymous'] } : { garden: ['পুরো লাইন বা বাগান', 'The community'], worker: ['একজন শ্রমিক', 'One worker'] }} />
      {f.who === 'worker' ? (data.workers.some((w) => w.consent_status === 'given')
        ? <Field label={t('শ্রমিক', 'Worker')}>{(p) => <WorkerSelect {...p} value={f.worker_id} onChange={(v) => setF({ ...f, worker_id: v, wage_record_id: '' })} />}</Field> : <NoWorkers />)
        : <Field label={t('চা বাগান', 'Tea garden')}>{(p) => <GardenSelect {...p} value={f.garden_id} onChange={put('garden_id')} />}</Field>}
      {complaint && f.who === 'garden' && <Notice>{t('বিবরণে নাম, ঘর নম্বর বা এমন কিছু লিখবেন না যাতে মানুষটিকে চেনা যায়।', 'Do not write a name, house number or anything else that could identify the person.')}</Notice>}
      <Field label={t('সমস্যার ধরন', 'Type of problem')}>{(p) => <select {...p} value={f.category} onChange={(e) => put('category')(e.target.value)}>{Object.entries(complaint ? complaintCategories : welfareCategories).map(([k, l]) => <option key={k} value={k}>{t(...l)}</option>)}</select>}</Field>
      {complaint && f.who === 'worker' && f.category === 'wage' && wages.length > 0 && <Field label={t('কোন মজুরির হিসাব', 'Which wage record')} optional>{(p) => <select {...p} value={f.wage_record_id} onChange={(e) => put('wage_record_id')(e.target.value)}><option value="">{t('কোনোটি নয়', 'None')}</option>{wages.map((w) => <option key={w.id} value={w.id}>{date(w.work_date)}, {t('কম', 'short by')} {money(w.difference)}</option>)}</select>}</Field>}
      <Field label={t('কী হয়েছে', 'What happened')} hint={t('শ্রমিকের নিজের কথায় লিখুন। কবে, কোথায়, কতদিন ধরে।', 'Use the worker’s own words. Say when, where and for how long.')}>{(p) => <textarea {...p} rows="4" maxLength="3000" value={f.description} onChange={(e) => put('description')(e.target.value)} />}</Field>
      {!(complaint && f.who === 'garden') && <VoiceRecorder value={f.audio} onChange={put('audio')} />}
      <Choices legend={t('কতটা জরুরি', 'How urgent')} value={f.priority} onChange={put('priority')} options={priorities} />
      <button className="btn btn-main w-full sm:w-auto">{complaint ? t('অভিযোগ জমা দিন', 'Submit complaint') : t('সমস্যা জমা দিন', 'Submit problem')}</button>
    </form></Page>;
}

export function Sync() {
  const { t, time } = useLang();
  const { queue, syncNow, syncing, online, retry, discard, say } = useApp();
  const why = useError();
  const rows = [...queue].reverse();
  const waiting = rows.filter((r) => r.status !== 'synced');
  const sent = rows.filter((r) => r.status === 'synced');
  const send = async () => { try { await syncNow(); } catch (e) { say(why(e), true); } };
  const Row = ({ r }) => <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-4">
    <div className="mr-auto min-w-0"><p className="font-semibold">{t(...recordTypes[r.type])}{r.case_code && ` ${r.case_code}`}</p>
      <p className="text-[15px] text-soft">{r.status === 'synced' ? `${t('পাঠানো', 'Sent')}: ${time(r.synced_at)}` : `${t('লেখা', 'Recorded')}: ${time(r.recorded_at)}`}</p>
      {r.status === 'rejected' && <p className="text-alarm">{t(...errorText(r.error))}</p>}</div>
    {r.status === 'rejected' && <div className="flex gap-2"><button type="button" className="btn btn-line" onClick={() => retry(r.client_id)}>{t('আবার পাঠান', 'Send again')}</button>
      <button type="button" className="btn text-alarm underline" onClick={() => confirm(t('তথ্যটি এই ফোন থেকে মুছে যাবে, আর ফেরত আসবে না। মুছবেন?', 'This record will be erased from the device and cannot be recovered. Delete it?')) && discard(r.client_id)}>{t('মুছুন', 'Delete')}</button></div>}
    {r.status === 'pending' && <span className="font-semibold text-amber">{t('পাঠানো বাকি', 'Waiting to send')}</span>}
    {r.status === 'synced' && <span className="font-semibold text-garden">{t('পাঠানো হয়েছে', 'Sent')}</span>}
  </li>;
  return <Page title={t('তথ্য পাঠানো', 'Sync')} intro={t('সংযোগ এলে তথ্য নিজে থেকেই যায়। ফোনে জমা তথ্য তালাবদ্ধ থাকে, আপনার পাসওয়ার্ড ছাড়া পড়া যায় না।', 'Records are sent on their own once you are connected. What waits here is encrypted and cannot be read without your password.')}
    action={<button type="button" className="btn btn-main" disabled={syncing || !online || !waiting.length} onClick={send}><RefreshCw size={20} className={syncing ? 'motion-safe:animate-spin' : ''} aria-hidden />{t('এখনই পাঠান', 'Send now')}</button>}>
    <h2 className="mb-3 text-2xl font-bold">{t('এই ফোনে জমা', 'On this device')}</h2>
    {waiting.length ? <ul className="panel divide-y divide-line">{waiting.map((r) => <Row key={r.client_id} r={r} />)}</ul> : <Empty>{t('কিছু বাকি নেই। সব পাঠানো হয়েছে।', 'Nothing is waiting. Everything has been sent.')}</Empty>}
    {sent.length > 0 && <><h2 className="mb-3 mt-10 text-2xl font-bold">{t('পাঠানো হয়েছে', 'Sent')}</h2><ul className="panel divide-y divide-line">{sent.slice(0, 50).map((r) => <Row key={r.client_id} r={r} />)}</ul></>}
  </Page>;
}
