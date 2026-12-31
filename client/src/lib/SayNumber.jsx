import { useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';
import { useLang } from './i18n.jsx';
import { useApp } from './store.jsx';
import { download, playClips } from './Speak.jsx';
import { spokenNumber } from '../../../shared/spokenNumber.js';

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
/** Some browsers cannot turn speech into words. There the button is not shown, and typing works as before. */
export const canSayNumbers = Boolean(Recognition);

/** Listens to one answer. `answer` gives the browser's guesses, best first, or an empty list when nothing was said. */
function listen(lang) {
  const ear = new Recognition();
  ear.lang = lang; ear.maxAlternatives = 5; ear.interimResults = false; ear.continuous = false;
  const answer = new Promise((resolve, reject) => {
    ear.onresult = (e) => resolve([...e.results[0]].map((guess) => guess.transcript));
    ear.onerror = (e) => (e.error === 'no-speech' || e.error === 'aborted' ? resolve([]) : reject(new Error(e.error)));
    ear.onend = () => resolve([]);
  });
  ear.start();
  return { answer, stop: () => ear.stop(), drop: () => ear.abort() };
}

/**
 * Fills a number field by voice: asks the question aloud, listens, writes the number, and says it back.
 * `ask` is the clip with the question; `reply(n)` gives the clips to say afterwards.
 */
export function SayNumber({ unit, ask, label, onNumber, reply }) {
  const { t } = useLang();
  const { say, online } = useApp();
  const [state, setState] = useState('idle'); // idle, asking, listening, replying
  const [heard, setHeard] = useState('');
  const sound = useRef(null), ear = useRef(null), turn = useRef(0);
  const quiet = () => { turn.current++; sound.current?.(); ear.current?.drop(); sound.current = ear.current = null; };
  useEffect(() => { download().catch(() => {}); return quiet; }, []);

  /** Plays clips, then goes on. If the sound fails it goes on too, so that nobody gets stuck. */
  const speak = (clips, during, next) => {
    quiet();
    const mine = turn.current;
    const go = () => { if (mine === turn.current) { quiet(); next(); } };
    setState(during);
    try { sound.current = playClips(clips, { onStart: () => {}, onEnd: go, onFail: go }); } catch { go(); }
  };
  const idle = () => setState('idle');
  const refuse = (bn, en, clip) => { say(t(bn, en), true); if (clip) speak([clip], 'replying', idle); else idle(); };
  const needsNet = () => refuse('মুখে বলতে ইন্টারনেট লাগে। এখন হাতে লিখুন।', 'Speaking needs the internet. Please type for now.', 'noNet');

  const hear = async (lang = 'bn-BD') => {
    quiet();
    const mine = turn.current;
    setState('listening');
    try {
      ear.current = listen(lang);
      const guesses = await ear.current.answer;
      if (mine !== turn.current) return;
      const n = spokenNumber(guesses, unit);
      setHeard(guesses.find((guess) => spokenNumber(guess, unit) !== null) || guesses[0] || '');
      if (n === null) return refuse('সংখ্যাটা বোঝা যায়নি। আবার বলুন, অথবা হাতে লিখুন।', 'The number was not clear. Say it again, or type it.', 'notHeard');
      onNumber(n);
      speak(reply(n), 'replying', idle);
    } catch ({ message }) {
      if (mine !== turn.current) return;
      if (message === 'language-not-supported' && lang === 'bn-BD') hear('bn-IN');
      else if (message === 'network') needsNet();
      else if (message === 'not-allowed' || message === 'audio-capture') refuse('মাইক চালু করা গেল না। ব্রাউজারে মাইকের অনুমতি দিন, অথবা হাতে লিখুন।', 'The microphone could not be used. Allow it in the browser, or type.');
      else refuse('এই ব্রাউজারে মুখে বলা গেল না। Chrome-এ চেষ্টা করুন, অথবা হাতে লিখুন।', 'Speaking did not work in this browser. Try Chrome, or type.');
    }
  };

  const press = () => {
    if (state === 'listening') ear.current?.stop(); // finished speaking
    else if (state === 'asking') hear(); // no need to wait for the whole question
    else if (state === 'replying') { quiet(); idle(); }
    else { setHeard(''); if (online) speak([ask], 'asking', hear); else needsNet(); }
  };

  const listening = state === 'listening';
  const words = { idle: ['মুখে বলুন', 'Say it'], asking: ['প্রশ্ন শুনুন', 'Asking'], listening: ['শুনছি, বলুন', 'Listening'], replying: ['থামান', 'Stop'] }[state];
  return <div className="mt-2">
    <button type="button" onClick={press} aria-label={`${label}: ${t(...words)}`} className={`btn w-full sm:w-auto ${listening ? 'pulse bg-alarm text-white' : 'btn-line'}`}>
      {listening ? <Square size={18} fill="currentColor" aria-hidden /> : <Mic size={22} aria-hidden />}{t(...words)}</button>
    <p className="mt-1 text-[15px] text-soft" role="status">{heard && t(`শুনেছি: “${heard}”`, `Heard: “${heard}”`)}</p>
  </div>;
}
