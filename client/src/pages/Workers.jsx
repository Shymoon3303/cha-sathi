import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FileText, IdCard, Mail, Printer, UserPlus } from 'lucide-react';
import { useLang } from '../lib/i18n.jsx';
import { useApp } from '../lib/store.jsx';
import { Avatar, CaseList, Empty, Logo, Field, Notice, Page, Waiting, useError, useWork } from '../ui.jsx';
import { isShort } from '../../../shared/wage.js';
import { GardenSelect } from './Ngo.jsx';

const nameOf = (w, t) => w.name || t('নাম মুছে ফেলা হয়েছে', 'Name erased');

export function Workers() {
  const { t, pick } = useLang();
  const { data } = useApp();
  const [find, setFind] = useState('');
  const q = find.trim().toLowerCase();
  const rows = data.workers.filter((w) => `${w.name || ''} ${w.worker_code}`.toLowerCase().includes(q));
  return <Page title={t('শ্রমিক', 'Workers')} action={<Link className="btn btn-main" to="new"><UserPlus size={20} aria-hidden />{t('শ্রমিক নিবন্ধন', 'Register a worker')}</Link>}>
    <Field label={t('নাম বা কোড দিয়ে খুঁজুন', 'Search by name or code')} className="mb-5 max-w-md">{(p) => <input {...p} type="search" value={find} onChange={(e) => setFind(e.target.value)} />}</Field>
    {rows.length ? <ul className="panel divide-y divide-line overflow-hidden">{rows.map((w) => <li key={w.id}><Link to={w.id} className="flex flex-wrap items-center gap-4 px-4 py-3.5 -outline-offset-2 hover:bg-mist"><Avatar name={nameOf(w, t)} />
      <span className="mr-auto"><span className="block text-lg font-bold">{nameOf(w, t)}</span><span className="text-[15px] text-soft">{w.worker_code}, {pick(data.gardens.find((g) => g.id === w.garden_id) || {}, 'name')}</span></span>
      {w.pending ? <Waiting /> : w.consent_status === 'withdrawn' && <span className="text-soft">{t('সম্মতি নেই', 'Consent withdrawn')}</span>}</Link></li>)}</ul>
      : <Empty>{q ? t('এই নামে কাউকে পাওয়া যায়নি।', 'No worker matches that search.') : t('এখনও কেউ নিবন্ধিত নন।', 'No workers registered yet.')}</Empty>}
  </Page>;
}

export function WorkerForm() {
  const { t } = useLang();
  const { record, say } = useApp();
  const why = useError();
  const go = useNavigate();
  const [f, setF] = useState({ name: '', phone: '', garden_id: '', consent: false });
  const submit = async (e) => {
    e.preventDefault();
    try { const id = await record('worker', f); say(t('শ্রমিক নিবন্ধিত হয়েছেন', 'Worker registered')); go(`/app/workers/${id}`, { replace: true }); }
    catch (err) { say(why(err), true); }
  };
  return <Page back="/app/workers" title={t('শ্রমিক নিবন্ধন', 'Register a worker')}>
    <form onSubmit={submit} className="panel max-w-2xl space-y-6 p-5 md:p-7">
      <div className="rounded-2xl bg-t-green p-5"><h2 className="text-xl font-bold">{t('আগে শ্রমিককে এটি পড়ে শোনান', 'Read this to the worker first')}</h2>
        <p className="mt-2">{t('“আপনার নাম, বাগান আর সমস্যার কথা আমরা লিখে রাখব। আপনার নাম আমি আর আপনার কেসের দায়িত্বে থাকা এনজিও কর্মী দেখতে পাব। অ্যাডমিন নাম দেখতে চাইলে কারণ লিখতে হবে, আর তা লেখা থাকবে। আপনি না চাইলে কিছুই লিখব না। পরে যেকোনো দিন এসে নাম মুছে ফেলতে বলতে পারবেন।”',
          '“We will write down your name, your garden and your problem. I can see your name, and so can an NGO worker who is following your case. An admin must give a reason to see it, and that is recorded. If you do not want this, we will write nothing. You can come back any day and ask us to erase your name.”')}</p>
        <label className="mt-4 flex min-h-12 cursor-pointer items-center gap-3 font-semibold"><input type="checkbox" required className="size-6 shrink-0 accent-garden" checked={f.consent} onChange={(e) => setF({ ...f, consent: e.target.checked })} />{t('শ্রমিক শুনে সম্মতি দিয়েছেন', 'The worker heard this and agreed')}</label></div>
      <Field label={t('নাম বা যে নামে ডাকা হয়', 'Name, or what they like to be called')}>{(p) => <input {...p} required maxLength="120" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />}</Field>
      <Field label={t('চা বাগান', 'Tea garden')}>{(p) => <GardenSelect {...p} value={f.garden_id} onChange={(v) => setF({ ...f, garden_id: v })} />}</Field>
      <Field label={t('ফোন', 'Phone')} optional hint={t('শ্রমিক নিজে চাইলে তবেই লিখুন।', 'Only if the worker wants to be called.')}>{(p) => <input {...p} type="tel" maxLength="20" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />}</Field>
      <button className="btn btn-main w-full sm:w-auto" disabled={!f.consent}>{t('নিবন্ধন করুন', 'Register worker')}</button>
    </form></Page>;
}

export function WorkerDetail() {
  const { t, pick, date, money } = useLang();
  const { data, record, say } = useApp();
  const why = useError();
  const { id } = useParams();
  const w = data.workers.find((x) => x.id === id);
  const [edit, setEdit] = useState(null);
  const [card, setCard] = useState(null);
  const work = useWork();
  if (!w) return <Page title={t('শ্রমিক', 'Worker')}><Empty>{t('এই শ্রমিককে পাওয়া যায়নি।', 'This worker was not found.')}</Empty></Page>;
  const active = w.consent_status === 'given';
  const wages = data.wages.filter((x) => x.worker_id === id);
  const run = async (type, payload, text) => { try { await record(type, { worker_id: id, ...payload }); say(text); setEdit(null); } catch (e) { say(why(e), true); } };
  const makeCard = async () => {
    // Six random digits, made on this device so it works offline. Shown once, never stored readable.
    const pin = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, '0');
    try { await record('worker_pin', { worker_id: id, pin }); setCard(pin); } catch (e) { say(why(e), true); }
  };
  return <Page back="/app/workers" title={nameOf(w, t)} intro={`${w.worker_code}, ${pick(data.gardens.find((g) => g.id === w.garden_id) || {}, 'name')}${w.phone ? `, ${w.phone}` : ''}`} action={w.pending && <Waiting />}>
    {card && <section className="mb-7"><div className="slip w-full max-w-sm"><Logo /><div className="dash my-4" /><p className="text-soft">{t('কার্ডের নম্বর', 'Card number')}</p><p className="text-3xl font-extrabold">{w.worker_code}</p><p className="mt-3 text-soft">{t('পিন', 'PIN')}</p><p className="text-4xl font-extrabold tracking-[.2em]">{card}</p><div className="dash my-4" /><p className="text-[15px]">{t('পিন কাউকে জানাবেন না।', 'Do not share your PIN with anyone.')}</p></div>
      <div className="no-print mt-4 flex flex-wrap items-center gap-3"><button type="button" className="btn btn-main" onClick={() => print()}><Printer size={20} aria-hidden />{t('কার্ড ছাপুন', 'Print card')}</button><button type="button" className="btn btn-line" onClick={() => setCard(null)}>{t('দেওয়া হয়েছে', 'Done')}</button></div>
      <p className="no-print mt-3 max-w-[56ch] text-soft">{t('পিনটি আর দেখানো হবে না। এই ফোনের তথ্য পাঠানো হলে শ্রমিক প্রবেশ করতে পারবেন।', 'The PIN will not be shown again. The worker can sign in once this device has synced.')}</p></section>}
    {active ? <div className="no-print flex flex-wrap gap-3"><Link className="btn btn-main" to={`/app/wage?worker=${id}`}>{t('মজুরি লিখুন', 'Record wages')}</Link><Link className="btn btn-line" to={`/app/complaint?worker=${id}`}>{t('অভিযোগ নিন', 'Take a complaint')}</Link>
      <button type="button" className="btn btn-line" onClick={() => (!w.has_card || confirm(t('নতুন কার্ড দিলে আগের পিন আর চলবে না। দেবেন?', 'A new card stops the old PIN from working. Continue?'))) && makeCard()}><IdCard size={20} aria-hidden />{w.has_card ? t('নতুন পিন দিন', 'Issue a new PIN') : t('কার্ড ও পিন দিন', 'Give a card and PIN')}</button>
      <button type="button" className="btn text-garden underline" onClick={() => setEdit({ name: w.name, phone: w.phone || '' })}>{t('তথ্য বদলান', 'Edit details')}</button></div>
      : <Notice>{t('শ্রমিক সম্মতি প্রত্যাহার করেছেন। নাম ও ফোন মুছে গেছে, নতুন কিছু লেখা যাবে না।', 'This worker withdrew consent. Their name and phone are erased and nothing new can be recorded.')}</Notice>}
    {edit && <form className="panel mt-5 max-w-xl space-y-4 p-5" onSubmit={(e) => { e.preventDefault(); run('worker_update', edit, t('তথ্য বদলানো হয়েছে', 'Details updated')); }}>
      <Field label={t('নাম', 'Name')}>{(p) => <input {...p} required maxLength="120" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />}</Field>
      <Field label={t('ফোন', 'Phone')} optional>{(p) => <input {...p} type="tel" maxLength="20" value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} />}</Field>
      <div className="flex gap-3"><button className="btn btn-main">{t('বদল জমা রাখুন', 'Save changes')}</button><button type="button" className="btn btn-line" onClick={() => setEdit(null)}>{t('থাক', 'Cancel')}</button></div></form>}
    <div className="mb-3 mt-10 flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl font-bold">{t('মজুরির ইতিহাস', 'Wage history')}</h2>{wages.length > 0 && <div className="flex flex-wrap gap-3"><Link className="btn btn-line" to={`/app/evidence?worker=${id}`}><FileText size={20} aria-hidden />{t('প্রমাণ ফাইল', 'Evidence file')}</Link>
      {wages.some(isShort) && <Link className="btn btn-line" to={`/app/letter?worker=${id}`}><Mail size={20} aria-hidden />{t('অভিযোগপত্র বানান', 'Make a complaint letter')}</Link>}</div>}</div>
    {wages.length ? <div className="panel overflow-x-auto"><table className="w-full min-w-[30rem] text-left tabular-nums"><thead className="border-b border-line text-soft"><tr>{[t('তারিখ', 'Date'), t('কাজ', 'Work'), t('পাওয়ার কথা', 'Expected'), t('পেয়েছেন', 'Received'), t('পার্থক্য', 'Difference')].map((h, i) => <th key={h} className={`px-4 py-3 font-semibold ${i > 1 ? 'text-right' : ''}`}>{h}</th>)}</tr></thead>
      <tbody className="divide-y divide-line">{wages.map((x) => <tr key={x.id}><td className="px-4 py-3">{date(x.work_date)}</td><td className="px-4 py-3">{work(x)}</td><td className="px-4 py-3 text-right">{money(x.expected_amount)}</td><td className="px-4 py-3 text-right">{money(x.received_amount)}</td><td className={`px-4 py-3 text-right font-semibold ${isShort(x) ? 'text-alarm' : ''}`}>{money(x.difference)}</td></tr>)}</tbody></table></div>
      : <Empty>{t('এখনও কোনো মজুরি লেখা হয়নি।', 'No wages recorded yet.')}</Empty>}
    <h2 className="mb-3 mt-10 text-2xl font-bold">{t('কেস', 'Cases')}</h2>
    <CaseList cases={data.cases.filter((c) => c.worker_id === id)} empty={t('এই শ্রমিকের কোনো কেস নেই।', 'This worker has no cases.')} />
    {active && <section className="mt-12 border-t border-line pt-6"><h2 className="text-xl font-bold">{t('সম্মতি প্রত্যাহার', 'Withdraw consent')}</h2><p className="mt-1 max-w-[60ch] text-soft">{t('শ্রমিক চাইলে নাম ও ফোন মুছে ফেলুন। আগের কেসগুলো নাম ছাড়া থেকে যাবে।', 'If the worker asks, erase their name and phone. Earlier cases stay, without a name.')}</p>
      <button type="button" className="btn mt-3 border border-alarm text-alarm" onClick={() => confirm(t('নাম ও ফোন মুছে যাবে, আর ফেরত আসবে না। মুছবেন?', 'The name and phone will be erased and cannot be recovered. Erase them?')) && run('consent_withdraw', {}, t('নাম ও ফোন মুছে ফেলা হয়েছে', 'Name and phone erased'))}>{t('নাম ও ফোন মুছুন', 'Erase name and phone')}</button></section>}
  </Page>;
}
