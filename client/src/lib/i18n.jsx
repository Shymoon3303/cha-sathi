import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const Ctx = createContext(null);
export const useLang = () => useContext(Ctx);

/** Bengali first; every string is written beside its English version: t('চা', 'Tea'). */
export function LangProvider({ children }) {
  const [lang, setLang] = useState(() => { try { return localStorage.getItem('lang') || 'bn'; } catch { return 'bn'; } });
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = lang === 'bn' ? 'চা-সাথী' : 'Cha-Sathi';
    try { localStorage.setItem('lang', lang); } catch { /* private mode */ }
  }, [lang]);
  const value = useMemo(() => {
    const locale = lang === 'bn' ? 'bn-BD' : 'en-GB';
    const t = (bn, en) => (lang === 'bn' ? bn : en);
    return {
      lang, setLang, t,
      num: (n, digits = 0) => Number(n).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-IN', { maximumFractionDigits: digits }),
      money: (n) => `৳${Number(n).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-IN', { maximumFractionDigits: 2 })}`,
      date: (d) => (d ? new Date(d.length === 10 ? `${d}T00:00` : d).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' }) : ''),
      month: (k) => new Date(`${k}-01T00:00`).toLocaleDateString(locale, { month: 'long', year: 'numeric' }),
      time: (d) => (d ? new Date(d).toLocaleString(locale, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : ''),
      pick: (row, field) => (lang === 'bn' ? row[field] : row[`${field}_en`] || row[field]),
    };
  }, [lang]);
  return <Ctx value={value}>{children}</Ctx>;
}
