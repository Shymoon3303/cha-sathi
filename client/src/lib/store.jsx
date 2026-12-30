import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import * as idb from './idb.js';
import { deriveKey, newSalt, seal, unseal } from './vault.js';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

export class ApiError extends Error {
  constructor(code, status) { super(code); this.code = code; this.status = status; }
}
const emptyData = { gardens: [], workers: [], wages: [], cases: [], facilities: [], rates: [] };
const byTime = (a, b) => a.recorded_at.localeCompare(b.recorded_at);
export const workerCode = (id) => `W-${id.slice(0, 8).toUpperCase()}`;

export function AppProvider({ children }) {
  const [session, setSession] = useState(undefined); // undefined: still opening, null: signed out
  const [online, setOnline] = useState(navigator.onLine);
  const [forcedOffline, setForcedOffline] = useState(false);
  const [expired, setExpired] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [data, setData] = useState(emptyData);
  const [queue, setQueue] = useState([]);
  const [config, setConfig] = useState(() => { try { return JSON.parse(localStorage.getItem('config')) || {}; } catch { return {}; } });
  const [toast, setToast] = useState(null);

  // Refs let the background sync read the current values without restarting.
  const forced = useRef(false);
  const current = useRef(null);
  const running = useRef(null);
  current.current = session;

  const api = useCallback(async (method, path, body, token = current.current?.token, as = 'json') => {
    if (forced.current) throw new ApiError('network');
    let res;
    try {
      res = await fetch(`/api${path}`, {
        method, body: body && JSON.stringify(body), signal: AbortSignal.timeout(20_000),
        headers: { ...(body && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) },
      });
    } catch { setOnline(false); throw new ApiError('network'); }
    if (res.ok && as === 'blob') return res.blob();
    const json = await res.json().catch(() => null);
    // A gateway error page means the server is unreachable, not that it refused the record.
    if (!json) { setOnline(false); throw new ApiError('network'); }
    setOnline(true);
    if (!res.ok) {
      if (json.error === 'signed_out') setExpired(true);
      throw new ApiError(json.error, res.status);
    }
    return json;
  }, []);

  const readQueue = useCallback(async (s = current.current) => {
    if (!s?.key) return setQueue([]);
    const rows = await Promise.all((await idb.queueOf(s.user.id)).sort(byTime).map(async (r) => {
      if (!r.sealed) return r;
      try { return { ...r, payload: await unseal(s.key, r.sealed) }; }
      catch { return { ...r, status: 'rejected', error: 'unreadable' }; }
    }));
    if (current.current?.user.id === s.user.id) setQueue(rows);
  }, []);

  const refresh = useCallback(async () => {
    const s = current.current;
    if (!s?.key) return;
    const fresh = await api('GET', '/my/data');
    await idb.put('cache', { owner: s.user.id, sealed: await seal(s.key, fresh) });
    if (current.current?.user.id === s.user.id) setData(fresh);
  }, [api]);

  const syncNow = useCallback(() => {
    // One sync at a time; a second caller waits for the one already running.
    running.current ??= (async () => {
      const s = current.current;
      if (!s?.key) return;
      setSyncing(true);
      try {
        const tried = new Set();
        for (;;) {
          const waiting = (await idb.queueOf(s.user.id))
            .filter((r) => r.status === 'pending' && !tried.has(r.client_id)).sort(byTime).slice(0, 50);
          // Voice messages are large, so keep each request under a few megabytes.
          let size = 0;
          const fits = waiting.findIndex((r) => (size += r.sealed.data.byteLength) > 6_000_000);
          if (fits > 0) waiting.length = fits;
          if (!waiting.length) break;
          const items = [];
          for (const r of waiting) {
            tried.add(r.client_id);
            try { items.push({ client_id: r.client_id, type: r.type, recorded_at: r.recorded_at, payload: await unseal(s.key, r.sealed) }); }
            catch { /* shown as unreadable on the sync page */ }
          }
          const { results } = await api('POST', '/sync', { items });
          for (const result of results) {
            const r = waiting.find((w) => w.client_id === result.client_id);
            if (!r) continue;
            if (result.status === 'synced' || result.status === 'duplicate') {
              // The server has it now, so the device keeps only the receipt, not the worker's details.
              const { sealed: _sealed, ...receipt } = r;
              await idb.put('queue', { ...receipt, status: 'synced', error: null, case_code: result.case_code || r.case_code, synced_at: new Date().toISOString() });
            } else if (result.status === 'rejected') {
              await idb.put('queue', { ...r, status: 'rejected', error: result.error });
            }
          }
        }
        await refresh();
      } finally {
        await readQueue(s);
        setSyncing(false);
      }
    })().finally(() => { running.current = null; });
    return running.current;
  }, [api, readQueue, refresh]);

  const quietSync = useCallback(() => syncNow().catch(() => {}), [syncNow]);

  /** Every form ends here: the record is safe on the device first, then sent if there is a connection. */
  const record = useCallback(async (type, payload) => {
    const s = current.current;
    const client_id = crypto.randomUUID();
    await idb.put('queue', { client_id, owner: s.user.id, type, recorded_at: new Date().toISOString(), status: 'pending',
      case_code: payload.case_code || null, sealed: await seal(s.key, payload) });
    await readQueue(s);
    // If a sync is already running it may have missed this record, so follow it with another.
    (running.current || Promise.resolve()).catch(() => {}).then(quietSync);
    return client_id;
  }, [quietSync, readQueue]);

  const retry = useCallback(async (id) => {
    await idb.put('queue', { ...(await idb.get('queue', id)), status: 'pending', error: null });
    await readQueue();
    return quietSync();
  }, [quietSync, readQueue]);
  const discard = useCallback(async (id) => { await idb.del('queue', id); await readQueue(); }, [readQueue]);

  const begin = useCallback(async (s) => {
    await idb.put('session', { id: 'current', ...s });
    current.current = s;
    setExpired(false);
    setSession(s);
  }, []);

  const signIn = useCallback(async (rawLogin, password) => {
    const login = rawLogin.trim().toLowerCase();
    const vault = await idb.get('vaults', login);
    let result;
    try { result = await api('POST', '/auth/login', { login_id: login, password }, null); }
    catch (e) {
      if (e.code !== 'network') throw e;
      if (!vault) throw new ApiError('offline_first');
      const key = await deriveKey(password, vault.salt);
      let opened;
      try { opened = await unseal(key, vault.sealed); } catch { throw new ApiError('offline_password'); }
      return begin({ ...opened, key });
    }
    // Tea workers and NGO workers can work offline. The admin leaves nothing behind on the device.
    if (result.user.role === 'admin') return begin(result);
    let salt = vault?.salt, key;
    if (vault) {
      key = await deriveKey(password, salt);
      try { await unseal(key, vault.sealed); } catch { key = null; }
    }
    if (!key) { salt = newSalt(); key = await deriveKey(password, salt); }
    await idb.put('vaults', { login, salt, sealed: await seal(key, result) });
    return begin({ ...result, key });
  }, [api, begin]);

  const signOut = useCallback(async () => {
    await idb.del('session', 'current');
    current.current = null;
    setSession(null); setData(emptyData); setQueue([]); setExpired(false);
  }, []);

  const setForced = useCallback((on) => { forced.current = on; setForcedOffline(on); if (!on) quietSync(); }, [quietSync]);
  const say = useCallback((text, bad = false) => setToast({ text, bad, id: Math.random() }), []);

  useEffect(() => {
    idb.get('session', 'current').then((s) => setSession(s || null)).catch(() => setSession(null));
    api('GET', '/config').then((c) => { setConfig(c); try { localStorage.setItem('config', JSON.stringify(c)); } catch { /* private mode */ } }).catch(() => {});
  }, [api]);

  // On sign-in: show what is on the device straight away, then catch up with the server.
  useEffect(() => {
    if (!session?.key) return;
    (async () => {
      const saved = await idb.get('cache', session.user.id);
      if (saved) try { setData(await unseal(session.key, saved.sealed)); } catch { /* old password; the server copy replaces it */ }
      await readQueue(session);
      quietSync();
    })();
  }, [session, readQueue, quietSync]);

  // Phones often report "online" wrongly, so also try on a timer while anything is waiting.
  const pending = queue.filter((r) => r.status === 'pending').length;
  useEffect(() => {
    const up = () => { setOnline(true); quietSync(); };
    const down = () => setOnline(false);
    addEventListener('online', up); addEventListener('offline', down);
    const timer = pending || !online ? setInterval(quietSync, 15_000) : null;
    return () => { removeEventListener('online', up); removeEventListener('offline', down); clearInterval(timer); };
  }, [pending, online, quietSync]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(id);
  }, [toast]);

  // What the screens show: the server's copy plus anything still waiting on this device.
  const view = useMemo(() => {
    const workers = [...data.workers], wages = [...data.wages], cases = [...data.cases];
    const garden = (id) => data.gardens.find((g) => g.id === id) || {};
    const known = new Set([...workers, ...wages, ...cases].map((r) => r.id));
    for (const q of queue) {
      if (!q.payload || known.has(q.client_id)) continue;
      const p = q.payload, base = { id: q.client_id, pending: true, recorded_at: q.recorded_at, created_at: q.recorded_at };
      if (q.type === 'worker') workers.unshift({ ...p, ...base, worker_code: workerCode(q.client_id), consent_status: 'given' });
      if (q.type === 'wage') wages.push({ ...p, ...base, difference: Math.round((p.expected_amount - p.received_amount) * 100) / 100 });
      if (q.type === 'worker_pin') {
        const i = workers.findIndex((w) => w.id === p.worker_id);
        if (i >= 0) workers[i] = { ...workers[i], has_card: true };
      }
      if (q.type === 'worker_update' || q.type === 'consent_withdraw') {
        const i = workers.findIndex((w) => w.id === p.worker_id);
        if (i >= 0) workers[i] = q.type === 'worker_update' ? { ...workers[i], name: p.name, phone: p.phone }
          : { ...workers[i], name: null, phone: null, consent_status: 'withdrawn' };
      }
      if (q.type === 'case_answer' && q.status === 'pending') {
        const i = cases.findIndex((c) => c.id === p.case_id);
        if (i >= 0) cases[i] = { ...cases[i], worker_answer: p.solved ? 'yes' : 'no', answered_role: session?.user.role, status: p.solved ? 'resolved' : 'under_review' };
      }
      if (q.type === 'complaint' || q.type === 'welfare') {
        const w = workers.find((x) => x.id === p.worker_id);
        const g = garden(w?.garden_id || p.garden_id);
        cases.unshift({ ...p, ...base, kind: q.type, status: 'submitted', voice: !!p.audio, garden: g.name, garden_en: g.name_en, worker_code: w?.worker_code });
      }
    }
    wages.sort((a, b) => b.work_date.localeCompare(a.work_date));
    return { ...data, workers, wages, cases };
  }, [data, queue, session]);

  const value = { session, user: session?.user, api, signIn, signOut, online: online && !forcedOffline, forcedOffline, setForced,
    expired, syncing, syncNow, queue, pending, record, retry, discard, data: view, config, say, toast };
  return <Ctx value={value}>{children}</Ctx>;
}
