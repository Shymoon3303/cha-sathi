import { Link } from 'react-router-dom';
import { Banknote, CircleUserRound, CloudOff, HandHeart, HeartPulse, LayoutDashboard, LockKeyhole, Megaphone, Mic, ShieldCheck, Sprout, TrendingUp, Users } from 'lucide-react';
import { HeroSlides } from '../lib/HeroSlides.jsx';
import { useLang } from '../lib/i18n.jsx';
import { photos } from '../lib/photos.js';
import { useApp } from '../lib/store.jsx';
import { LangButton, Logo, Slip, tones } from '../ui.jsx';

export default function Landing() {
  const { t } = useLang();
  const { user } = useApp();
  const services = [
    [Banknote, 'green', t('মজুরি ও কাজের হিসাব', 'Wages and work')],
    [HeartPulse, 'peach', t('চিকিৎসা ও সুবিধা', 'Health and services')],
    [ShieldCheck, 'aqua', t('অভিযোগ ও জবাবদিহি', 'Complaints and answers')],
    [TrendingUp, 'lilac', t('স্বচ্ছতা ও পরিসংখ্যান', 'Openness and figures')],
  ];
  const steps = [
    [Megaphone, t('সমস্যা জানান', 'Say what is wrong'), t('নিজের ফোনে লিখে বা মুখে বলে। ফোন না থাকলে এনজিও কর্মী আপনার হয়ে লিখে দেবেন।', 'Write it or say it on your phone. No phone? An NGO worker records it for you.')],
    [Sprout, t('কেস নম্বর নিন', 'Get a case number'), t('ইন্টারনেট না থাকলেও নম্বর সঙ্গে সঙ্গে পাবেন।', 'You get one straight away, even with no internet.')],
    [ShieldCheck, t('যাচাই হয়', 'It gets checked'), t('যিনি অভিযোগ লেখেন, তিনি নিজে যাচাই করতে পারেন না।', 'Whoever records a complaint cannot be the one to verify it.')],
    [HandHeart, t('শেষ পর্যন্ত খোঁজ রাখুন', 'Follow it to the end'), t('কে, কবে, কী করেছেন, প্রতিটি ধাপ দেখতে পাবেন।', 'See each step: who did what, and when.')],
  ];
  const panels = [
    [CircleUserRound, 'worker', t('চা শ্রমিক', 'Tea worker'), t('মজুরির হিসাব দেখুন, মুখে বলে সমস্যা জানান, কেসের খবর রাখুন।', 'See your wages, report problems by voice and follow your cases.')],
    [Users, 'ngo', t('এনজিও কর্মী', 'NGO worker'), t('শ্রমিক নিবন্ধন করুন, তাঁদের হয়ে লিখুন, ইন্টারনেট ছাড়াই কাজ করুন।', 'Register workers and record on their behalf, with or without internet.')],
    [LayoutDashboard, 'admin', t('অ্যাডমিন', 'Admin'), t('অভিযোগ যাচাই করুন, সহায়তার জন্য পাঠান, সামগ্রিক চিত্র দেখুন।', 'Verify complaints, refer them for support and see the whole picture.')],
  ];
  const features = [
    [LockKeyhole, t('নিরাপদ ও গোপনীয় তথ্য', 'Private and secure')], [CloudOff, t('ইন্টারনেট ছাড়াও তথ্য জমা', 'Saves without internet')],
    [Mic, t('মুখে বলে অভিযোগ', 'Complaints by voice')], [Users, t('এলাকার মানুষের সহায়তা', 'Help from your community')], [LayoutDashboard, t('হিসাবসহ ড্যাশবোর্ড', 'Dashboard with real counts')],
  ];
  return <>
    <header className="sticky top-0 z-30 border-b border-line bg-white/95"><div className="mx-auto flex max-w-7xl items-center gap-6 px-4 py-2.5 md:px-8"><Link to="/"><Logo /></Link>
      <nav className="ml-auto hidden gap-7 font-semibold md:flex"><a className="py-2 hover:text-leaf" href="#how">{t('কীভাবে কাজ করে', 'How it works')}</a><a className="py-2 hover:text-leaf" href="#panels">{t('কার জন্য', 'Who it is for')}</a><a className="py-2 hover:text-leaf" href="#limits">{t('সীমাবদ্ধতা', 'Limits')}</a><Link className="py-2 hover:text-leaf" to="/docs">{t('ডকুমেন্টেশন', 'Docs')}</Link></nav>
      <div className="flex items-center gap-1 max-md:ml-auto"><LangButton /><Link to={user ? '/app' : '/login'} className="btn btn-main">{user ? t('কাজে ফিরুন', 'Open app') : t('লগইন', 'Sign in')}</Link></div></div></header>

    <HeroSlides><ul className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:gap-4">{services.map(([Icon, tone, text]) =>
      <li key={text} className={`flex flex-col items-center gap-2 rounded-2xl p-4 text-center lg:min-h-15 lg:flex-row lg:gap-3 lg:rounded-xl lg:px-4 lg:py-2 lg:text-left ${tones[tone][0]}`}><Icon strokeWidth={1.8} className={`size-9 shrink-0 lg:size-7 ${tones[tone][1]}`} aria-hidden /><p className="max-w-[12ch] text-lg font-bold leading-snug lg:max-w-none lg:text-[17px]">{text}</p></li>)}</ul></HeroSlides>

    <section id="how" className="mx-auto grid max-w-7xl scroll-mt-20 items-center gap-10 px-4 pt-10 pb-20 md:grid-cols-[1.15fr_1fr] md:px-8">
      <div><h2 className="text-4xl font-extrabold">{t('চার ধাপে সমস্যার খোঁজ', 'Four steps from problem to answer')}</h2>
        <ol className="mt-8 space-y-7">{steps.map(([Icon, title, text]) => <li key={title} className="flex gap-5"><span className="grid size-14 shrink-0 place-items-center rounded-full bg-garden text-white"><Icon size={26} aria-hidden /></span>
          <div><h3 className="text-2xl font-bold">{title}</h3><p className="max-w-[46ch] text-soft">{text}</p></div></li>)}</ol></div>
      <div className="relative isolate grid min-h-[30rem] place-items-center overflow-hidden rounded-3xl p-6"><img src="/img/leaves.webp" alt="" loading="lazy" className="absolute inset-0 -z-10 size-full object-cover" />
        <div className="w-full max-w-sm -rotate-2"><Slip code="CS-7KM4-2QP" kind="complaint" category="wage" garden={t('সবুজছায়া চা বাগান', 'Sobujchhaya Tea Garden')} day="2026-12-30" /></div></div>
    </section>

    <section id="panels" className="scroll-mt-20 border-y border-line bg-white"><div className="mx-auto max-w-7xl px-4 py-20 md:px-8">
      <h2 className="text-4xl font-extrabold">{t('তিনজনের তিনটি প্যানেল', 'Three people, three panels')}</h2>
      <div className="mt-8 grid gap-5 md:grid-cols-3">{panels.map(([Icon, role, name, text]) => <Link key={role} to={`/login?as=${role}`} className="group flex flex-col rounded-2xl bg-mist p-7 hover:bg-t-green">
        <Icon size={48} strokeWidth={1.7} className="text-garden" aria-hidden /><h3 className="mt-4 text-2xl font-bold">{name}</h3><p className="mt-1 mb-6 text-soft">{text}</p><span className="mt-auto font-bold text-garden underline underline-offset-4">{t('এই প্যানেলে প্রবেশ করুন', 'Enter this panel')}</span></Link>)}</div>
      <ul className="mt-14 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">{features.map(([Icon, text]) => <li key={text} className="text-center"><Icon size={40} strokeWidth={1.7} className="mx-auto text-leaf" aria-hidden /><p className="mx-auto mt-2 max-w-[15ch] font-semibold leading-snug">{text}</p></li>)}</ul>
    </div></section>

    <section id="limits" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16 md:px-8"><h2 className="text-3xl font-extrabold">{t('যা চা-সাথী করতে পারে না', 'What Cha-Sathi cannot do')}</h2>
      <ul className="mt-5 grid list-disc gap-x-12 gap-y-2 pl-5 marker:text-leaf md:grid-cols-2">
        <li>{t('মালিককে মজুরি দিতে বাধ্য করতে পারে না।', 'It cannot force an employer to pay.')}</li>
        <li>{t('হিসাবে পার্থক্য মানেই অন্যায় প্রমাণিত নয়, আগে যাচাই লাগে।', 'A wage difference is not proof of wrongdoing. It has to be checked first.')}</li>
        <li>{t('সব সমস্যার সমাধান হবে, এমন নিশ্চয়তা দেয় না।', 'It does not promise that every case will be resolved.')}</li>
        <li>{t('শ্রম কর্তৃপক্ষ, আইনি সেবা বা চিকিৎসার বিকল্প নয়।', 'It does not replace labour authorities, legal services or medical care.')}</li></ul></section>

    <footer className="on-dark relative isolate overflow-hidden bg-deep text-white"><img src="/img/valley.webp" alt="" loading="lazy" className="absolute inset-0 -z-20 size-full object-cover" /><div className="absolute inset-0 -z-10 bg-deep/80" />
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-20 md:grid-cols-[1.6fr_1fr] md:items-end md:px-8">
        <div><Logo className="text-2xl" /><p className="mt-5 max-w-[18ch] text-[clamp(2.2rem,5vw,3.6rem)] font-extrabold leading-tight">{t('কারণ, প্রতিটি শ্রমিকের জীবনই গুরুত্বপূর্ণ', 'Because every worker’s life matters')}</p></div>
        <div className="text-[#DCEBD5]"><p className="text-xl font-bold text-white">{t('টেকসই উন্নয়ন লক্ষ্য ৮', 'SDG 8')}</p><p>{t('শোভন কাজ ও অর্থনৈতিক প্রবৃদ্ধি', 'Decent work and economic growth')}</p>
          <p className="mt-4 text-[15px]">{t('হ্যাকাথনের জন্য তৈরি নমুনা। সব নাম, বাগান ও হিসাব কাল্পনিক।', 'A hackathon prototype. All names, gardens and amounts are fictional.')}</p>
          <p className="mt-3"><Link to="/docs" className="font-bold text-white underline underline-offset-4">{t('ডকুমেন্টেশন ও AI ব্যবহারের তথ্য', 'Documentation and AI disclosure')}</Link></p>
          <p className="mt-2 text-[15px]">{t('চা শ্রমিকদের ছবি: ', 'Photos of tea workers: ')}{photos.map((p) => p.by).join(', ')}. {t('বাগানের ছবি: ', 'Garden photos: ')}Mosharraf Hossain, Sazzad Bin Jafor, Md Samsuzzoha Shayon. <Link to="/docs#pictures" className="underline">{t('ছবির উৎস ও লাইসেন্স', 'Picture sources and licences')}</Link></p></div></div>
    </footer>
  </>;
}
