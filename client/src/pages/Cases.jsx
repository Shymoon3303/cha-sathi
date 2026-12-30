import { useEffect, useState } from 'react';
import { Check, CircleDot, ThumbsDown, ThumbsUp } from 'lucide-react';
import { useParams } from 'react-router-dom';
import { useLang } from '../lib/i18n.jsx';
import { useApp } from '../lib/store.jsx';
import { categoryOf, kindLabel, priorities, roles, statuses } from '../lib/labels.js';
import { SpeakButton } from '../lib/Speak.jsx';
import { caseClips } from '../../../shared/voice.js';
import { CaseList, Choices, Field, Loading, Notice, Page, Slip, Status, TopicTile, Waiting, useError, useLoad, useWork } from '../ui.jsx';
import { VoicePlayer } from '../lib/Voice.jsx';
import { WageSum } from './Ngo.jsx';
import { isOverdue } from '../../../shared/overdue.js';

const groups = {
  open: [['চলমান', 'Open'], (c) => !['resolved', 'unresolved'].includes(c.status)],
  closed: [['শেষ হয়েছে', 'Closed'], (c) => ['resolved', 'unresolved'].includes(c.status)],
  waiting: [['পর্যালোচনা বাকি', 'Not reviewed'], (c) => c.status === 'submitted'],
  overdue: [['দেরি হচ্ছে', 'Late'], (c) => isOverdue(c)],
  all: [['সব', 'All'], () => true],
};
const adminOnly = ['waiting', 'overdue'];

export function Cases() {
  const { user } = useApp();
  // Tea workers and NGO workers read their cases from the device, so the list works offline.
  return user.role === 'admin' ? <RemoteCases /> : <LocalCases />;
}
function LocalCases() { return <CaseBrowser cases={useApp().data.cases} />; }
function RemoteCases() {
  const { t } = useLang();
  const { data, error, reload } = useLoad('/cases');
  if (!data) return <Page title={t('কেস', 'Cases')}><Loading error={error} reload={reload} /></Page>;
  return <CaseBrowser cases={data} />;
}
function CaseBrowser({ cases }) {
  const { t } = useLang();
  const { user } = useApp();
  const [group, setGroup] = useState(() => { const show = new URLSearchParams(location.search).get('show'); return user.role === 'admin' && adminOnly.includes(show) ? show : 'open'; });
  const [find, setFind] = useState('');
  const options = Object.fromEntries(Object.entries(groups).filter(([k]) => !adminOnly.includes(k) || user.role === 'admin').map(([k, v]) => [k, v[0]]));
  const test = groups[group][1];
  const rows = cases.filter((c) => test(c) && c.case_code.toLowerCase().includes(find.trim().toLowerCase()));
  return <Page title={user.role === 'worker' ? t('আমার কেস', 'My cases') : user.role === 'admin' ? t('অভিযোগ ব্যবস্থাপনা', 'Case management') : t('কেস', 'Cases')}>
    <div className="mb-5 grid items-end gap-4 md:grid-cols-[auto_1fr]"><Choices legend={t('কোনগুলো দেখবেন', 'Show')} value={group} onChange={setGroup} options={options} />
      <Field label={t('কেস নম্বর দিয়ে খুঁজুন', 'Search by case number')}>{(p) => <input {...p} type="search" autoCapitalize="characters" placeholder="CS-" value={find} onChange={(e) => setFind(e.target.value)} />}</Field></div>
    <CaseList cases={rows} empty={!cases.length ? t('এখনও কোনো কেস নেই।', 'No cases yet.') : t('এখানে দেখানোর মতো কোনো কেস নেই।', 'No cases match.')} />
  </Page>;
}

/** Where the case stands on the six-step path. */
function Track({ status }) {
  const { t } = useLang();
  const step = { submitted: 0, under_review: 1, more_info: 2, verified: 2, referred: 3, action_taken: 4, resolved: 5, unresolved: 5 }[status];
  const names = ['submitted', 'under_review', status === 'more_info' ? 'more_info' : 'verified', 'referred', 'action_taken', status === 'unresolved' ? 'unresolved' : 'resolved'];
  return <ol className="panel isolate grid p-5 sm:grid-cols-6 sm:gap-0">{names.map((s, i) => <li key={s} aria-current={i === step ? 'step' : undefined} className="relative flex items-center gap-3 max-sm:pb-4 max-sm:last:pb-0 sm:flex-col sm:text-center">
    {i > 0 && <span aria-hidden className={`absolute max-sm:left-[17px] max-sm:-top-4 max-sm:h-4 max-sm:w-1 sm:right-1/2 sm:top-4 sm:h-1 sm:w-full ${i <= step ? 'bg-leaf' : 'bg-line'}`} />}
    <span className={`relative z-10 grid size-9 shrink-0 place-items-center rounded-full ${i < step || (i === step && step === 5 && s === 'resolved') ? 'bg-leaf text-white' : i === step ? 'bg-[#1F66C1] text-white' : 'bg-line'}`}>{i < step || (i === step && s === 'resolved') ? <Check size={20} aria-hidden /> : i === step && <CircleDot size={20} aria-hidden />}</span>
    <span className={`leading-snug sm:max-w-[13ch] ${i === step ? 'font-extrabold' : i > step ? 'text-soft' : 'font-semibold'}`}>{t(...statuses[s])}</span></li>)}</ol>;
}

export function CaseDetail() {
  const { kind, id } = useParams();
  const { data, user } = useApp();
  const local = user.role !== 'admin' ? data.cases.find((c) => c.id === id) : null;
  if (local?.pending) return <CaseView c={{ ...local, updates: [] }} />;
  return <RemoteCase key={id} kind={kind} id={id} local={local} />;
}
function RemoteCase({ kind, id, local }) {
  const { t } = useLang();
  const { data, error, reload } = useLoad(`/cases/${kind}/${id}`);
  if (data) return <CaseView c={data} reload={reload} />;
  if (local && error?.code === 'network') return <CaseView c={{ ...local, updates: [] }} offline />;
  return <Page title={t('কেস', 'Case')}><Loading error={error} reload={reload} /></Page>;
}

function CaseView({ c, reload, offline }) {
  const { t, lang, date, time, pick } = useLang();
  const { user, queue } = useApp();
  const answering = queue.some((q) => q.type === 'case_answer' && q.status === 'pending' && q.payload?.case_id === c.id);
  const work = useWork();
  const facts = [
    [t('ধরন', 'Type'), `${t(...kindLabel[c.kind])}, ${t(...categoryOf(c.kind, c.category))}`],
    [t('বাগান', 'Garden'), pick(c, 'garden')],
    [t('জরুরি মাত্রা', 'Urgency'), t(...priorities[c.priority])],
    [t('লেখার তারিখ', 'Recorded'), date(c.recorded_at)],
    [t('শ্রমিক', 'Worker'), c.anonymous ? t('নাম প্রকাশে অনিচ্ছুক', 'Anonymous') : !c.worker_code ? t('পুরো লাইন বা বাগান', 'The community')
      : c.worker?.name ? `${c.worker.name}${c.worker.phone ? `, ${c.worker.phone}` : ''} (${c.worker_code})` : c.worker_code],
    ...(c.recorded_by ? [[t('লিখেছেন', 'Recorded by'), c.recorded_role === 'worker' ? t('শ্রমিক নিজে', 'The worker') : c.recorded_by]] : []),
    ...(c.status === 'resolved' ? [[t('শ্রমিকের উত্তর', 'Worker’s answer'), c.worker_answer === 'yes' ? (c.answered_role === 'ngo' ? t('হ্যাঁ, মিটেছে (এনজিও কর্মী লিখেছেন)', 'Yes, solved (entered by the NGO worker)') : t('হ্যাঁ, মিটেছে', 'Yes, solved')) : t('এখনও দেননি', 'Not yet')]] : []),
    ...(c.pending ? [] : [[t('খোঁজ রাখছেন', 'Following up'), c.follow_up || t('শুধু অ্যাডমিন', 'Admin only')]]),
  ];
  return <Page back="/app/cases" title={<span className="flex items-center gap-4"><TopicTile category={c.category} />{c.case_code}</span>} action={c.pending ? <Waiting /> : <Status value={c.status} />}>
    <div className="no-print space-y-8">
      {offline && <Notice>{t('সংযোগ নেই, তাই শেষবার পাওয়া তথ্য দেখানো হচ্ছে। ইতিহাস দেখতে সংযোগ লাগবে।', 'You are offline, so this is the last copy received. The history needs a connection.')}</Notice>}
      {user.role === 'worker' && lang === 'bn' && <SpeakButton clips={caseClips(c, !c.worker_answer && !answering)} />}
      <Track status={c.status} />
      {user.role !== 'admin' && !c.pending && <Answer c={c} reload={reload} />}
      {user.role === 'admin' && c.worker_answer === 'no' && c.status !== 'resolved' && <Notice bad>{t('শ্রমিক জানিয়েছেন, আগের সমাধানে সমস্যা মেটেনি। কেসটি আবার দেখতে হবে।', 'The worker says the last fix did not solve it. This case needs another look.')}</Notice>}
      <div className="grid items-start gap-8 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-8">
          <section><h2 className="mb-2 text-2xl font-bold">{t('কী হয়েছে', 'What happened')}</h2>{c.description && <p className="whitespace-pre-wrap text-lg">{c.description}</p>}{c.voice && !offline && <div className="mt-3"><VoicePlayer path={`/cases/${c.kind}/${c.id}/voice`} pending={c.audio} />{user.role === 'admin' && <p className="mt-2 text-[15px] text-soft">{t('শুনলে কার্যবিবরণীতে লেখা থাকবে।', 'Listening is recorded in the audit log.')}</p>}</div>}</section>
          {c.wage && <section><h2 className="mb-2 text-2xl font-bold">{t('মজুরির হিসাব', 'Wage record')}</h2><p className="mb-3 text-soft">{date(c.wage.work_date)}, {work(c.wage)}</p><WageSum expected={c.wage.expected_amount} received={c.wage.received_amount} />{c.wage.note && <p className="mt-2">{c.wage.note}</p>}</section>}
          {reload && user.role === 'admin' && <Review key={c.status} c={c} reload={reload} />}
          {reload && user.role === 'admin' && <Assign key={c.assigned_to} c={c} reload={reload} />}
          {reload && <AddNote c={c} reload={reload} />}
        </div>
        <dl className="panel divide-y divide-line px-4">{facts.map(([k, v]) => <div key={k} className="grid grid-cols-[7.5rem_1fr] gap-3 py-3"><dt className="text-soft">{k}</dt><dd className="min-w-0 break-words font-semibold">{v}</dd></div>)}</dl>
      </div>
      {c.updates.length > 0 && <section><h2 className="mb-4 text-2xl font-bold">{t('কেসের ইতিহাস', 'Case history')}</h2>
        <ol className="border-l-2 border-leaf">{[...c.updates].reverse().map((u) => <li key={u.id} className="relative pb-6 pl-6 last:pb-0"><span aria-hidden className="absolute -left-[7px] top-2 size-3 rounded-full bg-leaf" />
          <p className="font-semibold">{u.action === 'status' ? t(...statuses[u.status]) : u.action === 'assigned' ? t(`খোঁজ রাখবেন ${u.note}`, `${u.note} will follow up`) : u.action === 'answer_yes' ? t('হ্যাঁ, সমস্যা মিটেছে', 'Yes, it is solved') : u.action === 'answer_no' ? t('না, সমস্যা মেটেনি। আবার পর্যালোচনায়', 'No, not solved. Back to review') : u.action === 'feedback' ? t('শ্রমিকের মতামত', 'Worker feedback') : t('নোট', 'Note')}</p>
          {u.note && u.action !== 'assigned' && <p className="max-w-[70ch] whitespace-pre-wrap">{u.note}</p>}
          <p className="text-[15px] text-soft">{u.by_role === 'worker' ? t(...roles.worker) : `${u.by_name} (${t(...roles[u.by_role])})`}, {time(u.created_at)}</p></li>)}</ol></section>}
    </div>
    {user.role !== 'admin' && <section className="mt-10"><h2 className="no-print mb-3 text-2xl font-bold">{t('কেস নম্বরের কাগজ', 'Case number slip')}</h2><Slip code={c.case_code} kind={c.kind} category={c.category} garden={pick(c, 'garden')} day={c.recorded_at} /><button type="button" className="no-print btn btn-line mt-4" onClick={() => print()}>{t('কাগজ ছাপুন', 'Print slip')}</button></section>}
  </Page>;
}

/** "Solved" is the admin's word. This asks for the worker's. It is saved like any record, so it works offline. */
function Answer({ c, reload }) {
  const { t } = useLang();
  const { user, queue, record, say } = useApp();
  const why = useError();
  const [note, setNote] = useState('');
  const [sent, setSent] = useState(null);
  const [again, setAgain] = useState(false);
  const row = queue.find((q) => q.client_id === sent) || queue.find((q) => q.type === 'case_answer' && q.status === 'pending' && q.payload?.case_id === c.id);
  useEffect(() => { if (row?.status === 'synced' && sent) { setSent(null); reload?.(); } }, [row?.status]); // eslint-disable-line
  const self = user.role === 'worker';
  if (row?.status === 'pending') return <Notice>{t('উত্তরটি এই ফোনে জমা আছে। সংযোগ এলে নিজে থেকেই যাবে।', 'The answer is saved on this device and will be sent when there is a connection.')}</Notice>;
  if (c.status !== 'resolved') return null;
  // The worker can overrule an answer someone else gave for them.
  const overrule = self && c.worker_answer === 'yes' && c.answered_role === 'ngo';
  if (c.worker_answer && !overrule) return null;
  if (overrule && !again) return <Notice>{t('এনজিও কর্মী আপনার হয়ে লিখেছেন, সমস্যা মিটেছে।', 'An NGO worker recorded for you that this is solved.')} <button type="button" className="font-bold underline" onClick={() => setAgain(true)}>{t('এটি ঠিক নয়', 'That is not right')}</button></Notice>;
  const answer = async (solved) => {
    try { setSent(await record('case_answer', { kind: c.kind, case_id: c.id, case_code: c.case_code, solved, note })); say(solved ? t('উত্তর জমা হয়েছে', 'Answer saved') : t('কেসটি আবার পর্যালোচনায় যাচ্ছে', 'The case is going back to review')); }
    catch (e) { say(why(e), true); }
  };
  return <section className="rounded-2xl bg-t-sun p-5 md:p-7"><h2 className="text-2xl font-extrabold">{self ? t('সমস্যাটি কি সত্যিই মিটেছে?', 'Is this problem really solved?') : t('শ্রমিককে জিজ্ঞেস করুন: সমস্যাটি কি সত্যিই মিটেছে?', 'Ask the worker: is this problem really solved?')}</h2>
    <p className="mt-1">{self ? t('অ্যাডমিন লিখেছেন সমাধান হয়েছে। “না” বললে কেসটি আবার দেখা হবে।', 'The admin marked it solved. If you say no, it will be looked at again.') : t('শ্রমিকের ফোন না থাকলে তাঁর উত্তর এখানে লিখুন। আপনি লিখেছেন, তা ইতিহাসে থাকবে।', 'If the worker has no phone, enter their answer here. The history will show that you entered it.')}</p>
    <Field label={t('কিছু বলার থাকলে', 'Anything to add')} optional className="mt-4 max-w-xl">{(p) => <input {...p} maxLength="1000" value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
    <div className="mt-4 flex flex-wrap gap-3">{!overrule && <button type="button" className="btn btn-main px-8 text-xl" onClick={() => answer(true)}><ThumbsUp aria-hidden />{t('হ্যাঁ, মিটেছে', 'Yes, solved')}</button>}
      <button type="button" className="btn border-2 border-alarm bg-white px-8 text-xl text-alarm" onClick={() => answer(false)}><ThumbsDown aria-hidden />{t('না, মেটেনি', 'No, not solved')}</button></div></section>;
}

function useAction(reload) {
  const { api, say } = useApp();
  const why = useError();
  const [busy, setBusy] = useState(false);
  const run = async (path, body, done) => {
    setBusy(true);
    try { await api('POST', path, body); say(done); await reload(); return true; } catch (e) { say(why(e), true); return false; } finally { setBusy(false); }
  };
  return [run, busy];
}

function Review({ c, reload }) {
  const { t } = useLang();
  const [run, busy] = useAction(reload);
  const [next, setNext] = useState(c.next.length === 1 ? c.next[0] : '');
  const [note, setNote] = useState('');
  if (!c.next.length) return null;
  const ask = {
    more_info: ['কোন তথ্য দরকার', 'What information is needed'], verified: ['কীভাবে যাচাই করলেন', 'How you verified it'],
    referred: ['কোথায় পাঠালেন, কেন', 'Where you referred it, and why'], action_taken: ['কী ব্যবস্থা হলো', 'What was done'],
    resolved: ['কীভাবে সমাধান হলো', 'How it was resolved'], unresolved: ['কেন সমাধান হলো না', 'Why it was not resolved'],
  }[next];
  return <form className="space-y-5 rounded-2xl bg-t-green p-5" onSubmit={(e) => { e.preventDefault(); run(`/cases/${c.kind}/${c.id}/status`, { status: next, note }, t('অবস্থা বদলানো হয়েছে', 'Status updated')); }}>
    <Choices legend={t('পরের ধাপ', 'Next step')} value={next} onChange={setNext} options={Object.fromEntries(c.next.map((s) => [s, statuses[s]]))} />
    {ask && <Field label={t(...ask)} hint={t('শ্রমিক ও এনজিও কর্মী এই লেখা দেখবেন।', 'The worker and the NGO worker will read this.')}>{(p) => <textarea {...p} rows="3" required maxLength="3000" value={note} onChange={(e) => setNote(e.target.value)} />}</Field>}
    <button className="btn btn-main" disabled={busy || !next}>{t('অবস্থা বদলান', 'Update status')}</button></form>;
}

function Assign({ c, reload }) {
  const { t } = useLang();
  const { data: users } = useLoad('/admin/users');
  const [run, busy] = useAction(reload);
  const [ngo, setNgo] = useState(c.assigned_to || '');
  return <form className="panel space-y-4 p-5" onSubmit={(e) => { e.preventDefault(); run(`/cases/${c.kind}/${c.id}/assign`, { ngo_id: ngo }, t('খোঁজ রাখার দায়িত্ব দেওয়া হয়েছে', 'Follow-up set')); }}>
    <Field label={t('শ্রমিকের খোঁজ রাখবেন কে', 'Who follows up with the worker')} hint={c.assigned_to ? t('এই এনজিও কর্মী কেসটি ও শ্রমিকের নাম দেখতে পান।', 'This NGO worker can open the case and see the worker’s name.') : t('শ্রমিক এটি এনজিও কর্মীর কাছ থেকে গোপন রাখতে চেয়ে থাকতে পারেন। দেওয়ার আগে ভেবে নিন।', 'The worker may have asked to keep this from NGO workers. Think before you share it.')}>{(p) => <select {...p} required value={ngo} onChange={(e) => setNgo(e.target.value)}><option value="">{t('এনজিও কর্মী বেছে নিন', 'Choose an NGO worker')}</option>{(users || []).filter((u) => u.role === 'ngo' && u.active).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>}</Field>
    <button className="btn btn-main" disabled={busy || !ngo || ngo === c.assigned_to}>{t('দায়িত্ব দিন', 'Set follow-up')}</button></form>;
}

function AddNote({ c, reload }) {
  const { t } = useLang();
  const { user } = useApp();
  const [run, busy] = useAction(reload);
  const [note, setNote] = useState('');
  const [type, setType] = useState('note');
  return <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (await run(`/cases/${c.kind}/${c.id}/notes`, { note, feedback: type === 'feedback' }, t('নোট যোগ হয়েছে', 'Note added'))) setNote(''); }}>
    {user.role === 'ngo' && <Choices legend={t('কী যোগ করবেন', 'What are you adding')} value={type} onChange={setType} options={{ note: ['আরও তথ্য', 'More information'], feedback: ['শ্রমিকের মতামত', 'Worker feedback'] }} />}
    <Field label={t('নোট', 'Note')}>{(p) => <textarea {...p} rows="2" required minLength="2" maxLength="3000" value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
    <button className="btn btn-line" disabled={busy}>{t('নোট যোগ করুন', 'Add note')}</button></form>;
}
