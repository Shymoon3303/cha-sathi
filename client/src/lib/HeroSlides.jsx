import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pause, Play } from 'lucide-react';
import { useLang } from './i18n.jsx';
import { photos } from './photos.js';

const seconds = 7;

/** One picture's words. They rise into place one after another; the old ones fade out in the same spot. */
function Words({ photo, state, wait = 0 }) {
  const { t } = useLang();
  const title = t(...photo.title).split(' ');
  const rise = (n) => (state === 'in' ? { className: 'word-in', style: { animationDelay: `${wait + n * 0.09}s` } } : {});
  return <div aria-hidden={state !== 'in' || undefined} className={`col-start-1 row-start-1 self-end [text-wrap:balance] ${{ out: 'words-out', space: 'invisible' }[state] || ''}`}>
    <p className={`font-extrabold ${photo.big ? 'text-[clamp(4rem,8vw,6.6rem)] leading-none' : 'text-[clamp(2.2rem,4.4vw,4.2rem)] leading-[1.18]'}`}>
      {title.map((word, i) => <span key={i}><span {...rise(i)} className={`inline-block ${rise(i).className || ''}`}>{word}</span>{' '}</span>)}</p>
    <div {...rise(title.length + 1)}><p className="mt-3 max-w-[34ch] text-[clamp(1.2rem,1.9vw,1.75rem)] leading-snug font-medium">{t(...photo.text)}</p></div>
  </div>;
}

/** The full-screen pictures at the top of the home page, with the cards passed in as children. To change a picture or its words, edit photos.js. */
export function HeroSlides({ children }) {
  const { t } = useLang();
  const [{ now, before, loaded }, setAt] = useState({ now: 0, before: null, loaded: 1 });
  // People who ask their device for less motion start with it paused.
  const [playing, setPlaying] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches);

  useEffect(() => {
    if (!playing) return;
    // Only the next picture is fetched ahead, so a slow phone is not asked for all five at once.
    const id = setInterval(() => { if (!document.hidden) setAt((s) => { const next = (s.now + 1) % photos.length; return { now: next, before: s.now, loaded: Math.max(s.loaded, next + 1) }; }); }, seconds * 1000);
    return () => clearInterval(id);
  }, [playing]);

  // On computers the picture runs 4rem past the first screen, so it melts into the page instead of ending at a line.
  return <section className="on-dark relative isolate flex flex-col overflow-hidden bg-deep text-white lg:min-h-[calc(100svh-0.5rem)]">
    <h1 className="sr-only">{t('চা-সাথী: প্রতিটি চা-শ্রমিকের জন্য নিরাপদ জীবন, ন্যায্য অধিকার', 'Cha-Sathi: a safe life and fair rights for every tea worker')}</h1>
    <div className="hero-pictures absolute inset-x-0 top-0 -z-10 h-[max(24rem,calc(64svh-3rem))] overflow-hidden md:h-[max(31rem,calc(82svh-3.75rem))] lg:h-full">
      {photos.map((p, i) => i <= loaded && <picture key={p.file} className={`absolute inset-0 ${i === now ? (before === null ? '' : 'slide-in') : i === before ? 'slide-out' : 'invisible'}`}>
        <source media="(min-width: 1024px)" srcSet={`/img/${p.file}-wide.webp`} />
        <img src={`/img/${p.file}.webp`} alt={t(...p.alt)} fetchPriority={i ? 'low' : 'high'} onError={(e) => { e.currentTarget.hidden = true; }}
          style={{ '--phone': p.focus[0], '--wide': p.focus[1] }} className="size-full object-cover [object-position:var(--phone)] lg:[object-position:var(--wide)]" /></picture>)}
    </div>
    <div className="hero-fade" aria-hidden />
    <div className="mx-auto flex min-h-[max(34rem,calc(100svh-6.5rem))] w-full max-w-7xl grow flex-col justify-end px-4 pt-6 pb-7 md:px-8 lg:min-h-0">
      <div className="grid lg:max-w-[44%]">
        {/* Unseen copies hold the space of the longest text, so nothing jumps when the words change. */}
        {photos.map((p) => <Words key={p.file} photo={p} state="space" />)}
        {before !== null && <Words key={`${before}-out-${now}`} photo={photos[before]} state="out" />}
        <Words key={`${now}-${before}`} photo={photos[now]} state="in" wait={before === null ? 0.1 : 0.55} />
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Link to="/login" className="btn bg-bud text-lg text-deep hover:bg-white">{t('শুরু করুন', 'Get started')}</Link>
        <a href="#how" className="btn border border-white/70 text-lg text-white hover:bg-white hover:text-deep">{t('কীভাবে কাজ করে', 'How it works')}</a>
        {/* Out of sight until someone reaches it with the Tab key: moving pictures must be possible to stop. */}
        <button type="button" className="sr-only focus-visible:not-sr-only focus-visible:grid focus-visible:size-12 focus-visible:place-items-center focus-visible:rounded-xl focus-visible:bg-deep" onClick={() => setPlaying(!playing)} aria-label={playing ? t('ছবি বদলানো থামান', 'Pause the pictures') : t('ছবি বদলানো চালু করুন', 'Play the pictures')}>{playing ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}</button>
      </div>
    </div>
    <div className="mx-auto w-full max-w-7xl px-4 pb-12 text-ink md:px-8 lg:pb-[6.25rem]">{children}</div>
  </section>;
}
