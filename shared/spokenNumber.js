// Turns what a worker said into a number: "বিশ কেজি" is 20, "একশো বিশ টাকা" is 120, "সাড়ে তিনশো" is 350.
// The browser turns the sound into words; the rules here only read those words. Anything unclear gives null, never a guess.

const names = `শূন্য এক দুই তিন চার পাঁচ ছয় সাত আট নয় দশ এগারো বারো তেরো চৌদ্দ পনেরো ষোলো সতেরো আঠারো উনিশ
বিশ একুশ বাইশ তেইশ চব্বিশ পঁচিশ ছাব্বিশ সাতাশ আটাশ ঊনত্রিশ ত্রিশ একত্রিশ বত্রিশ তেত্রিশ চৌত্রিশ পঁয়ত্রিশ ছত্রিশ সাঁইত্রিশ আটত্রিশ ঊনচল্লিশ
চল্লিশ একচল্লিশ বিয়াল্লিশ তেতাল্লিশ চুয়াল্লিশ পঁয়তাল্লিশ ছেচল্লিশ সাতচল্লিশ আটচল্লিশ ঊনপঞ্চাশ পঞ্চাশ একান্ন বাহান্ন তিপ্পান্ন চুয়ান্ন পঞ্চান্ন ছাপ্পান্ন সাতান্ন আটান্ন ঊনষাট
ষাট একষট্টি বাষট্টি তেষট্টি চৌষট্টি পঁয়ষট্টি ছেষট্টি সাতষট্টি আটষট্টি ঊনসত্তর সত্তর একাত্তর বাহাত্তর তিয়াত্তর চুয়াত্তর পঁচাত্তর ছিয়াত্তর সাতাত্তর আটাত্তর ঊনআশি
আশি একাশি বিরাশি তিরাশি চুরাশি পঁচাশি ছিয়াশি সাতাশি আটাশি ঊননব্বই নব্বই একানব্বই বিরানব্বই তিরানব্বই চুরানব্বই পঁচানব্বই ছিয়ানব্বই সাতানব্বই আটানব্বই নিরানব্বই`.split(/\s+/);
const others = { দু: 2, ছ: 6, ন: 9, কুড়ি: 20, তিরিশ: 30, তেত্তিরিশ: 33, বেয়াল্লিশ: 42, উনপঞ্চাশ: 49, তেপ্পান্ন: 53, উনআশি: 79, উনাশি: 79, উনানব্বই: 89, দেড়: 1.5, আড়াই: 2.5, আধা: 0.5 };
const scales = { শো: 100, শত: 100, হাজার: 1000, লাখ: 100000, লক্ষ: 100000 };
const units = { কেজি: ['kg', 1], কিলো: ['kg', 1], কিলোগ্রাম: ['kg', 1], কেজী: ['kg', 1], kg: ['kg', 1], গ্রাম: ['kg', 0.001], টাকা: ['taka', 1], টাকার: ['taka', 1], পয়সা: ['taka', 0.01] };
const shifts = { সাড়ে: 0.5, সোয়া: 0.25, পৌনে: -0.25 };

/** One spelling for words that are written in several ways: ষোল and ষোলো, উনিশ and ঊনিশ. */
const plain = (word) => word.normalize('NFC').replace(/[\u09bc\u0981\u200c\u200d]/g, '').replace(/[ীূণষসৌঊৎ]/g, (c) => 'িুনশশোউত'['ীূণষসৌঊৎ'.indexOf(c)]).replace(/ো$/, '');
const table = (object) => new Map(Object.entries(object).map(([word, value]) => [plain(word), value]));
const numbers = new Map([...names.map((word, n) => [plain(word), n]), ...table(others)]);
const [scaleOf, unitOf, shiftOf] = [scales, units, shifts].map(table);

/** Words and figures, with joined ones taken apart: "১২০টাকা" and "দেড়শো" are two each. */
function split(text) {
  const figures = text.replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d)).replace(/(\d),(?=\d)/g, '$1');
  return (figures.match(/\d+(?:\.\d+)?|[^\s\d.,।!?;:'"“”‘’৳-]+/g) || []).flatMap((piece) => {
    const word = plain(piece.toLowerCase());
    if (/^\d/.test(word) || numbers.has(word) || scaleOf.has(word) || unitOf.has(word) || shiftOf.has(word)) return [word];
    for (const end of [...scaleOf.keys(), ...unitOf.keys()]) if (word.endsWith(end) && numbers.has(word.slice(0, -end.length))) return [word.slice(0, -end.length), end];
    return [word];
  });
}

function read(text) {
  const found = { kg: null, taka: null, none: null };
  let total = 0, part = null, shift = 0, point = null, last = Infinity;
  const clear = () => { total = 0; part = null; shift = 0; point = null; last = Infinity; };
  const amount = () => (total || part !== null ? total + (part ?? 0) + shift : null);
  for (const word of split(text)) {
    const value = /^\d/.test(word) ? Number(word) : numbers.get(word);
    if (value !== undefined) {
      if (point !== null) { if (value > 9) return null; part += value / 10 ** ++point; continue; }
      if (part !== null || value >= last) return null; // two numbers in a row: which one was meant?
      part = value;
    } else if (scaleOf.has(word)) {
      const scale = scaleOf.get(word);
      if (scale >= last || point !== null) return null;
      total += ((part ?? 1) + shift) * scale; part = null; shift = 0; last = scale;
    } else if (shiftOf.has(word)) { if (part !== null || shift) return null; shift = shiftOf.get(word); }
    else if (word === plain('দশমিক') || word === plain('পয়েন্ট')) { if (part === null || shift) return null; point = 0; }
    else if (unitOf.has(word)) {
      const [unit, size] = unitOf.get(word), n = amount();
      if (n === null) continue;
      found[unit] = (found[unit] ?? 0) + n * size; clear();
    }
  }
  const rest = amount();
  if (rest !== null) found.none = rest;
  return found;
}

/** The number for a field that wants `unit` ('kg' or 'taka'), or null. Several guesses at the same speech may be given, best first. */
export function spokenNumber(guesses, unit) {
  const [min, max] = unit === 'kg' ? [0.01, 500] : [0, 99999.99];
  for (const guess of [guesses].flat()) {
    const found = read(guess);
    const n = found && (found[unit] ?? (found[unit === 'kg' ? 'taka' : 'kg'] === null ? found.none : null));
    if (n !== null && n >= min && n <= max) return Math.round(n * 100) / 100;
  }
  return null;
}
