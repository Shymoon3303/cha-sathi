// The app reads Bengali aloud by playing recorded pieces one after another.
// Each function returns clip names from client/src/voice/bn.json; a number in the list is a pause in seconds.

/** 1108.48 becomes "1 thousand", "100", "8 taka", "48 paisa". */
export function amountClips(amount) {
  const total = Math.round(amount * 100), paisa = total % 100, taka = Math.floor(total / 100);
  if (taka >= 100000) return ['overLakh'];
  const thousands = Math.floor(taka / 1000), rest = taka % 100, hundreds = (taka % 1000) - rest;
  const clips = [];
  if (thousands) clips.push(`${thousands}k`);
  if (hundreds) clips.push(rest ? `${hundreds}` : `${hundreds}t`); // "t": recorded together with the word taka
  if (rest) clips.push(`${rest}t`);
  if (thousands && !hundreds && !rest) clips.push('taka');
  if (paisa) clips.push(`${paisa}p`);
  return clips.length ? clips : ['0t'];
}

/** One month's pay. `month` is YYYY-MM, or null for the current month. */
export const monthClips = ({ month, expected, received, short }) => [
  month ? `m${Number(month.slice(5, 7))}e` : 'thisMonth', ...amountClips(expected), 0.35, 'received', ...amountClips(received), 0.45,
  ...(short ? ['short', ...amountClips(short)] : ['noShort'])];

/** The main points of a complaint letter, so that nobody signs what they could not read. */
export const letterClips = ({ month, days, due, received, short, named }) => [
  'letterTo', 0.4, named ? 'named' : 'unnamed', 0.5, `m${Number(month.slice(5, 7))}`, `${days}d`, 'due', ...amountClips(due), 0.35,
  'received', ...amountClips(received), 0.35, 'total', ...amountClips(short), 0.6, 'ask1', 0.3, 'ask2', 0.3, 'ask3', 0.6, 'sign'];

/** What a case is about and where it stands. `canAnswer` is true while the yes and no buttons are on the screen. */
export function caseClips({ category, status, worker_answer, answered_role }, canAnswer) {
  const clips = ['topic', `c_${category === 'healthcare' ? 'medical' : category}`, 0.4];
  if (status === 'resolved' && worker_answer === 'yes' && answered_role === 'worker') return [...clips, 'answered'];
  clips.push(`s_${status}`);
  if (status === 'submitted' || status === 'more_info') clips.push(0.2, `s_${status}2`);
  if (status === 'resolved' && canAnswer) clips.push(0.5, 'ask', 0.4, 'askYes', 0.3, 'askNo', 0.2, 'askNo2');
  return clips;
}

/** 20 becomes "20 kilos", 20.5 "সাড়ে 20 kilos". Other fractions were not recorded, so nothing is said for them. */
function kgClips(kg) {
  const whole = Math.floor(kg), rest = whole % 100, hundreds = whole - rest;
  if (kg === 1.5 || kg === 2.5) return [`${kg}kg`];
  if (kg !== whole && (kg !== whole + 0.5 || whole < 3)) return [];
  return [...(kg === whole ? [] : ['half']), ...(hundreds ? [`${hundreds}`] : []), rest ? `${rest}kg` : 'kg'];
}

/** After a number was spoken: says back what was understood, so that someone who cannot read can still catch a mistake. */
export function heardKgClips(kg) {
  const said = kgClips(kg);
  return [...(said.length ? ['youPicked', ...said, 0.4] : []), 'ifWrong'];
}
export const heardTakaClips = (received, short) => ['received', ...amountClips(received), 0.4, ...(short ? ['short', ...amountClips(short), 0.4] : []), 'ifRight', 0.3, 'ifWrong'];

export const reportClips = ['r1', 0.4, 'r2', 0.3, 'r3', 0.3, 'r4'];
export const helplineClips = ['h999', 'n999', 0.5, 'h16263', 'n16263', 0.5, 'h16357', 'n16357'];
