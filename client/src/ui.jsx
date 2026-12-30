import { useCallback, useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Banknote, Check, CheckCircle2, Clock, CloudOff, Droplets, HandHeart, HeartPulse, HelpCircle, Home, Hospital, Inbox, MessageCircle, Pill, Search, Send, ShieldAlert, ShowerHead, Volume2, Wrench, XCircle } from 'lucide-react';
import { useLang } from './lib/i18n.jsx';
import { useApp } from './lib/store.jsx';
import { categoryOf, errorText, kindLabel, priorities, statuses } from './lib/labels.js';
import { daysWaiting, isOverdue } from '../../shared/overdue.js';

export function Logo({ className = '' }) {
  const { t } = useLang();
  return <span className={`inline-flex items-center gap-2 text-xl font-bold ${className}`}><img src="/icon.svg" alt="" width="36" height="36" />{t('চা-সাথী', 'Cha-Sathi')}</span>;
}
export function LangButton({ className = '' }) {
  const { lang, setLang } = useLang();
  return <button type="button" lang={lang === 'bn' ? 'en' : 'bn'} onClick={() => setLang(lang === 'bn' ? 'en' : 'bn')}
    className={`min-h-11 rounded-xl px-3 font-semibold underline underline-offset-4 ${className}`}>{lang === 'bn' ? 'English' : 'বাংলা'}</button>;
}

/** Every topic keeps one colour and one icon across all three panels. */
export const tones = {
  green: ['bg-t-green', 'text-[#1E7F43]'], peach: ['bg-t-peach', 'text-[#C4501B]'], sky: ['bg-t-sky', 'text-[#1F66C1]'],
  lilac: ['bg-t-lilac', 'text-[#5B3FC4]'], rose: ['bg-t-rose', 'text-[#C42B2B]'], sun: ['bg-t-sun', 'text-[#8F5F00]'], aqua: ['bg-t-aqua', 'text-[#0B7A64]'],
};
const looks = {
  wage: [Banknote, 'green'], workplace_safety: [ShieldAlert, 'sun'], healthcare: [HeartPulse, 'rose'], treatment: [MessageCircle, 'lilac'],
  medical: [HeartPulse, 'rose'], medicine: [Pill, 'rose'], facility: [Hospital, 'rose'], water: [Droplets, 'sky'], sanitation: [ShowerHead, 'aqua'],
  housing: [Home, 'peach'], other: [HandHeart, 'lilac'],
};
export function Tile({ icon: Icon, tone, size = 26, className = 'size-12' }) {
  return <span className={`grid shrink-0 place-items-center rounded-xl ${tones[tone].join(' ')} ${className}`}><Icon size={size} aria-hidden /></span>;
}
export const TopicTile = ({ category }) => <Tile icon={looks[category][0]} tone={looks[category][1]} />;
export const topicLook = (category) => looks[category];

export function Stat({ icon: Icon, tone, label, value, strong }) {
  const [bg, fg] = tones[tone];
  return <div className={`rounded-2xl p-4 md:p-5 ${bg}`}><Icon size={30} className={fg} aria-hidden /><dt className="mt-3 leading-snug">{label}</dt><dd className={`text-[1.75rem] font-extrabold leading-tight ${strong ? fg : ''}`}>{value}</dd></div>;
}

/** A photo band with text over it. The dark side of the overlay keeps the words readable. */
export function Banner({ image = 'valley', title, children }) {
  return <section className="on-dark relative isolate overflow-hidden rounded-2xl bg-deep text-white">
    <img src={`/img/${image}.webp`} alt="" className="absolute inset-0 -z-20 size-full object-cover" />
    <div className="absolute inset-0 -z-10 bg-linear-to-r from-deep via-deep/75 to-deep/10" />
    <div className="px-6 py-7 md:px-9 md:py-10"><h1 className="max-w-[24ch] text-3xl font-extrabold md:text-4xl">{title}</h1>{children}</div></section>;
}

export function Avatar({ name, className = 'size-11 text-lg' }) {
  const letter = [...new Intl.Segmenter('bn', { granularity: 'grapheme' }).segment(name || '?')][0].segment;
  return <span aria-hidden className={`grid shrink-0 place-items-center rounded-full bg-bud font-bold text-deep ${className}`}>{letter}</span>;
}

export function Page({ title, intro, action, back, children }) {
  const { t } = useLang();
  return <div className="mx-auto w-full max-w-6xl px-4 py-6 md:px-8 md:py-8">
    {back && <Link to={back} className="no-print mb-3 inline-flex min-h-11 items-center gap-2 font-semibold text-garden"><ArrowLeft size={20} aria-hidden />{t('ফিরে যান', 'Back')}</Link>}
    {title && <div className="no-print mb-6 flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="text-3xl font-extrabold">{title}</h1>{intro && <p className="mt-1 max-w-[60ch] text-soft">{intro}</p>}</div>
      {action}
    </div>}
    {children}
  </div>;
}

/** Wraps one control and ties its label, hint and error to it. */
export function Field({ label, hint, optional, children, className = '' }) {
  const id = useId();
  const { t } = useLang();
  return <div className={className}>
    <label htmlFor={id} className="mb-1 block font-semibold">{label}{optional && <span className="font-normal text-soft"> ({t('না দিলেও চলবে', 'optional')})</span>}</label>
    {children({ id, 'aria-describedby': hint ? `${id}-h` : undefined, className: 'field' })}
    {hint && <p id={`${id}-h`} className="mt-1 text-[15px] text-soft">{hint}</p>}
  </div>;
}

export function Choices({ legend, value, onChange, options }) {
  const { t } = useLang();
  const name = useId();
  return <fieldset><legend className="mb-1 font-semibold">{legend}</legend>
    <div className="flex flex-wrap gap-2">{Object.entries(options).map(([k, label]) =>
      <label key={k} className={`flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border px-4 has-focus-visible:outline-3 has-focus-visible:outline-leaf ${value === k ? 'border-garden bg-garden font-semibold text-white' : 'border-[#7E9385] bg-white'}`}>
        <input type="radio" name={name} className="sr-only" checked={value === k} onChange={() => onChange(k)} />{value === k && <Check size={18} aria-hidden />}{t(...label)}
      </label>)}</div>
  </fieldset>;
}

const look = {
  submitted: [Inbox, 'bg-[#E6EDE3] text-ink'], under_review: [Search, 'bg-t-sky text-[#1A4F94]'],
  more_info: [HelpCircle, 'bg-t-sun text-amber'], verified: [Check, 'bg-t-green text-garden'],
  referred: [Send, 'bg-t-sky text-[#1A4F94]'], action_taken: [Wrench, 'bg-t-green text-garden'],
  resolved: [CheckCircle2, 'bg-garden text-white'], unresolved: [XCircle, 'bg-t-rose text-alarm'],
};
export function Status({ value }) {
  const { t } = useLang();
  const [Icon, cls] = look[value];
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[15px] font-semibold ${cls}`}><Icon size={16} aria-hidden />{t(...statuses[value])}</span>;
}
export function Waiting() {
  const { t } = useLang();
  return <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-t-sun px-2.5 py-1 text-[15px] font-semibold text-amber"><Clock size={16} aria-hidden />{t('পাঠানো বাকি', 'Waiting to send')}</span>;
}

export function CaseList({ cases, empty }) {
  const { t, num, date, pick } = useLang();
  const { user } = useApp();
  const late = (c) => user.role === 'admin' && isOverdue(c); // only the admin can act on it
  if (!cases.length) return <Empty>{empty}</Empty>;
  return <ul className="panel divide-y divide-line overflow-hidden">{cases.map((c) => <li key={c.id} className={late(c) ? 'border-l-[6px] border-l-alarm bg-t-rose' : ''}>
    <Link to={`/app/cases/${c.kind}/${c.id}`} className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 px-4 py-4 -outline-offset-2 hover:bg-mist sm:grid-cols-[auto_1fr_auto]">
      <TopicTile category={c.category} />
      <span className="min-w-0"><span className="text-lg font-bold">{t(...categoryOf(c.kind, c.category))}
        {c.priority !== 'normal' && <span className="ml-2 font-semibold text-alarm">{t(...priorities[c.priority])}</span>}</span>
        {c.voice && <Volume2 size={18} className="ml-2 inline text-soft" aria-label={t('ভয়েস বার্তা আছে', 'Has a voice message')} />}
        <span className="block text-[15px] text-soft">{c.case_code}, {pick(c, 'garden')}, {date(c.created_at)}</span>
        {late(c) && <span className="mt-1 flex items-center gap-1.5 font-bold text-alarm"><Clock size={18} aria-hidden />{t(`${num(daysWaiting(c))} দিন ধরে কেউ দেখেননি`, `Not opened for ${daysWaiting(c)} days`)}</span>}</span>
      <span className="max-sm:col-start-2">{c.pending ? <Waiting /> : <Status value={c.status} />}</span>
    </Link></li>)}</ul>;
}

export function Empty({ children }) {
  return <div className="rounded-2xl border border-dashed bg-white/60 border-[#7E9385] px-5 py-8 text-center text-soft">{children}</div>;
}
export function Notice({ bad, children, className = '' }) {
  return <div role={bad ? 'alert' : undefined} className={`flex gap-3 rounded-xl px-4 py-3 ${bad ? 'bg-t-rose text-alarm' : 'bg-t-sun text-amber'} ${className}`}>
    <AlertTriangle size={20} className="mt-1 shrink-0" aria-hidden /><div className="min-w-0">{children}</div></div>;
}

/** The receipt a worker takes home. It carries no name, so losing it gives nothing away. */
export function Slip({ code, kind, category, garden, day, animate }) {
  const { t, date } = useLang();
  return <div className={`slip w-full max-w-sm ${animate ? 'slip-in' : ''}`}>
    <div className="flex items-center justify-between"><Logo /><span className="text-[15px]">{date(day)}</span></div>
    <div className="dash my-4" />
    <p className="text-soft">{t('আপনার কেস নম্বর', 'Your case number')}</p>
    <p className="text-[2.35rem] font-bold leading-tight tracking-wide tabular-nums whitespace-nowrap">{code}</p>
    <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
      <dt className="text-soft">{t('ধরন', 'Type')}</dt><dd className="font-semibold">{t(...kindLabel[kind])}, {t(...categoryOf(kind, category))}</dd>
      <dt className="text-soft">{t('বাগান', 'Garden')}</dt><dd className="font-semibold">{garden}</dd>
    </dl>
    <div className="dash my-4" />
    <p className="text-[15px]">{t('খবর জানতে এই নম্বর নিয়ে সহায়তা কেন্দ্রে আসুন।', 'Bring this number to the support point to ask for news.')}</p>
  </div>;
}

/** "Plucking, 20 kg", or whatever other work was written. */
export function useWork() {
  const { t, num } = useLang();
  return (r) => (r.work_type === 'plucking' ? `${t('পাতা তোলা', 'Plucking')}, ${num(r.kg, 2)} ${t('কেজি', 'kg')}` : r.task || t('অন্য কাজ', 'Other work'));
}

export function useError() {
  const { t } = useLang();
  return useCallback((e) => t(...errorText(e.code)), [t]);
}

/** Loads one API path; returns the data, any error, and a way to load it again. */
export function useLoad(path) {
  const { api } = useApp();
  const [state, setState] = useState({});
  const load = useCallback(() => api('GET', path).then((data) => setState({ path, data }), (error) => setState((s) => ({ ...s, path, error }))), [api, path]);
  useEffect(() => { load(); }, [load]);
  return { ...(state.path === path ? state : {}), reload: load };
}
export function Loading({ error, reload }) {
  const { t } = useLang();
  const say = useError();
  if (!error) return <p className="py-10 text-center text-soft" role="status">{t('খোলা হচ্ছে…', 'Opening…')}</p>;
  return <Empty><p className="mb-4">{error.code === 'network' && <CloudOff className="mx-auto mb-2" aria-hidden />}{say(error)}</p>
    {reload && <button type="button" className="btn btn-line" onClick={reload}>{t('আবার চেষ্টা করুন', 'Try again')}</button>}</Empty>;
}
