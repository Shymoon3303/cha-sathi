import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CircleUserRound, LayoutDashboard, Users } from 'lucide-react';
import { useLang } from '../lib/i18n.jsx';
import { useApp } from '../lib/store.jsx';
import { roles } from '../lib/labels.js';
import { Field, LangButton, Logo, Notice, useError } from '../ui.jsx';

const icons = { worker: CircleUserRound, ngo: Users, admin: LayoutDashboard };

export default function Login() {
  const { t } = useLang();
  const { signIn, config, online, forcedOffline, setForced } = useApp();
  const say = useError();
  const [params] = useSearchParams();
  const [role, setRole] = useState(icons[params.get('as')] ? params.get('as') : 'worker');
  const [form, setForm] = useState({ login: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const secure = window.isSecureContext;
  const worker = role === 'worker';
  const demo = config.accounts?.find((a) => a.role === role);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try { await signIn(form.login, form.password); }
    catch (err) { setError(say(err)); setBusy(false); }
  };
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const quiet = 'text-white/90';
  return <div className="on-dark relative isolate flex min-h-dvh flex-col bg-deep text-white">
    <picture className="fixed inset-0 -z-20"><source media="(min-width: 768px)" srcSet="/img/hill-wide.webp" />
      <img src="/img/hill.webp" alt="" className="size-full object-cover" onError={(e) => { e.currentTarget.hidden = true; }} /></picture>
    <div className="login-shade fixed inset-0 -z-10" />
    <header className="flex items-start justify-between gap-4 px-4 pt-4 md:px-8 md:pt-6 min-[1200px]:absolute min-[1200px]:inset-x-0 min-[1200px]:top-0">
      <div><Link to="/" className="inline-block"><Logo /></Link>
        <p className="mt-1 text-[17px] leading-snug font-medium min-[1200px]:max-w-[13rem]">{t('আপনার কথা, আপনার হিসাব, আপনার হাতে', 'Your words, your wages, in your hands').split(/(?<=,) /).map((part) => <span key={part}><span className="whitespace-nowrap">{part}</span>{' '}</span>)}</p></div>
      <LangButton /></header>
    <main className="m-auto w-full max-w-[46rem] px-3 py-5 sm:px-4">
      <div className="rounded-3xl border border-white/25 bg-deep/58 p-5 backdrop-blur-[2px] sm:p-7">
        <h1 className="text-center text-[1.75rem] font-extrabold">{t('কে প্রবেশ করছেন?', 'Who is signing in?')}</h1>
        <div role="radiogroup" aria-label={t('প্যানেল বেছে নিন', 'Choose a panel')} className="mt-3 grid grid-cols-3 gap-2 sm:gap-3">{Object.entries(icons).map(([r, Icon]) =>
          <button key={r} type="button" role="radio" aria-checked={role === r} onClick={() => { setRole(r); setForm({ login: '', password: '' }); setError(''); }}
            className={`flex items-center justify-center gap-2 rounded-xl border px-2 py-3 font-bold max-sm:flex-col max-sm:gap-1 max-sm:py-2.5 ${role === r ? 'border-bud bg-bud text-deep' : 'border-white/45 bg-white/10 hover:bg-white/20'}`}><Icon size={26} strokeWidth={1.8} aria-hidden />{t(...roles[r])}</button>)}</div>
        {!secure && <Notice bad className="mt-4">{t('এই ঠিকানায় তথ্য নিরাপদে রাখা যায় না। https ঠিকানা বা localhost দিয়ে খুলুন।', 'This address cannot store records safely. Open the app over https or on localhost.')}</Notice>}
        {!online && <Notice className="mt-4">{t('ইন্টারনেট নেই। এই ফোনে আগে প্রবেশ করে থাকলে একইভাবে ঢুকতে পারবেন।', 'No internet. If you have signed in on this device before, you still can.')}
          {forcedOffline && <button type="button" className="block font-semibold underline" onClick={() => setForced(false)}>{t('সংযোগ চালু করুন', 'Turn the connection back on')}</button>}</Notice>}
        <form onSubmit={submit} className="mt-4 grid gap-x-4 gap-y-3 sm:grid-cols-2 [&_.text-soft]:text-white/90">
          <Field label={worker ? t('কার্ডের নম্বর', 'Card number') : t('ইমেইল', 'Email')} hint={worker ? t('কার্ডে লেখা আছে, যেমন W-1A2B3C4D', 'It is on your card, like W-1A2B3C4D') : undefined}>{(p) => <input {...p} type={worker ? 'text' : 'email'} autoCapitalize={worker ? 'characters' : 'none'} autoComplete="username" required value={form.login} onChange={set('login')} />}</Field>
          <Field label={worker ? t('৬ সংখ্যার পিন', '6-digit PIN') : t('পাসওয়ার্ড', 'Password')}>{(p) => <input {...p} type="password" inputMode={worker ? 'numeric' : undefined} maxLength={worker ? 6 : 72} autoComplete="current-password" required value={form.password} onChange={set('password')} />}</Field>
          {error && <Notice bad className="sm:col-span-2">{error}</Notice>}
          <button className="btn w-full bg-bud text-lg text-deep hover:bg-white disabled:opacity-70 sm:col-span-2" disabled={busy || !secure}>{busy ? t('খোলা হচ্ছে…', 'Signing in…') : t('প্রবেশ করুন', 'Sign in')}</button>
        </form>
        {demo && <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-white/25 pt-3"><p><strong>{t('নমুনা অ্যাকাউন্ট', 'Demo account')}</strong> <span className={`ml-1 ${quiet}`}>{demo.login_id}</span></p>
          <button type="button" className="btn min-h-11 border border-white/70 hover:bg-white hover:text-deep" onClick={() => setForm({ login: demo.login_id, password: demo.password })}>{t('ঘর পূরণ করুন', 'Fill in the form')}</button></div>}
        {worker && <p className={`mt-3 text-[15px] ${quiet}`}>{t('কার্ড নেই বা পিন ভুলে গেছেন? আপনার এলাকার এনজিও কর্মীর কাছে নতুন কার্ড নিন।', 'No card, or forgot your PIN? Ask your local NGO worker for a new one.')}</p>}
      </div>
    </main>
  </div>;
}
