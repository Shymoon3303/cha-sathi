import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { useLang } from './i18n.jsx';
import { useApp } from './store.jsx';

/** The browser loads its voices late, so listen until they arrive. */
function useVoice(lang) {
  const [voices, setVoices] = useState([]);
  useEffect(() => {
    if (!('speechSynthesis' in window)) return;
    const load = () => setVoices(speechSynthesis.getVoices());
    load();
    speechSynthesis.addEventListener('voiceschanged', load);
    return () => { speechSynthesis.removeEventListener('voiceschanged', load); speechSynthesis.cancel(); };
  }, []);
  const fits = voices.filter((v) => v.lang.toLowerCase().startsWith(lang));
  return fits.find((v) => /BD/i.test(v.lang)) || fits[0];
}

/** Reads one short text aloud with the device's own voice. Nothing is sent anywhere by this app. */
/** `voiceLang` is for text that does not follow the screen's language, like the Bengali letter. */
export function SpeakButton({ text, voiceLang }) {
  const { t, lang } = useLang();
  const { say } = useApp();
  const voice = useVoice(voiceLang || lang);
  const [on, setOn] = useState(false);
  const speech = useRef(null); // kept here, or some browsers drop the speech halfway
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  // Without a voice for this language the button could only fail, so it is not shown.
  if (!voice) return null;

  const stop = () => { clearTimeout(timer.current); speech.current = null; speechSynthesis.cancel(); setOn(false); };
  const press = () => {
    if (on) return stop();
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice; u.lang = voice.lang.replace('_', '-'); u.rate = 0.9;
    const mine = (fn) => () => { if (speech.current === u) fn(); };
    const failed = mine(() => { stop(); say(t('এই ফোন বা ব্রাউজারে পড়ে শোনানো গেল না।', 'This phone or browser could not read it aloud.'), true); });
    u.onstart = mine(() => clearTimeout(timer.current));
    u.onend = mine(() => { speech.current = null; setOn(false); });
    u.onerror = failed;
    speech.current = u;
    // Cancelling just before speaking makes some browsers skip the new speech, so only do it when needed.
    if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel();
    speechSynthesis.resume();
    speechSynthesis.speak(u);
    setOn(true);
    timer.current = setTimeout(failed, 5000); // never started: say so instead of staying silent
  };
  return <button type="button" className="btn btn-main" onClick={press}>{on ? <VolumeX size={22} aria-hidden /> : <Volume2 size={22} aria-hidden />}{on ? t('থামান', 'Stop') : t('পড়ে শোনান', 'Read it to me')}</button>;
}
