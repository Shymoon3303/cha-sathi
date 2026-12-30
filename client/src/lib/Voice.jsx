import { useEffect, useRef, useState } from 'react';
import { Mic, Square, Trash2 } from 'lucide-react';
import { useLang } from './i18n.jsx';
import { useApp } from './store.jsx';
import { errorText } from './labels.js';

const maxSeconds = 60;
const toBase64 = (blob) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result.slice(r.result.indexOf(',') + 1));
  r.onerror = () => reject(r.error);
  r.readAsDataURL(blob);
});

/** Records up to a minute. Gives back { mime, data } so it can wait offline like any other record. */
export function VoiceRecorder({ value, onChange }) {
  const { t, num } = useLang();
  const { say } = useApp();
  const [seconds, setSeconds] = useState(null); // null: not recording
  const [level, setLevel] = useState(0);
  const [url, setUrl] = useState(null);
  const active = useRef(null);
  const stop = () => active.current?.stop();
  useEffect(() => () => { active.current?.drop(); }, []);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const start = async () => {
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch { return say(t(...errorText('microphone')), true); }
    const mimeType = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg'].find((m) => MediaRecorder.isTypeSupported(m));
    const recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 24_000 });
    const sound = new AudioContext();
    const meter = sound.createAnalyser();
    sound.createMediaStreamSource(stream).connect(meter);
    const wave = new Uint8Array(meter.fftSize);
    const parts = [];
    let kept = true;
    const began = Date.now();
    const timer = setInterval(() => {
      const s = Math.floor((Date.now() - began) / 1000);
      setSeconds(s);
      meter.getByteTimeDomainData(wave);
      setLevel(Math.min(1, Math.max(...wave.map((v) => Math.abs(v - 128))) / 60));
      if (s >= maxSeconds) recorder.stop();
    }, 120);
    recorder.ondataavailable = (e) => parts.push(e.data);
    recorder.onstop = async () => {
      clearInterval(timer); stream.getTracks().forEach((x) => x.stop()); sound.close(); active.current = null;
      if (!kept) return;
      setSeconds(null); setLevel(0);
      const blob = new Blob(parts, { type: recorder.mimeType });
      setUrl(URL.createObjectURL(blob));
      onChange({ mime: recorder.mimeType, data: await toBase64(blob) });
    };
    active.current = { stop: () => recorder.stop(), drop: () => { kept = false; recorder.stop(); } };
    setSeconds(0);
    recorder.start();
  };

  const recording = seconds !== null;
  const bars = [.35, .7, .5, 1, .6, .85, .4];
  const Wave = ({ flip }) => <span aria-hidden className={`flex h-14 items-center gap-1.5 ${flip ? 'flex-row-reverse' : ''}`}>{bars.map((b, i) =>
    <span key={i} className="w-1.5 rounded-full bg-leaf/60 transition-[height]" style={{ height: `${recording ? 8 + b * level * 48 : 6 + b * 22}px` }} />)}</span>;
  return <div className="rounded-2xl bg-t-green px-4 py-6 text-center">
    <p className="text-lg font-bold">{recording ? t('বলুন, শুনছি', 'Speak now') : value ? t('আপনার কথা রেকর্ড হয়েছে', 'Your message is recorded') : t('লিখতে না চাইলে মুখে বলুন', 'Would rather speak than write?')}</p>
    {value && !recording ? <div className="mt-4 flex flex-wrap items-center justify-center gap-3">{url && <audio controls src={url} className="max-w-full" />}
      <button type="button" className="btn text-alarm" onClick={() => { onChange(null); setUrl(null); }}><Trash2 size={20} aria-hidden />{t('মুছে আবার বলুন', 'Delete and redo')}</button></div>
      : <div className="mt-4 flex items-center justify-center gap-5"><Wave /><button type="button" onClick={recording ? stop : start} aria-label={recording ? t('রেকর্ড থামান', 'Stop recording') : t('রেকর্ড শুরু করুন', 'Start recording')}
        className={`grid size-20 place-items-center rounded-full text-white ${recording ? 'pulse bg-alarm' : 'bg-garden hover:bg-deep'}`}>{recording ? <Square size={30} fill="currentColor" aria-hidden /> : <Mic size={36} aria-hidden />}</button><Wave flip /></div>}
    <p className="mt-3 text-[15px] text-soft" role="status">{recording ? t(`${num(seconds)} সেকেন্ড, সর্বোচ্চ ${num(maxSeconds)}`, `${seconds} of ${maxSeconds} seconds`) : !value && t('সবুজ বোতাম চেপে বলুন, শেষ হলে আবার চাপুন', 'Press the button and speak. Press again to stop.')}</p>
  </div>;
}

export function VoicePlayer({ path, pending }) {
  const { t } = useLang();
  const { api, say } = useApp();
  const [url, setUrl] = useState(pending ? `data:${pending.mime};base64,${pending.data}` : null);
  useEffect(() => () => { if (url?.startsWith('blob:')) URL.revokeObjectURL(url); }, [url]);
  const load = async () => { try { setUrl(URL.createObjectURL(await api('GET', path, undefined, undefined, 'blob'))); } catch (e) { say(t(...errorText(e.code)), true); } };
  if (url) return <audio controls autoPlay={!pending} src={url} className="w-full max-w-md" />;
  return <button type="button" className="btn btn-line" onClick={load}><Mic size={20} aria-hidden />{t('ভয়েস বার্তা শুনুন', 'Play the voice message')}</button>;
}
