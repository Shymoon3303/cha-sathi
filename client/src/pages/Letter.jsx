import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Phone, Printer } from 'lucide-react';
import { useLang } from '../lib/i18n.jsx';
import { useApp } from '../lib/store.jsx';
import { SpeakButton } from '../lib/Speak.jsx';
import { Empty, Field, Page, useError } from '../ui.jsx';
import { letterFacts } from '../../../shared/letter.js';
import { today } from './Ngo.jsx';

// The letter goes to a government office, so it is always in Bengali, whatever language the screen is in.
const bn = (n, digits = 2) => Number(n).toLocaleString('bn-BD', { maximumFractionDigits: digits });
const taka = (n) => `${bn(n)} টাকা`;
const dateBn = (d) => new Date(`${d}T00:00`).toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' });
const monthBn = (k) => new Date(`${k}-01T00:00`).toLocaleDateString('bn-BD', { month: 'long', year: 'numeric' });
/** For reading aloud: no thousands comma, and paisa said as paisa. */
const spoken = (n) => {
  const paisa = Math.round(n * 100), rest = paisa % 100;
  return `${bn(Math.floor(paisa / 100)).replaceAll(',', '')} টাকা${rest ? ` ${bn(rest)} পয়সা` : ''}`;
};

/** A ready-to-sign letter about one month's short wages, built from the records already entered. */
export function Letter() {
  const { t, month: monthName } = useLang();
  const { user, data, api, say } = useApp();
  const why = useError();
  const [params, setParams] = useSearchParams();
  const [named, setNamed] = useState(true);
  const [handedIn, setHandedIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const self = user.role === 'worker';
  const worker = data.workers.find((w) => w.id === (self ? user.worker_id : params.get('worker')));
  const all = letterFacts(data.wages.filter((w) => w.worker_id === worker?.id)).days;
  const months = [...new Set(all.map((w) => w.work_date.slice(0, 7)))].sort().reverse();
  const month = months.includes(params.get('month')) ? params.get('month') : months[0];

  // The browser offers the page title as the PDF's file name.
  useEffect(() => {
    if (!worker || !month) return;
    const old = document.title;
    document.title = `Cha-Sathi letter ${worker.worker_code} ${month}`;
    return () => { document.title = old; };
  }, [worker?.worker_code, month]); // eslint-disable-line

  const title = t('অভিযোগপত্র', 'Complaint letter');
  const back = self ? '/app/wages' : `/app/workers/${worker?.id || ''}`;
  if (!month) return <Page back={back} title={title}><Empty>{t('কোনো মাসে মজুরি কম লেখা নেই, তাই চিঠির দরকার নেই।', 'No month has short wages recorded, so no letter is needed.')}</Empty></Page>;

  const facts = letterFacts(all.filter((w) => w.work_date.startsWith(month)));
  const garden = data.gardens.find((g) => g.id === worker.garden_id) || {};
  const ids = new Set(facts.days.map((r) => r.id));
  const cases = data.cases.filter((c) => ids.has(c.wage_record_id));
  const sent = cases.filter((c) => !c.pending); // a note needs a case the server already has
  const name = named && worker.name;
  const ofGarden = garden.name?.endsWith('বাগান') ? `${garden.name}ের` : `${garden.name}-এর`;
  const who = `${name ? `আমি ${name}, ` : 'আমি '}${ofGarden} একজন চা শ্রমিক। আমার কার্ড নম্বর ${worker.worker_code}।`;
  const asks = ['বাগানের হাজিরা ও মজুরির খাতার সঙ্গে এই হিসাব মিলিয়ে দেখা হোক।', 'হিসাব ঠিক হলে বাকি মজুরি পরিশোধের ব্যবস্থা করা হোক।', 'এই আবেদনের কারণে আমার কাজ বা মজুরির যেন কোনো ক্ষতি না হয়, তা দেখা হোক।'];
  const aloud = `${who} ${monthBn(month)} মাসে ${bn(facts.days.length)} দিনে আমার পাওনা ছিল ${spoken(facts.due)}, পেয়েছি ${spoken(facts.received)}। মোট ${spoken(facts.short)} কম পেয়েছি। আমার আবেদন। ${asks.join(' ')}`;

  const markHandedIn = async () => {
    setBusy(true);
    try {
      for (const c of sent) await api('POST', `/cases/${c.kind}/${c.id}/notes`, { note: `${monthBn(month)} মাসের অভিযোগপত্র জমা দেওয়া হয়েছে বলে জানানো হলো। তারিখ: ${dateBn(today())}।` });
      setHandedIn(true);
      say(t('কেসের ইতিহাসে লেখা হয়েছে', 'Added to the case history'));
    } catch (e) { say(why(e), true); } finally { setBusy(false); }
  };

  const cell = 'border border-[#B9C9B7] px-2.5 py-1.5 print:py-[2px]';
  return <Page back={back} title={title} intro={t('লেখা হিসাব থেকে চিঠিটি তৈরি। সই করার আগে পড়ুন বা শুনুন।', 'Made from the wages already recorded. Read it or listen to it before signing.')}
    action={<div className="flex flex-wrap gap-3"><SpeakButton text={aloud} voiceLang="bn" /><button type="button" className="btn btn-main" onClick={() => print()}><Printer size={20} aria-hidden />{t('ছাপুন বা PDF করুন', 'Print or save as PDF')}</button></div>}>
    <div className="no-print mb-5 flex flex-wrap items-end gap-5">
      <Field label={t('মাস বেছে নিন', 'Choose a month')} className="w-full max-w-xs">{(p) => <select {...p} value={month} onChange={(e) => { setHandedIn(false); setParams({ ...(params.get('worker') && { worker: params.get('worker') }), month: e.target.value }, { replace: true }); }}>{months.map((k) => <option key={k} value={k}>{monthName(k)}</option>)}</select>}</Field>
      <label className="flex min-h-12 cursor-pointer items-center gap-3 font-semibold"><input type="checkbox" className="size-6 accent-garden" checked={named} onChange={(e) => setNamed(e.target.checked)} />{t('চিঠিতে নাম ও ফোন থাকবে', 'Include name and phone in the letter')}</label>
    </div>

    <article lang="bn" className="evidence panel max-w-3xl space-y-4 p-6 text-lg md:p-10 print:max-w-none print:space-y-3 print:border-0 print:p-0 print:text-[11.5pt] print:leading-[1.5]">
      <p>তারিখ: {dateBn(today())}</p>
      <p>বরাবর<br /><strong>কলকারখানা ও প্রতিষ্ঠান পরিদর্শন অধিদপ্তর</strong><br />সংশ্লিষ্ট কার্যালয়, {garden.district}</p>
      <p><strong>বিষয়: {monthBn(month)} মাসের কম পাওয়া মজুরি যাচাই ও পরিশোধের আবেদন</strong></p>
      <p>মহোদয়,</p>
      <p>{who} আমার লেখা হিসাব অনুযায়ী {monthBn(month)} মাসে {bn(facts.days.length)} দিনে আমি পাওনার চেয়ে মোট <strong>{taka(facts.short)}</strong> কম মজুরি পেয়েছি।</p>
      <table className="w-full border-collapse text-left tabular-nums max-md:text-[15px]"><thead><tr className="bg-t-green">{['তারিখ', 'কাজ', 'পাওনা', 'পেয়েছি', 'কম'].map((h, i) => <th key={h} className={`${cell} ${i > 1 ? 'text-right' : ''}`}>{h}</th>)}</tr></thead>
        <tbody>{facts.days.map((r) => <tr key={r.id}><td className={cell}>{dateBn(r.work_date)}</td><td className={cell}>{r.work_type === 'plucking' ? `পাতা তোলা, ${bn(r.kg)} কেজি` : r.task || 'অন্য কাজ'}</td><td className={`${cell} text-right`}>{taka(r.expected_amount)}</td><td className={`${cell} text-right`}>{taka(r.received_amount)}</td><td className={`${cell} text-right font-bold`}>{taka(r.difference)}</td></tr>)}</tbody>
        <tfoot><tr className="bg-t-green font-extrabold"><td className={cell} colSpan={2}>মোট</td><td className={`${cell} text-right`}>{taka(facts.due)}</td><td className={`${cell} text-right`}>{taka(facts.received)}</td><td className={`${cell} text-right`}>{taka(facts.short)}</td></tr></tfoot></table>
      <div><p>আমার আবেদন:</p><ol className="space-y-1 pl-7 [list-style-type:bengali]">{asks.map((a) => <li key={a}>{a}</li>)}</ol></div>
      <p>সংযুক্তি: {monthBn(month)} মাসের কাজ ও মজুরির হিসাব{cases.length > 0 && `। চা-সাথী কেস নম্বর: ${cases.map((c) => c.case_code).join(', ')}`}</p>
      <div className="grid break-inside-avoid gap-8 pt-8 sm:grid-cols-2 print:grid-cols-2 print:pt-10">
        <p className="border-t border-ink pt-2">আবেদনকারীর সই বা টিপসই<br />{name || `কার্ড ${worker.worker_code}`}{name && worker.phone && <><br />ফোন: {worker.phone}</>}</p>
        <p className="border-t border-ink pt-2">যিনি পড়ে শুনিয়েছেন (প্রয়োজনে)<br />নাম ও সই</p></div>
      <p className="border-t border-line pt-3 text-[15px] text-soft print:text-[9pt]">চা-সাথী দিয়ে তৈরি খসড়া। এতে শ্রমিক ও এনজিও কর্মীর লেখা হিসাব আছে, যাচাই করা প্রমাণ নয়। এটি আইনি পরামর্শ নয়।</p>
    </article>

    <section className="no-print mt-6 max-w-3xl space-y-4 rounded-2xl bg-t-green p-5 md:p-6"><h2 className="text-xl font-extrabold">{t('এরপর কী করবেন', 'What to do next')}</h2>
      <ol className={`space-y-2 pl-6 ${t('[list-style-type:bengali]', 'list-decimal')}`}><li>{t('চিঠি ছেপে সই বা টিপসই দিন।', 'Print the letter and sign it, or add a thumbprint.')}</li>
        <li><Link className="font-bold text-garden underline underline-offset-4" to={`/app/evidence?${new URLSearchParams({ ...(!self && { worker: worker.id }), month })}`}>{t('একই মাসের প্রমাণ ফাইল', 'The evidence file for the same month')}</Link> {t('ছেপে সঙ্গে দিন।', 'should be printed and attached.')}</li>
        <li>{t('দেরি না করে জমা দিন। কোথায় দেবেন জানতে শ্রম হেল্পলাইনে ফোন করুন, অথবা এনজিও কর্মী বা ইউনিয়নের সাহায্য নিন।', 'Hand it in without delay. Call the labour helpline to ask where, or get help from an NGO worker or the union.')}</li></ol>
      <div className="flex flex-wrap gap-3"><a className="btn btn-line" href="tel:16357"><Phone size={20} aria-hidden />{t('১৬৩৫৭ নম্বরে ফোন', 'Call 16357')}</a>
        {sent.length > 0 ? <button type="button" className="btn btn-main" disabled={busy || handedIn} onClick={markHandedIn}><CheckCircle2 size={20} aria-hidden />{handedIn ? t('কেসে লেখা হয়েছে', 'Recorded on the case') : t('জমা দিয়েছি', 'I have handed it in')}</button>
          : cases.length === 0 && <Link className="btn btn-main" to={self ? `/app/report?topic=wage&wage=${facts.days[0].id}` : `/app/complaint?worker=${worker.id}&wage=${facts.days[0].id}`}>{t('চা-সাথীতেও অভিযোগ জানান', 'Also report it in Cha-Sathi')}</Link>}</div>
    </section>
  </Page>;
}
