import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { useLang } from './i18n.jsx';
import { useApp } from './store.jsx';
import recording from '../voice/bn.mp3?url';
import places from '../voice/bn.json';

let file, decoded;
const once = (promise, forget) => promise.catch((e) => { forget(); throw e; }); // after a failure, the next press tries again
export const download = () => file ??= once(fetch(recording).then((res) => { if (!res.ok) throw new Error('No recording'); return res.arrayBuffer(); }), () => { file = null; });
/** Decodes the recording once. It opens with a short beep, because some browsers add a little silence in front. */
const load = () => decoded ??= once(download()
  .then((bytes) => new OfflineAudioContext(1, 1, places.rate).decodeAudioData(bytes))
  .then((sound) => ({ sound, late: sound.getChannelData(0).findIndex((v) => Math.abs(v) > 0.1) / sound.sampleRate - places.beep })), () => { file = decoded = null; });

/** Plays recorded Bengali pieces back to back. Works in every browser and offline, with no voice installed. */
export function playClips(clips, { onStart, onEnd, onFail }) {
  const ctx = new AudioContext(); // must be created inside the press, or phones keep it silent
  if (navigator.audioSession) navigator.audioSession.type = 'playback'; // iPhone: play even on silent mode
  ctx.resume();
  load().then(({ sound, late }) => {
    if (ctx.state === 'closed') return; // stopped before the sound was ready
    let at = ctx.currentTime + 0.1, last;
    for (const clip of clips) {
      if (typeof clip === 'number') { at += clip; continue; }
      const [start, length] = places.clips[clip];
      last = new AudioBufferSourceNode(ctx, { buffer: sound });
      last.connect(ctx.destination);
      last.start(at, start + late, length);
      at += length;
    }
    last.onended = onEnd;
    onStart();
  }).catch(onFail);
  return () => {
    if (ctx.state !== 'closed') ctx.close();
    if (navigator.audioSession) navigator.audioSession.type = 'auto'; // give the microphone back
  };
}

/** The browser loads its voices late, so listen until they arrive. */
function useDeviceVoice(lang) {
  const [voices, setVoices] = useState([]);
  useEffect(() => {
    if (!('speechSynthesis' in window)) return;
    const load = () => setVoices(speechSynthesis.getVoices());
    load();
    speechSynthesis.addEventListener('voiceschanged', load);
    return () => speechSynthesis.removeEventListener('voiceschanged', load);
  }, []);
  return voices.find((v) => v.lang.toLowerCase().startsWith(lang));
}

/** English only: the device's own voice reads the text. */
function playText(text, voice, { onStart, onEnd, onFail }) {
  const speech = new SpeechSynthesisUtterance(text);
  speech.voice = voice; speech.lang = voice.lang.replace('_', '-'); speech.rate = 0.9;
  const slow = setTimeout(onFail, 5000); // never started: say so instead of staying silent
  speech.onstart = () => { clearTimeout(slow); onStart(); };
  speech.onend = onEnd;
  speech.onerror = onFail;
  // Cancelling just before speaking makes some browsers skip the new speech, so only do it when needed.
  if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel();
  speechSynthesis.resume();
  speechSynthesis.speak(speech);
  return () => { clearTimeout(slow); speech.onend = speech.onerror = null; speechSynthesis.cancel(); };
}

/** Reads aloud. `clips` are recorded Bengali pieces (see shared/voice.js); `text` is English for the device's voice. */
export function SpeakButton({ clips, text }) {
  const { t } = useLang();
  const { say } = useApp();
  const voice = useDeviceVoice('en');
  const [state, setState] = useState('idle'); // idle, waiting, playing
  const stopper = useRef(null);
  const stop = () => { stopper.current?.(); stopper.current = null; };
  useEffect(() => stop, []);
  // Fetched as soon as the button is on screen, so that it is on the device before the connection is lost.
  useEffect(() => { if (clips) download().catch(() => {}); }, [!clips]); // eslint-disable-line

  // Without a voice on the device the English button could only fail, so it is not shown.
  if (!clips && !voice) return null;

  const press = () => {
    if (state !== 'idle') { stop(); setState('idle'); return; }
    const end = () => { stop(); setState('idle'); };
    const events = { onStart: () => setState('playing'), onEnd: end, onFail: () => { end(); say(t('পড়ে শোনানো গেল না। আবার চেষ্টা করুন।', 'It could not be read aloud. Please try again.'), true); } };
    try { stopper.current = clips ? playClips(clips, events) : playText(text, voice, events); setState('waiting'); } catch { events.onFail(); }
  };
  return <button type="button" className="btn btn-main" onClick={press}>{state === 'playing' ? <VolumeX size={22} aria-hidden /> : <Volume2 size={22} aria-hidden />}{state === 'playing' ? t('থামান', 'Stop') : state === 'waiting' ? t('একটু অপেক্ষা', 'One moment') : t('পড়ে শোনান', 'Read it to me')}</button>;
}
