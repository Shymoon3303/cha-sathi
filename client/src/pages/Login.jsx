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

  return <div className="min-h-dvh lg:grid lg:grid-cols-[1fr_1.05fr]">
    <aside className="on-dark relative isolate overflow-hidden bg-deep text-white max-lg:h-40"><img src="/img/hill.webp" alt="" className="absolute inset-0 -z-20 size-full object-cover" />
      <div className="absolute inset-0 -z-10 bg-linear-to-t from-deep via-deep/45 to-deep/20" />
      <div className="flex h-full flex-col justify-between p-5 lg:p-10"><Link to="/" className="self-start"><Logo /></Link>
        <p className="max-w-[16ch] text-5xl font-extrabold leading-tight max-lg:hidden">{t('আপনার কথা, আপনার হিসাব, আপনার হাতে', 'Your words, your wages, in your hands')}</p></div></aside>
    <main className="mx-auto w-full max-w-xl px-4 py-8 lg:self-center lg:px-10">
      <div className="flex items-center justify-between"><h1 className="text-3xl font-extrabold">{t('কে প্রবেশ করছেন?', 'Who is signing in?')}</h1><LangButton /></div>
      <div role="radiogroup" aria-label={t('প্যানেল বেছে নিন', 'Choose a panel')} className="mt-5 grid grid-cols-3 gap-2 sm:gap-3">{Object.entries(icons).map(([r, Icon]) =>
        <button key={r} type="button" role="radio" aria-checked={role === r} onClick={() => { setRole(r); setForm({ login: '', password: '' }); setError(''); }}
          className={`rounded-2xl border-2 px-2 py-4 font-bold ${role === r ? 'border-garden bg-t-green text-deep' : 'border-line bg-white text-soft hover:border-leaf'}`}><Icon size={36} strokeWidth={1.7} className="mx-auto mb-1" aria-hidden />{t(...roles[r])}</button>)}</div>
      {!secure && <Notice bad className="mt-4">{t('এই ঠিকানায় তথ্য নিরাপদে রাখা যায় না। https ঠিকানা বা localhost দিয়ে খুলুন।', 'This address cannot store records safely. Open the app over https or on localhost.')}</Notice>}
      {!online && <Notice className="mt-4">{t('ইন্টারনেট নেই। এই ফোনে আগে প্রবেশ করে থাকলে একইভাবে ঢুকতে পারবেন।', 'No internet. If you have signed in on this device before, you still can.')}
        {forcedOffline && <button type="button" className="block font-semibold underline" onClick={() => setForced(false)}>{t('সংযোগ চালু করুন', 'Turn the connection back on')}</button>}</Notice>}
      <form onSubmit={submit} className="mt-6 space-y-5">
        <Field label={worker ? t('কার্ডের নম্বর', 'Card number') : t('ইমেইল', 'Email')} hint={worker ? t('এনজিও কর্মীর দেওয়া কার্ডে লেখা আছে, যেমন W-1A2B3C4D', 'It is on the card from the NGO worker, like W-1A2B3C4D') : undefined}>{(p) => <input {...p} type={worker ? 'text' : 'email'} autoCapitalize={worker ? 'characters' : 'none'} autoComplete="username" required value={form.login} onChange={set('login')} />}</Field>
        <Field label={worker ? t('৬ সংখ্যার পিন', '6-digit PIN') : t('পাসওয়ার্ড', 'Password')}>{(p) => <input {...p} type="password" inputMode={worker ? 'numeric' : undefined} maxLength={worker ? 6 : 72} autoComplete="current-password" required value={form.password} onChange={set('password')} />}</Field>
        {error && <Notice bad>{error}</Notice>}
        <button className="btn btn-main w-full text-lg" disabled={busy || !secure}>{busy ? t('খোলা হচ্ছে…', 'Signing in…') : t('প্রবেশ করুন', 'Sign in')}</button>
      </form>
      {demo && <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-t-sun px-5 py-4 text-amber"><p><strong>{t('নমুনা অ্যাকাউন্ট', 'Demo account')}</strong><br />{demo.login_id}</p>
        <button type="button" className="btn border border-amber" onClick={() => setForm({ login: demo.login_id, password: demo.password })}>{t('ঘর পূরণ করুন', 'Fill in the form')}</button></div>}
      {worker && <p className="mt-6 text-soft">{t('কার্ড নেই বা পিন ভুলে গেছেন? আপনার এলাকার এনজিও কর্মীর কাছে নতুন কার্ড নিন।', 'No card, or forgot your PIN? Ask your local NGO worker for a new one.')}</p>}
    </main>
  </div>;
}
