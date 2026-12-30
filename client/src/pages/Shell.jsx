import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useEffect, useRef } from 'react';
import { CheckCircle2, CloudOff, CloudUpload, FolderOpen, HeartPulse, LayoutDashboard, LogOut, Megaphone, RefreshCw, ScrollText, UserCog, UserRound, Users, Wallet } from 'lucide-react';
import { useLang } from '../lib/i18n.jsx';
import { useApp } from '../lib/store.jsx';
import { roles } from '../lib/labels.js';
import { Avatar, LangButton, Logo, Notice } from '../ui.jsx';

const nav = {
  worker: [['/app', LayoutDashboard, 'ড্যাশবোর্ড', 'Home'], ['/app/wages', Wallet, 'মজুরি', 'Wages'], ['/app/report', Megaphone, 'সমস্যা জানান', 'Report'], ['/app/health', HeartPulse, 'সুবিধা', 'Services'], ['/app/cases', FolderOpen, 'আমার কেস', 'My cases'], ['/app/profile', UserRound, 'প্রোফাইল', 'Profile']],
  ngo: [['/app', LayoutDashboard, 'ড্যাশবোর্ড', 'Home'], ['/app/workers', Users, 'শ্রমিক', 'Workers'], ['/app/cases', FolderOpen, 'কেস', 'Cases'], ['/app/sync', RefreshCw, 'তথ্য পাঠানো', 'Sync']],
  admin: [['/app', LayoutDashboard, 'ড্যাশবোর্ড', 'Overview'], ['/app/cases', FolderOpen, 'অভিযোগ', 'Cases'], ['/app/workers', Users, 'শ্রমিক', 'Workers'], ['/app/wages', Wallet, 'মজুরি', 'Wages'], ['/app/users', UserCog, 'ইউজার', 'Users'], ['/app/audit', ScrollText, 'বিবরণী', 'Audit']],
};

export default function Shell() {
  const { t, num } = useLang();
  const { user, signOut, online, expired, pending, syncing, forcedOffline, setForced, config, toast } = useApp();
  const local = user.role !== 'admin';
  const { pathname } = useLocation();
  const main = useRef(null);
  useEffect(() => { scrollTo(0, 0); main.current?.focus({ preventScroll: true }); }, [pathname]);

  const link = ({ isActive }) => `flex items-center gap-3 rounded-xl font-semibold max-md:min-w-0 max-md:flex-1 max-md:flex-col max-md:justify-center max-md:gap-0.5 max-md:py-2 max-md:text-[12.5px] max-md:leading-tight md:min-h-13 md:px-4 md:text-lg ${isActive ? 'bg-leaf/90 text-white max-md:bg-bud max-md:text-deep' : 'text-[#D9EBD3] hover:bg-white/10'}`;
  return <div className="md:grid md:min-h-dvh md:grid-cols-[16.5rem_1fr] print:block">
    <aside className="no-print on-dark isolate bg-deep text-white md:sticky md:top-0 md:flex md:h-dvh md:flex-col md:overflow-hidden md:p-4">
      <img src="/img/leaves.webp" alt="" className="absolute inset-x-0 bottom-0 -z-20 h-72 w-full object-cover max-md:hidden" /><div className="absolute inset-0 -z-10 bg-linear-to-t from-deep/70 via-deep/95 to-deep max-md:hidden" />
      <div className="flex items-center justify-between px-4 py-2 md:mb-7 md:px-2 md:pt-2"><Logo className="md:text-2xl" />
        <div className="flex md:hidden"><LangButton /><button type="button" onClick={signOut} className="grid size-11 place-items-center" aria-label={t('বের হন', 'Sign out')}><LogOut size={22} /></button></div></div>
      <nav aria-label={t('প্রধান মেনু', 'Main menu')} className="on-dark z-20 flex gap-1 max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:bg-deep max-md:p-1.5 md:flex-col md:gap-1.5">
        {nav[user.role].map(([to, Icon, bn, en]) => <NavLink key={to} to={to} end={to === '/app'} className={link}><Icon size={23} aria-hidden className="shrink-0" /><span className="text-center">{t(bn, en)}</span></NavLink>)}
      </nav>
      <button type="button" onClick={signOut} className="mt-auto flex min-h-12 items-center gap-3 rounded-xl px-4 text-lg font-semibold hover:bg-white/10 max-md:hidden"><LogOut size={22} aria-hidden />{t('বের হন', 'Sign out')}</button>
    </aside>
    <div className="min-w-0 max-md:pb-24 print:p-0">
      <div className="no-print flex min-h-16 flex-wrap items-center gap-x-5 gap-y-1 border-b border-line bg-white px-4 py-2 md:px-8">
        {local && <NavLink to="/app/sync" className={`flex min-h-11 items-center gap-2 rounded-full px-4 font-semibold ${online ? 'bg-t-green text-garden' : 'bg-t-sun text-amber'}`}>
          {!online ? <CloudOff size={20} aria-hidden /> : pending || syncing ? <CloudUpload size={20} aria-hidden /> : <CheckCircle2 size={20} aria-hidden />}
          <span role="status">{!online ? (pending ? t(`সংযোগ নেই, ${num(pending)}টি জমা আছে`, `Offline, ${num(pending)} saved here`) : t('সংযোগ নেই, কাজ চলবে', 'Offline, keep working'))
            : pending ? t(`${num(pending)}টি পাঠানো হচ্ছে`, `Sending ${num(pending)}`) : t('সব পাঠানো হয়েছে', 'All sent')}</span></NavLink>}
        {local && config.demo && <label className="flex min-h-11 cursor-pointer items-center gap-2 text-[15px]"><input type="checkbox" className="size-5 accent-garden" checked={forcedOffline} onChange={(e) => setForced(e.target.checked)} />{t('ডেমো: সংযোগ বন্ধ', 'Demo: go offline')}</label>}
        <div className="ml-auto flex items-center gap-3 max-md:hidden"><LangButton /><Avatar name={user.name} /><p className="leading-tight"><strong>{user.name}</strong><br /><span className="text-[15px] text-soft">{t(...roles[user.role])}</span></p></div>
      </div>
      {expired && <div className="no-print px-4 pt-4 md:px-8"><Notice bad>{t('প্রবেশের সময় শেষ হয়েছে। জমা তথ্য এই ফোনেই আছে।', 'Your sign-in has expired. Saved records are still on this device.')} <button type="button" className="font-semibold underline" onClick={signOut}>{t('আবার প্রবেশ করুন', 'Sign in again')}</button></Notice></div>}
      <main ref={main} tabIndex={-1} className="outline-none"><Outlet /></main>
      {config.demo && <p className="no-print mx-auto max-w-6xl px-4 pb-6 text-[15px] text-soft md:px-8">{t('এটি নমুনা। সব নাম, বাগান ও সংখ্যা কাল্পনিক।', 'This is a demo. All names, gardens and figures are sample data.')}</p>}
    </div>
    <div aria-live="polite" className="no-print pointer-events-none fixed inset-x-4 bottom-24 z-30 flex justify-center md:bottom-8">
      {toast && <p key={toast.id} className={`rounded-xl px-5 py-3 font-semibold text-white ${toast.bad ? 'bg-alarm' : 'bg-ink'}`}>{toast.text}</p>}</div>
  </div>;
}
