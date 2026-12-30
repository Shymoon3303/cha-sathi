import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Printer } from 'lucide-react';
import { useLang } from '../lib/i18n.jsx';
import { useApp } from '../lib/store.jsx';
import { statuses } from '../lib/labels.js';
import { Empty, Field, Logo, Page, useWork } from '../ui.jsx';
import { isShort } from '../../../shared/wage.js';
import { today } from './Ngo.jsx';

const sum = (rows, key) => rows.reduce((n, r) => n + r[key], 0);

/** One month of one worker's wages on paper, every day listed. The browser prints it or saves it as a PDF. */
export function Evidence() {
  const { t, num, money, date, month: monthName, pick } = useLang();
  const { user, data } = useApp();
  const work = useWork();
  const [params, setParams] = useSearchParams();
  const worker = data.workers.find((w) => w.id === (user.role === 'worker' ? user.worker_id : params.get('worker')));
  const wages = data.wages.filter((w) => w.worker_id === worker?.id);
  const months = [...new Set(wages.map((w) => w.work_date.slice(0, 7)))].sort().reverse();
  const month = months.includes(params.get('month')) ? params.get('month') : months[0];

  // The browser offers the page title as the PDF's file name.
  useEffect(() => {
    if (!worker || !month) return;
    const old = document.title;
    document.title = `Cha-Sathi ${worker.worker_code} ${month}`;
    return () => { document.title = old; };
  }, [worker?.worker_code, month]); // eslint-disable-line

  const back = user.role === 'worker' ? '/app/wages' : `/app/workers/${worker?.id || ''}`;
  if (!month) return <Page back={back} title={t('প্রমাণ ফাইল', 'Evidence file')}><Empty>{t('এখনও কোনো মজুরি লেখা হয়নি, তাই দেখানোর কিছু নেই।', 'No wages are recorded yet, so there is nothing to show.')}</Empty></Page>;

  const rows = wages.filter((w) => w.work_date.startsWith(month));
  const [y, m] = month.split('-').map(Number);
  const days = Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`).filter((d) => d <= today());
  const short = rows.filter(isShort);
  const ids = new Set(rows.map((r) => r.id));
  const cases = data.cases.filter((c) => ids.has(c.wage_record_id));
  const rates = [...new Map(rows.filter((r) => r.daily_wage).map((r) => [`${r.daily_wage}/${r.target_kg}/${r.extra_rate}`, r])).values()];
  const cell = 'border border-[#B9C9B7] px-2.5 py-1.5 print:py-[1.5px]';
  return <Page back={back} title={<span className="no-print">{t('প্রমাণ ফাইল', 'Evidence file')}</span>} intro={t('ছাপুন, অথবা ছাপার ঘরে “Save as PDF” বেছে ফাইল হিসেবে রাখুন।', 'Print it, or choose “Save as PDF” in the print window to keep a file.')}
    action={<button type="button" className="btn btn-main" onClick={() => print()}><Printer size={20} aria-hidden />{t('ছাপুন বা PDF করুন', 'Print or save as PDF')}</button>}>
    <Field label={t('মাস বেছে নিন', 'Choose a month')} className="no-print mb-5 max-w-xs">{(p) => <select {...p} value={month} onChange={(e) => setParams({ ...(params.get('worker') && { worker: params.get('worker') }), month: e.target.value }, { replace: true })}>{months.map((k) => <option key={k} value={k}>{monthName(k)}</option>)}</select>}</Field>
    <article className="evidence panel p-5 md:p-8 print:border-0 print:p-0 print:text-[10pt] print:leading-[1.35]">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-garden pb-4 print:pb-2">
        <div><Logo /><h2 className="mt-2 text-2xl font-extrabold print:mt-1 print:text-[15pt]">{t(`${monthName(month)} মাসের কাজ ও মজুরির হিসাব`, `Work and wages for ${monthName(month)}`)}</h2></div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4"><dt className="text-soft">{t('শ্রমিক', 'Worker')}</dt><dd className="font-bold">{worker.name || t('নাম মুছে ফেলা হয়েছে', 'Name erased')}</dd><dt className="text-soft">{t('কার্ড', 'Card')}</dt><dd className="font-bold">{worker.worker_code}</dd>
          <dt className="text-soft">{t('বাগান', 'Garden')}</dt><dd className="font-bold">{pick(data.gardens.find((g) => g.id === worker.garden_id) || {}, 'name')}</dd><dt className="text-soft">{t('তৈরির তারিখ', 'Made on')}</dt><dd className="font-bold">{date(today())}</dd></dl>
      </header>
      <p className="my-4 rounded-xl border-2 border-alarm/50 bg-t-rose px-4 py-2 font-bold text-alarm print:my-2 print:py-1">{t('যাচাই করা প্রমাণ নয়। শ্রমিক ও এনজিও কর্মীর লেখা হিসাব।', 'Not verified proof. These figures were entered by the worker and an NGO worker.')}</p>
      <div className="overflow-x-auto"><table className="w-full border-collapse text-left tabular-nums max-md:text-[15px]"><thead><tr className="bg-t-green">
        {[t('তারিখ', 'Date'), t('কাজ', 'Work'), t('পাওনা', 'Due'), t('পেয়েছেন', 'Received'), t('কম', 'Short'), t('কে লিখেছেন', 'Entered by')].map((h, i) => <th key={h} className={`${cell} ${i > 1 && i < 5 ? 'text-right' : ''}`}>{h}</th>)}</tr></thead>
        <tbody>{days.flatMap((d) => {
          const mine = rows.filter((r) => r.work_date === d);
          const label = new Date(`${d}T00:00`).toLocaleDateString(t('bn-BD', 'en-GB'), { day: 'numeric', month: 'long' });
          if (!mine.length) return <tr key={d} className="text-soft"><td className={`${cell} whitespace-nowrap`}>{label}</td><td className={cell} colSpan={5}>{t('কিছু লেখা নেই', 'Nothing recorded')}</td></tr>;
          return mine.map((r) => <tr key={r.id}><td className={`${cell} whitespace-nowrap`}>{label}</td><td className={cell}>{work(r)}</td><td className={`${cell} text-right`}>{money(r.expected_amount)}</td><td className={`${cell} text-right`}>{money(r.received_amount)}</td>
            <td className={`${cell} text-right font-bold ${isShort(r) ? 'text-alarm' : ''}`}>{isShort(r) ? money(r.difference) : '–'}</td>
            <td className={cell}>{r.by_ngo ?? user.role === 'ngo' ? `${t('এনজিও কর্মী', 'NGO worker')} ${r.recorded_by || user.name}` : t('শ্রমিক নিজে', 'The worker')}{r.pending && ` (${t('পাঠানো বাকি', 'not sent yet')})`}</td></tr>);
        })}</tbody>
        <tfoot><tr className="bg-t-green font-extrabold"><td className={cell} colSpan={2}>{t('মোট', 'Total')}</td><td className={`${cell} text-right`}>{money(sum(rows, 'expected_amount'))}</td><td className={`${cell} text-right`}>{money(sum(rows, 'received_amount'))}</td><td className={`${cell} text-right text-alarm`}>{money(sum(short, 'difference'))}</td><td className={cell} /></tr></tfoot></table></div>
      <div className="mt-5 break-inside-avoid space-y-1 print:mt-2"><p className="text-xl font-extrabold print:text-[12pt]">{t(`মোট কম: ${money(sum(short, 'difference'))}`, `Total short: ${money(sum(short, 'difference'))}`)}{short.length > 0 && t(` (${num(short.length)} দিনে)`, ` (over ${short.length} days)`)}</p>
        <p>{t('কেস নম্বর: ', 'Case numbers: ')}<strong>{cases.length ? cases.map((c) => `${c.case_code} (${t(...statuses[c.status])})`).join(', ') : t('এই মাসের মজুরি নিয়ে কোনো কেস করা হয়নি', 'no case has been opened about this month’s wages')}</strong></p>
        {rates.map((r) => <p key={`${r.daily_wage}${r.target_kg}${r.extra_rate}`} className="text-soft">{t(`পাতা তোলার পাওনা ধরা হয়েছে: ${num(r.target_kg, 2)} কেজিতে ${money(r.daily_wage)}, বাড়তি প্রতি কেজি ${money(r.extra_rate)}, কম তুললে আনুপাতিক।`, `Plucking pay worked out at ${money(r.daily_wage)} for ${num(r.target_kg, 2)} kg, ${money(r.extra_rate)} for each extra kg, and in proportion below that.`)}</p>)}</div>
    </article>
  </Page>;
}
