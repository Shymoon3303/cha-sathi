import { useEffect, useState } from 'react';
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
export function SpeakButton({ text }) {
  const { t, lang } = useLang();
  const { say } = useApp();
  const voice = useVoice(lang);
  const [on, setOn] = useState(false);
  const press = () => {
    if (on) { speechSynthesis.cancel(); return setOn(false); }
    // A voice for another language would read Bengali as noise, so say so instead.
    if (!voice) return say(t('এই ব্রাউজারে বাংলা কণ্ঠ নেই। Microsoft Edge বা Android ফোনে খুলে দেখুন।', 'This browser has no voice for this language. Try Microsoft Edge or an Android phone.'), true);
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice; u.lang = voice.lang; u.rate = 0.9;
    u.onend = u.onerror = () => setOn(false);
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
    setOn(true);
  };
  return <button type="button" className="btn btn-main" onClick={press}>{on ? <VolumeX size={22} aria-hidden /> : <Volume2 size={22} aria-hidden />}{on ? t('থামান', 'Stop') : t('পড়ে শোনান', 'Read it to me')}</button>;
}
