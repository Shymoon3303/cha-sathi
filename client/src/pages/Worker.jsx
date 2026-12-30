import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Banknote, BriefcaseBusiness, CheckCircle2, ChevronRight, CircleAlert, CircleHelp, HeartPulse, MapPin, FileText, Mail, Megaphone, Phone, Plus, Wallet } from 'lucide-react';
import { useLang } from '../lib/i18n.jsx';
import { useApp } from '../lib/store.jsx';
import { newCaseCode } from '../lib/vault.js';
import { VoiceRecorder } from '../lib/Voice.jsx';
import { categoryOf, priorities } from '../lib/labels.js';
import { Avatar, Banner, CaseList, Choices, Empty, Field, Page, Stat, Tile, Waiting, tones, topicLook, useError, useWork } from '../ui.jsx';
import { SlipDone, today } from './Ngo.jsx';
import { SpeakButton } from '../lib/Speak.jsx';
import { isShort } from '../../../shared/wage.js';
import { helplineClips, monthClips, reportClips } from '../../../shared/voice.js';

const sum = (rows, key) => rows.reduce((n, r) => n + Number(r[key]), 0);
/** Wage records grouped by month, newest first. */
function useMonths() {
  const { data } = useApp();
  const { month: name } = useLang();
  const keys = [...new Set(data.wages.map((w) => w.work_date.slice(0, 7)))].sort().reverse();
  return { keys, name, of: (k) => data.wages.filter((w) => w.work_date.startsWith(k)) };
}

/** What the read-aloud button needs for one month: recorded words in Bengali, a plain sentence in English. */
function useMonthSpeech() {
  const { lang, month: name } = useLang();
  const spoken = (n) => { const [taka, paisa] = n.toFixed(2).split('.').map(Number); return `${taka} taka${paisa ? ` and ${paisa} paisa` : ''}`; };
  return (key, rows) => {
    const thisMonth = key === today().slice(0, 7);
    const expected = sum(rows, 'expected_amount'), received = sum(rows, 'received_amount'), short = sum(rows.filter(isShort), 'difference');
    if (lang === 'bn') return { clips: monthClips({ month: thisMonth ? null : key, expected, received, short }) };
    return { text: `${thisMonth ? 'This month' : `In ${name(key)}`} you should have received ${spoken(expected)}, and you received ${spoken(received)}. ${short ? `You were paid ${spoken(short)} short.` : 'Nothing was short.'}` };
  };
}

export function WorkerHome() {
  const { t, num, money } = useLang();
  const { user, data } = useApp();
  const months = useMonths();
  const month = months.keys[0];
  const rows = month ? months.of(month) : [];
  const days = new Set(rows.map((r) => r.work_date)).size;
  const short = rows.filter(isShort);
  const speech = useMonthSpeech();
  const unanswered = data.cases.filter((c) => c.status === 'resolved' && !c.worker_answer);
  const quick = [
    ['/app/report', Megaphone, 'rose', t('সমস্যা জানান', 'Report a problem'), t('লিখে বা মুখে বলে', 'Write it or say it')],
    ['/app/wages', Banknote, 'green', t('মজুরির হিসাব', 'My wages'), t('দিন অনুযায়ী দেখুন', 'See it day by day')],
    ['/app/health', HeartPulse, 'sky', t('স্বাস্থ্য ও সুবিধা', 'Health and services'), t('কোথায় যাবেন, কাকে ফোন করবেন', 'Where to go, who to call')],
  ];
  return <Page><Banner title={t(`স্বাগতম, ${user.name}!`, `Welcome, ${user.name}!`)}><p className="mt-2 text-xl text-[#DDF0CF]">{t('আপনার পাশে আছে চা-সাথী', 'Cha-Sathi is with you')}</p></Banner>
    {unanswered.map((c) => <Link key={c.id} to={`/app/cases/${c.kind}/${c.id}`} className="mt-5 flex items-center gap-4 rounded-2xl bg-t-sun p-5 hover:outline-3 hover:outline-amber/40"><CircleHelp size={36} className="shrink-0 text-amber" aria-hidden />
      <span><strong className="block text-xl">{t('সমস্যাটি কি সত্যিই মিটেছে?', 'Is this problem really solved?')}</strong>{t(...categoryOf(c.kind, c.category))}, {c.case_code}</span><span className="btn btn-main ml-auto shrink-0">{t('উত্তর দিন', 'Answer')}</span></Link>)}
    {month && <section className="mt-8"><div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl font-extrabold">{months.name(month)}</h2><SpeakButton {...speech(month, rows)} /></div><dl className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
      <Stat icon={BriefcaseBusiness} tone="sky" label={t('লেখা কাজের দিন', 'Days recorded')} value={t(`${num(days)} দিন`, `${num(days)}`)} />
      <Stat icon={Wallet} tone="peach" label={t('পাওয়ার কথা', 'Expected')} value={money(sum(rows, 'expected_amount'))} />
      <Stat icon={CheckCircle2} tone="green" label={t('পেয়েছেন', 'Received')} value={money(sum(rows, 'received_amount'))} />
      <Stat icon={CircleAlert} tone={short.length ? 'rose' : 'green'} strong={short.length > 0} label={t('কম পেয়েছেন', 'Short by')} value={money(sum(short, 'difference'))} /></dl></section>}
    <div className="mt-8 grid gap-3 md:grid-cols-3 md:gap-4">{quick.map(([to, Icon, tone, title, text]) => <Link key={to} to={to} className="panel flex items-center gap-4 p-4 hover:border-leaf"><Tile icon={Icon} tone={tone} size={30} className="size-14" /><span><span className="block text-xl font-bold">{title}</span><span className="text-soft">{text}</span></span><ChevronRight className="ml-auto text-soft" aria-hidden /></Link>)}</div>
    <section className="mt-9"><h2 className="mb-3 text-2xl font-extrabold">{t('আমার কেসের খবর', 'News on my cases')}</h2>
      <CaseList cases={data.cases.slice(0, 4)} empty={t('এখনও কোনো কেস নেই। সমস্যা হলে জানান, এখানে তার খবর পাবেন।', 'No cases yet. When you report a problem, its news shows here.')} /></section>
  </Page>;
}

export function MyWages() {
  const { t, num, money, date } = useLang();
  const { data } = useApp();
  const work = useWork();
  const speech = useMonthSpeech();
  const months = useMonths();
  const [picked, setPicked] = useState('');
  const month = picked || months.keys[0];
  const rows = month ? months.of(month) : [];
  const claimed = new Set(data.cases.map((c) => c.wage_record_id).filter(Boolean));
  const open = rows.filter((r) => isShort(r) && !claimed.has(r.id));
  const action = <Link to="/app/wage" className="btn btn-main"><Plus size={20} aria-hidden />{t('কাজ ও মজুরি লিখুন', 'Add work and wages')}</Link>;
  if (!month) return <Page title={t('মজুরি ও কাজের হিসাব', 'Wages and work')} action={action}><Empty>{t('এখনও কিছু লেখা হয়নি। আজকের কাজ দিয়ে শুরু করুন।', 'Nothing recorded yet. Start with today’s work.')}</Empty></Page>;
  return <Page title={t('মজুরি ও কাজের হিসাব', 'Wages and work')} action={action}>
    {open.map((r) => <div key={r.id} className="mb-5 flex flex-wrap items-center gap-4 rounded-2xl bg-t-rose p-5"><AlertTriangle size={34} className="text-alarm" aria-hidden />
      <div className="mr-auto min-w-0"><p className="text-xl font-extrabold text-alarm">{t(`${date(r.work_date)} তারিখে ${money(r.difference)} কম`, `${money(r.difference)} short on ${date(r.work_date)}`)}</p><p>{t('চাইলে এটি নিয়ে অভিযোগ করতে পারেন। আগে যাচাই হবে।', 'You can complain about this. It will be checked first.')}</p></div>
      <Link className="btn btn-main" to={`/app/report?topic=wage&wage=${r.id}`}>{t('অভিযোগ জানান', 'Complain')}</Link></div>)}
    <div className="mb-5 flex flex-wrap items-end gap-3"><Field label={t('মাস বেছে নিন', 'Choose a month')} className="w-full max-w-xs">{(p) => <select {...p} value={month} onChange={(e) => setPicked(e.target.value)}>{months.keys.map((k) => <option key={k} value={k}>{months.name(k)}</option>)}</select>}</Field><SpeakButton {...speech(month, rows)} /><Link className="btn btn-line" to={`/app/evidence?month=${month}`}><FileText size={20} aria-hidden />{t('প্রমাণ ফাইল', 'Evidence file')}</Link>
      {rows.some(isShort) && <Link className="btn btn-line" to={`/app/letter?month=${month}`}><Mail size={20} aria-hidden />{t('অভিযোগপত্র বানান', 'Make a complaint letter')}</Link>}</div>
    <div className="panel overflow-hidden"><table className="w-full text-left tabular-nums"><thead className="bg-t-green text-[15px] md:text-base"><tr>
      <th className="px-3 py-3 md:px-5">{t('তারিখ', 'Date')}</th><th className="px-3 py-3 max-md:hidden">{t('কাজ', 'Work')}</th><th className="px-3 py-3 text-right">{t('পাওয়ার কথা', 'Expected')}</th><th className="px-3 py-3 text-right">{t('পেয়েছেন', 'Received')}</th><th className="px-3 py-3 text-right md:px-5">{t('কম', 'Short')}</th></tr></thead>
      <tbody className="divide-y divide-line">{rows.map((r) => <tr key={r.id}><td className="px-3 py-3.5 md:px-5">{new Date(`${r.work_date}T00:00`).toLocaleDateString(t('bn-BD', 'en-GB'), { day: 'numeric', month: 'short' })}<span className="block text-[14px] md:hidden">{work(r)}</span>{r.pending ? <span className="block"><Waiting /></span> : <span className="block text-[14px] text-soft">{r.by_ngo ? t('এনজিও কর্মী', 'NGO worker') : t('আপনি', 'You')}</span>}</td>
        <td className="px-3 py-3.5 max-md:hidden">{work(r)}</td><td className="px-3 py-3.5 text-right">{money(r.expected_amount)}</td><td className="px-3 py-3.5 text-right">{money(r.received_amount)}</td>
        <td className="px-3 py-3.5 text-right md:px-5">{isShort(r) ? <strong className="rounded-lg bg-t-rose px-2 py-1 text-alarm">{money(r.difference)}</strong> : '–'}</td></tr>)}</tbody>
      <tfoot className="border-t-2 border-garden font-extrabold"><tr><td className="px-3 py-3.5 md:px-5">{t(`${num(rows.length)}টি`, `${rows.length} entries`)}</td><td className="max-md:hidden" /><td className="px-3 text-right">{money(sum(rows, 'expected_amount'))}</td><td className="px-3 text-right">{money(sum(rows, 'received_amount'))}</td><td className="px-3 text-right md:px-5">{money(sum(rows.filter(isShort), 'difference'))}</td></tr></tfoot></table></div>
  </Page>;
}

// What the worker taps, and the kind of case it becomes.
const topics = {
  wage: ['complaint', 'মজুরি কম বা দেরি', 'Wages'], medical: ['welfare', 'চিকিৎসা দরকার', 'Medical help'], medicine: ['welfare', 'ওষুধ নেই', 'No medicine'], water: ['welfare', 'খাবার পানি', 'Water'],
  sanitation: ['welfare', 'শৌচাগার', 'Toilets'], housing: ['welfare', 'ঘরবাড়ি', 'Housing'], workplace_safety: ['complaint', 'কাজের নিরাপত্তা', 'Safety at work'], treatment: ['complaint', 'খারাপ আচরণ', 'Mistreatment'],
};

export function Report() {
  const { t, lang, date, money, pick } = useLang();
  const { user, data, record, say } = useApp();
  const why = useError();
  const from = new URLSearchParams(location.search);
  const [f, setF] = useState({ topic: topics[from.get('topic')] ? from.get('topic') : '', wage: from.get('wage') || '', description: '', audio: null, priority: 'normal', admin_only: false });
  const [done, setDone] = useState(null);
  const put = (k) => (v) => setF((old) => ({ ...old, [k]: v }));
  const me = data.workers[0];
  const short = data.wages.filter(isShort);

  if (done) return <SlipDone {...done} />;
  if (me?.consent_status === 'withdrawn') return <Page title={t('সমস্যা জানান', 'Report a problem')}><Empty>{t('আপনি সম্মতি প্রত্যাহার করেছেন, তাই নতুন তথ্য রাখা হচ্ছে না। আবার শুরু করতে এনজিও কর্মীর সঙ্গে কথা বলুন।', 'You withdrew consent, so nothing new is recorded. Speak to an NGO worker to start again.')}</Empty></Page>;
  const submit = async (e) => {
    e.preventDefault();
    if (f.description.trim().length < 5 && !f.audio) return say(t('মুখে বলুন, অথবা একটু লিখুন কী হয়েছে।', 'Record a message, or write a little about what happened.'), true);
    const kind = topics[f.topic][0];
    const code = newCaseCode();
    try {
      const id = await record(kind, { case_code: code, category: f.topic, description: f.description, audio: f.audio, priority: f.priority, admin_only: f.admin_only, worker_id: user.worker_id,
        ...(kind === 'complaint' && { anonymous: false, ...(f.topic === 'wage' && f.wage && { wage_record_id: f.wage }) }) });
      setDone({ id, kind, code, category: f.topic, garden: pick(data.gardens.find((g) => g.id === me?.garden_id) || {}, 'name') });
      scrollTo(0, 0);
    } catch (err) { say(why(err), true); }
  };
  return <Page title={t('সমস্যা জানান', 'Report a problem')} intro={t('কোন বিষয়ে সমস্যা, ছবিতে চাপুন।', 'Tap the picture that fits your problem.')} action={lang === 'bn' && <SpeakButton clips={reportClips} />}>
    <form onSubmit={submit} className="max-w-3xl space-y-7">
      <div role="radiogroup" aria-label={t('সমস্যার বিষয়', 'Type of problem')} className="grid grid-cols-2 gap-3 sm:grid-cols-4">{Object.entries(topics).map(([k, [, bn, en]]) => { const [Icon, tone] = topicLook(k); return <button key={k} type="button" role="radio" aria-checked={f.topic === k} onClick={() => put('topic')(k)}
        className={`rounded-2xl border-3 px-2 py-5 text-center text-lg font-bold leading-snug ${tones[tone][0]} ${f.topic === k ? 'border-garden' : 'border-transparent hover:border-leaf/50'}`}><Icon size={42} strokeWidth={1.8} className={`mx-auto mb-2 ${tones[tone][1]}`} aria-hidden />{t(bn, en)}</button>; })}</div>
      {f.topic && <>
        {f.topic === 'wage' && short.length > 0 && <Field label={t('কোন দিনের মজুরি', 'Which day’s wages')} optional>{(p) => <select {...p} value={f.wage} onChange={(e) => put('wage')(e.target.value)}><option value="">{t('কোনোটি নয়', 'None of these')}</option>{short.map((w) => <option key={w.id} value={w.id}>{date(w.work_date)}, {t('কম', 'short by')} {money(w.difference)}</option>)}</select>}</Field>}
        <VoiceRecorder value={f.audio} onChange={put('audio')} />
        <Field label={t('অথবা লিখে জানান', 'Or write it')}>{(p) => <textarea {...p} rows="4" maxLength="3000" placeholder={t('কী হয়েছে, কবে থেকে?', 'What happened, and since when?')} value={f.description} onChange={(e) => put('description')(e.target.value)} />}</Field>
        <Choices legend={t('কতটা জরুরি', 'How urgent')} value={f.priority} onChange={put('priority')} options={priorities} />
        <label className="panel flex cursor-pointer items-start gap-3 p-4"><input type="checkbox" className="mt-1 size-6 shrink-0 accent-garden" checked={f.admin_only} onChange={(e) => put('admin_only')(e.target.checked)} /><span><strong>{t('এনজিও কর্মীকে দেখাবেন না', 'Keep this from the NGO worker')}</strong><br /><span className="text-soft">{t('শুধু অ্যাডমিন দেখবেন। অ্যাডমিন আপনার নাম নয়, কার্ডের নম্বর দেখেন।', 'Only the admin will see it. The admin sees your card number, not your name.')}</span></span></label>
        <button className="btn btn-main w-full text-lg sm:w-auto sm:px-10">{t('জমা দিন', 'Send')}</button></>}
    </form></Page>;
}

export function Health() {
  const { t, lang, pick } = useLang();
  const { data } = useApp();
  const [tab, setTab] = useState('health');
  const garden = data.gardens.find((g) => g.id === data.workers[0]?.garden_id);
  const tabs = { health: ['চিকিৎসা', 'Health', 'medical'], water: ['পানি', 'Water', 'water'], sanitation: ['শৌচাগার', 'Toilets', 'sanitation'], other: ['অন্যান্য', 'Other', 'other'] };
  const rows = data.facilities.filter((f) => f.garden_id === garden?.id && f.type === tab);
  const calls = [['999', t('জরুরি সেবা: অ্যাম্বুলেন্স, পুলিশ, ফায়ার সার্ভিস', 'Emergency: ambulance, police, fire service')], ['16263', t('স্বাস্থ্য বাতায়ন: ডাক্তারের পরামর্শ', 'Shasthyo Batayon: advice from a doctor')], ['16357', t('শ্রম হেল্পলাইন: মজুরি ও কাজের অভিযোগ', 'Labour helpline: wage and workplace complaints')]];
  return <Page><Banner image="hill" title={t('স্বাস্থ্য ও সুবিধা', 'Health and services')}>{garden && <p className="mt-2 text-xl text-[#DDF0CF]">{pick(garden, 'name')}, {pick(garden, 'district')}</p>}</Banner>
    <div className="mt-7 grid items-start gap-8 lg:grid-cols-[1.4fr_1fr]"><section>
      <div role="tablist" className="mb-4 flex flex-wrap gap-2">{Object.entries(tabs).map(([k, [bn, en]]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`min-h-12 rounded-full px-5 font-bold ${tab === k ? 'bg-garden text-white' : 'border border-line bg-white'}`}>{t(bn, en)}</button>)}</div>
      <ul className="space-y-3">{rows.map((f) => { const [Icon, tone] = topicLook(tabs[tab][2]); return <li key={f.id} className="panel flex items-center gap-4 p-4"><Tile icon={Icon} tone={tone} size={30} className="size-14" /><div><p className="text-xl font-bold">{pick(f, 'name')}</p><p className="text-soft">{pick(f, 'detail')}</p></div></li>; })}</ul>
      {garden && tab === 'health' && <a className="btn btn-line mt-4" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${t('সরকারি হাসপাতাল', 'government hospital')} ${pick(garden, 'district')}`)}`}><MapPin size={20} aria-hidden />{t('ম্যাপে জেলার হাসপাতাল দেখুন', 'Find district hospitals on the map')}</a>}
      <p className="mt-4 text-[15px] text-soft">{t('বাগানের এই তালিকা নমুনা তথ্য।', 'This garden list is sample data.')}</p>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-t-peach p-5"><p className="text-xl font-bold">{t('এখানে কোনো সমস্যা?', 'Something wrong here?')}</p><Link className="btn btn-main" to={`/app/report${topics[tabs[tab][2]] ? `?topic=${tabs[tab][2]}` : ''}`}>{t('সমস্যা জানান', 'Report it')}</Link></div>
    </section>
      <section><div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl font-extrabold">{t('ফোন করুন', 'Numbers to call')}</h2>{lang === 'bn' && <SpeakButton clips={helplineClips} />}</div><ul className="space-y-3">{calls.map(([n, text]) => <li key={n}><a href={`tel:${n}`} className="flex items-center gap-4 rounded-2xl bg-deep p-4 text-white hover:bg-garden"><Phone className="shrink-0 text-bud" aria-hidden /><span><strong className="text-2xl">{n}</strong><br />{text}</span></a></li>)}</ul></section></div>
  </Page>;
}

export function Profile() {
  const { t, pick, date } = useLang();
  const { user, data, record, say } = useApp();
  const why = useError();
  const me = data.workers[0];
  if (!me) return <Page title={t('প্রোফাইল', 'Profile')}><Empty>{t('তথ্য এখনও আসেনি। সংযোগ এলে আবার দেখুন।', 'Your details have not loaded yet. Try again when connected.')}</Empty></Page>;
  const facts = [[t('কার্ডের নম্বর', 'Card number'), me.worker_code], [t('বাগান', 'Garden'), pick(data.gardens.find((g) => g.id === me.garden_id) || {}, 'name')], [t('ফোন', 'Phone'), me.phone || t('দেওয়া হয়নি', 'Not given')], [t('নিবন্ধন', 'Registered'), date(me.created_at)]];
  const erase = async () => {
    if (!confirm(t('আপনার নাম ও ফোন মুছে যাবে, আর ফেরত আসবে না। মুছবেন?', 'Your name and phone will be erased and cannot be recovered. Erase them?'))) return;
    try { await record('consent_withdraw', { worker_id: me.id }); say(t('নাম ও ফোন মুছে ফেলা হয়েছে', 'Name and phone erased')); } catch (e) { say(why(e), true); }
  };
  return <Page title={t('প্রোফাইল', 'Profile')}><div className="panel max-w-xl overflow-hidden"><img src="/img/leaves.webp" alt="" className="h-32 w-full object-cover" />
    <div className="px-6 pb-4"><Avatar name={me.name || me.worker_code} className="-mt-10 size-20 border-4 border-white text-3xl" /><p className="mt-2 text-2xl font-extrabold">{me.name || t('নাম মুছে ফেলা হয়েছে', 'Name erased')}</p>
      <dl className="mt-3 divide-y divide-line">{facts.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-3"><dt className="text-soft">{k}</dt><dd className="text-right font-semibold">{v}</dd></div>)}</dl></div></div>
    <p className="mt-5 max-w-xl text-soft">{t('তথ্য ভুল থাকলে এনজিও কর্মীকে জানান।', 'If something is wrong, tell your NGO worker.')}</p>
    {me.consent_status === 'given' && <section className="mt-8 max-w-xl rounded-2xl border border-line p-5"><h2 className="text-xl font-bold">{t('আমার নাম মুছে ফেলুন', 'Erase my name')}</h2><p className="mt-1 text-soft">{t('যেকোনো সময় মুছতে পারেন। আগের কেসগুলো নাম ছাড়া থেকে যাবে, নতুন কিছু লেখা যাবে না।', 'You can do this at any time. Earlier cases stay without your name, and nothing new can be recorded.')}</p><button type="button" className="btn mt-3 border border-alarm text-alarm" onClick={erase}>{t('নাম ও ফোন মুছুন', 'Erase name and phone')}</button></section>}
  </Page>;
}
