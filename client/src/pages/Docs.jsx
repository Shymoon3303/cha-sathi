import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useLang } from '../lib/i18n.jsx';
import { useApp } from '../lib/store.jsx';
import { roles } from '../lib/labels.js';
import { libraries } from '../lib/libraries.js';
import { photos } from '../lib/photos.js';
import { LangButton, Logo, Notice } from '../ui.jsx';
import { expectedPay, jointMinimum } from '../../../shared/wage.js';

const Code = ({ children }) => <pre className="on-dark overflow-x-auto rounded-xl bg-deep px-5 py-4 font-mono text-[15px] leading-relaxed text-white" tabIndex={0}>{children}</pre>;
const repository = 'https://github.com/Shymoon3303/cha-sathi';
const List = ({ items }) => <ul className="list-disc space-y-2 pl-5 marker:text-leaf">{items.map((x) => <li key={x}>{x}</li>)}</ul>;

/** Public: opens without signing in, for judges and anyone else. */
export default function Docs() {
  const { t, num, money } = useLang();
  const { config } = useApp();
  // Lets a link such as /docs#pictures open at that part.
  useEffect(() => { if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView(); }, []);
  const rate = { daily_wage: 187, target_kg: 23, extra_rate: 5 };
  const sections = [
    ['overview', t('চা-সাথী কী', 'What Cha-Sathi is'), <>
      <p>{t('চা শ্রমিক দিনের মজুরি পান পাতা তোলার লক্ষ্য ধরে। মজুরি কম হলে প্রায়ই তাঁর নিজের হাতে কোনো হিসাব থাকে না, তাই অভিযোগ টেকে না। অনেকে লিখতে পারেন না, কারও ফোন নেই, বাগানে ইন্টারনেটও দুর্বল।', 'Tea workers are paid by the day against a plucking target. When pay is short, a worker often has no record of her own, so the complaint is easy to dismiss. Many cannot write, some have no phone, and gardens often have weak internet.')}</p>
      <p>{t('চা শ্রমিকের কাজ, মজুরি ও সমস্যার কথা লিখে রাখার এবং সমাধান পর্যন্ত খোঁজ রাখার ব্যবস্থা। শ্রমিক নিজে লিখে বা মুখে বলে জানাতে পারেন। ফোন না থাকলে এনজিও কর্মী তাঁর হয়ে লেখেন। অ্যাডমিন যাচাই করেন, আর সমাধান হয়েছে কি না তা শেষে শ্রমিকই বলেন।', 'A way to record tea workers’ work, wages and problems, and follow each one until it is settled. Workers can write or speak for themselves. An NGO worker records for anyone without a phone. An admin checks each case, and the worker has the last word on whether it is really solved.')}</p>
      <p><strong>{t('লক্ষ্য: SDG ৮ (শোভন কাজ), টার্গেট ৮.৮। শ্রমিকের অধিকার ও নিরাপদ কাজের পরিবেশ।', 'Goal: SDG 8 (Decent Work), target 8.8. Labour rights and safe working environments.')}</strong></p>
      <dl className="grid gap-4 md:grid-cols-3">{[
        [roles.worker, t('কেজি ও টাকা লিখে বা মুখে বলে দেওয়া যায়, পাওনা নিজে হিসাব হয়, মাসের প্রমাণ ফাইল ও শ্রম পরিদর্শন অধিদপ্তরের জন্য অভিযোগপত্র ছাপা যায়, মুখে বলে অভিযোগ, কেসের খোঁজ, সমাধানে হ্যাঁ বা না।', 'Kilos and taka typed or spoken, pay worked out, a monthly evidence file, a ready-to-sign letter to the labour inspection office, complaints by voice, case tracking, and a yes or no when a case is marked solved.')],
        [roles.ngo, t('সম্মতি নিয়ে নিবন্ধন, কার্ড ও পিন, অন্যের হয়ে মজুরি ও অভিযোগ লেখা, নাম গোপন রেখে অভিযোগ।', 'Registration with consent, cards and PINs, recording wages and complaints for others, and anonymous complaints.')],
        [roles.admin, t('মজুরির হার ঠিক করা, কেস যাচাই, যৌথ মজুরি সমস্যার সতর্কতা, দেরি হওয়া কেসের সতর্কতা, ড্যাশবোর্ড ও কার্যবিবরণী।', 'Setting wage rates, reviewing cases, joint wage alerts, late-case alerts, a dashboard and an audit log.')],
      ].map(([role, text]) => <div key={role[1]} className="rounded-2xl bg-t-green p-5"><dt className="text-xl font-bold">{t(...role)}</dt><dd className="mt-1">{text}</dd></div>)}</dl>
      <p>{t('শ্রমিক ও এনজিও কর্মীর প্যানেল ইন্টারনেট ছাড়াও চলে। তথ্য ফোনে তালাবদ্ধ থাকে, সংযোগ এলে নিজে থেকে যায়।', 'The worker and NGO panels work without internet. Records stay encrypted on the device and are sent when there is a connection.')}</p></>],
    ['demo', t('নমুনা লগইন', 'Demo logins'), config.accounts?.length ? <>
      <div className="overflow-x-auto rounded-2xl border border-line bg-white"><table className="w-full min-w-[34rem] text-left"><thead className="bg-t-green"><tr>{[t('প্যানেল', 'Panel'), t('আইডি', 'Login'), t('পাসওয়ার্ড বা পিন', 'Password or PIN'), ''].map((h) => <th key={h} className="px-5 py-3">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-line">{config.accounts.map((a) => <tr key={a.role}><td className="px-5 py-3 font-bold">{t(...roles[a.role])}</td><td className="px-5 py-3 font-mono text-[15px]">{a.login_id}</td><td className="px-5 py-3 font-mono text-[15px]">{a.password}</td><td className="px-5 py-3"><Link className="font-bold text-garden underline underline-offset-4" to={`/login?as=${a.role}`}>{t('প্রবেশ করুন', 'Sign in')}</Link></td></tr>)}</tbody></table></div>
      <p>{t('লগইন পাতায় “ঘর পূরণ করুন” চাপলে এগুলো নিজে বসে যায়। তিনটি প্যানেল একসঙ্গে দেখতে আলাদা ব্রাউজার বা Incognito জানালা ব্যবহার করুন।', '“Fill in the form” on the sign-in page enters these for you. To see two panels at once, use another browser or a private window.')}</p></>
      : !config.accounts ? <p>{t('নমুনা লগইন লোড হচ্ছে…', 'Loading the demo logins…')}</p>
      : <p>{t('এই সার্ভারে নমুনা অ্যাকাউন্ট চালু নেই।', 'Demo accounts are not available on this server.')}</p>],
    ['try', t('৩ মিনিটে দেখে নিন', 'Try it in 3 minutes'), <>
      <ol className="list-decimal space-y-2 pl-6 marker:font-semibold marker:text-leaf">{[
        t('চা শ্রমিক হিসেবে ঢুকুন। মজুরি → কাজ ও মজুরি লিখুন। কেজি ও টাকার নিচে “মুখে বলুন” চাপুন (Chrome, মাইকের অনুমতি দিন), অথবা হাতে লিখুন: ২০ কেজি, ১২০ টাকা। আজকের হিসাব আগে থেকে থাকলে অন্য তারিখ দিন।', 'Sign in as a tea worker. Open Wages, then Add work and wages. Type 20 kg and 120 taka, or switch to Bengali and press “মুখে বলুন” to say them (Chrome, with the microphone allowed). If today is already recorded, pick another date.'),
        t('“ডেমো: সংযোগ বন্ধ” টিক দিয়ে জমা রাখুন। টিক তুলে দিলে হিসাবটি নিজে থেকে চলে যাবে।', 'Tick “Demo: go offline” and save. Untick it and the record is sent by itself.'),
        t('মজুরি → অভিযোগপত্র বানান। “পড়ে শোনান” চেপে চিঠির মূল কথা শুনুন।', 'Open Wages, then the complaint letter. Press “Read it to me” to hear its main points in Bengali.'),
        t('Incognito জানালায় অ্যাডমিন হিসেবে ঢুকুন। দেরি হওয়া কেস ও যৌথ মজুরি সমস্যার সতর্কতা দেখুন।', 'In a private window, sign in as the admin. See the alerts for a late case and for a shared wage problem.'),
        t('শ্রমিকের ড্যাশবোর্ডে “উত্তর দিন” চেপে “না” বলুন। কেসটি আবার পর্যালোচনায় ফিরবে।', 'On the worker’s dashboard, answer “no” to whether the problem is really solved. The case goes back to review.'),
      ].map((step) => <li key={step}>{step}</li>)}</ol>
      <p>{t('সবাই একই নমুনা তথ্য ব্যবহার করেন, তাই আগে কেউ চেষ্টা করলে কোনো কোনো ধাপ আগেই হয়ে থাকতে পারে।', 'Everyone shares the same sample data, so a step may already have been done by an earlier visitor.')}</p></>],
    ['wage', t('পাওনা কীভাবে হিসাব হয়', 'How pay is worked out'), <>
      <p>{t('অ্যাডমিন দিনের মজুরি, লক্ষ্য (কেজি), বাড়তি কেজির হার ও শুরুর তারিখ ঠিক করেন। হার সব বাগানের জন্য বা একটি বাগানের জন্য দেওয়া যায়। পাতা তোলার কেজি লিখলে অ্যাপ পাওনা হিসাব করে।', 'The admin sets the daily wage, the target in kilos, the rate for extra kilos and a start date, for all gardens or for one. Enter the kilos plucked and the app works out the pay.')}</p>
      <List items={[t('লক্ষ্য বা তার বেশি: দিনের মজুরি + (কেজি − লক্ষ্য) × বাড়তি হার', 'At or above target: daily wage + (kg − target) × extra rate'), t('লক্ষ্যের কম: দিনের মজুরি × কেজি ÷ লক্ষ্য', 'Below target: daily wage × kg ÷ target'),
        t(`উদাহরণ: দিনে ${money(187)}, লক্ষ্য ${num(23)} কেজি হলে ${num(20)} কেজিতে পাওনা ${money(expectedPay(rate, 20))}`, `Example: at ${money(187)} a day and a ${num(23)} kg target, ${num(20)} kg earns ${money(expectedPay(rate, 20))}`),
        t('পাতা তোলা ছাড়া অন্য কাজের পাওনা হাতে লেখা হয়।', 'Pay for work other than plucking is typed in by hand.'), t('১ টাকার কম পার্থক্য খুচরার হিসাব ধরা হয়, কম পাওয়া হিসেবে নয়।', 'A difference of less than 1 taka is treated as rounding, not as a shortfall.')]} />
      <Notice><strong>{t('এটি ধরে নেওয়া নিয়ম।', 'This rule is an assumption.')}</strong> {t('লক্ষ্যের কম তুললে কত কাটা হয়, তা বাগানভেদে আলাদা হতে পারে। নমুনার হার (১৮৭ টাকা, ২৩ কেজি, বাড়তি কেজিতে ৫ টাকা) শুধু দেখানোর জন্য। আসল ব্যবহারের আগে প্রতিটি বাগানের নিয়ম মিলিয়ে নিতে হবে।', 'Gardens may deduct differently when a worker is below target. The sample rate (187 taka, 23 kg, 5 taka per extra kilo) is for the demo only. Check each garden’s own rule before real use.')}</Notice></>],
    ['joint', t('যৌথ সমস্যার সতর্কতা', 'Joint wage alerts'), <p>{t(`এক বাগানে এক মাসে অন্তত ${num(jointMinimum)} জন আলাদা শ্রমিকের মজুরি কম হলে অ্যাডমিন সতর্কতা দেখেন। সেখানে শুধু কতজন আর মোট কত টাকা, কারও নাম বা কার্ড নম্বর নেই। এর কম হলে কিছুই দেখানো হয় না, যাতে কাউকে চেনা না যায়।`, `When at least ${jointMinimum} different workers in one garden are paid short in the same month, the admin sees an alert with only the number of workers and the total. There are no names or card numbers. Below that number nothing is shown, so no one can be singled out.`)}</p>],
    ['setup', t('নিজের কম্পিউটারে চালানো', 'Run it yourself'), <>
      <p>{t('পুরো কোড GitHub-এ: ', 'The full source is on GitHub: ')}<a className="font-semibold text-garden underline" href={repository}>github.com/Shymoon3303/cha-sathi</a></p>
      <p>{t('Node.js ২২ বা নতুন লাগবে। আলাদা ডেটাবেস বসাতে হয় না। একটি একটি করে চালান:', 'You need Node.js 22 or newer. There is no database to install. Run one at a time:')}</p>
      <Code>{`git clone ${repository}.git\ncd cha-sathi\nnpm install\nnpm run build\nnpm start`}</Code>
      <p>{t('তারপর http://localhost:4000 খুলুন। Windows PowerShell-এ npm বন্ধ থাকলে npm.cmd লিখুন।', 'Then open http://localhost:4000. If Windows PowerShell blocks npm, type npm.cmd instead.')}</p>
      <p>{t('স্বয়ংক্রিয় পরীক্ষা চালাতে npm test। নমুনা তথ্য আগের অবস্থায় আনতে সার্ভার বন্ধ করে npm run reset।', 'npm test runs the automated tests. npm run reset, with the server stopped, restores the sample data.')}</p>
      <p>{t('অনলাইনে চালাতে একটি PostgreSQL ডেটাবেস ও এই সেটিংগুলো লাগবে:', 'To put it online you need a hosted PostgreSQL database and these settings:')}</p>
      <Code>{'NODE_ENV=production\nJWT_SECRET=<long random text>\nDATABASE_URL=postgresql://...'}</Code>
      <p>{t('আমাদের লাইভ সাইট চলে Render-এ, ডেটাবেস Neon-এ, দুটোই ফ্রি প্ল্যানে। সার্ভার যাতে ঘুমিয়ে না পড়ে, তাই UptimeRobot ৫ মিনিট পরপর সাইটটি খোলে।', 'Our live site runs on Render with a Neon database, both on free plans. UptimeRobot opens the site every 5 minutes so that the server does not go to sleep.')}</p></>],
    ['disclosure', t('AI ও লাইব্রেরি', 'AI and libraries'), <>
      <div className="grid gap-4 md:grid-cols-2"><div className="rounded-2xl bg-t-lilac p-5"><h3 className="text-xl font-bold">{t('AI কী করেছে', 'What AI did')}</h3><p className="mt-1">{t('টিমের প্রস্তাব, নকশার নমুনা ও নির্দেশ থেকে Anthropic-এর Claude এই সংস্করণের কোড, স্ক্রিন, বাংলা ও ইংরেজি লেখা, নমুনা তথ্য, পরীক্ষা ও ডকুমেন্টেশন তৈরি করেছে। কিছু ফিচার, মজুরির নিয়ম ও যৌথ সতর্কতার সীমার পরামর্শও Claude দিয়েছে। নকশার ধারণা তৈরিতে OpenAI-এর ChatGPT ব্যবহার করা হয়েছে।', 'Working from the team’s proposal, design mockup and instructions, Anthropic’s Claude produced this version’s code, screens, Bengali and English text, sample data, tests and documentation. Claude also suggested features, the wage rule and the joint-alert limit. OpenAI’s ChatGPT was used for the design concept.')}</p></div>
        <div className="rounded-2xl bg-t-green p-5"><h3 className="text-xl font-bold">{t('টিম কী করেছে', 'What the team did')}</h3><p className="mt-1">{t('Infinite Loop টিম', 'Team Infinite Loop')}</p><ul className="mt-2 space-y-2">{[
          ['Tayamul Islam Shymoon', t('SDG ৮ ও চা শ্রমিকের সমস্যা বাছাই, রিপোজিটরি, ডেটাবেস ও লাইভ সাইট, কেজি ও টাকা মুখে বলার ভাবনা, ElevenLabs-এ অডিও তৈরি।', 'chose SDG 8 and the tea workers’ problem, set up the repository, database and live site, had the idea of saying kilos and taka aloud, and made the ElevenLabs audio.')],
          ['Ayman Nehar Siddiqa Sayma', t('স্ক্রিনের নকশা ও থিম, ছবি, প্রথম পাতার স্লাইড ও লগইন পাতা, তিন প্যানেল ও শুরুর কয়েকটি ফিচার বাছাই, ফোন ও কম্পিউটারে পরীক্ষা।', 'interface design and theme, pictures, the home page slider and sign-in page, the choice of three panels and a few of the first features, testing on phone and computer.')],
          ['Mahib Ullah', t('ডেমো ভিডিও ও লাইভ সাইটের শেষ পরীক্ষা।', 'the demo video and final testing of the live site.')],
        ].map(([name, work]) => <li key={name}><strong>{name}:</strong> {work}</li>)}</ul><p className="mt-2">{t('Claude-এর কোন পরামর্শ নেওয়া হবে, তা টিম মিলে ঠিক করেছে।', 'Together they decided which of Claude’s suggestions to use.')}</p></div></div>
      <p>{t('অ্যাপের নিজের কোনো AI মডেল নেই। পাওনার হিসাব ও সতর্কতা সাধারণ নিয়মে চলে। কেজি বা টাকা মুখে বললে ব্রাউজারের নিজের কথা চেনার সেবা (Chrome-এ Google-এর) শব্দ থেকে লেখা বানায়, তাই কথাটি সেই কোম্পানির সার্ভারে যেতে পারে। অ্যাপ তা জমা রাখে না। লেখা থেকে সংখ্যা বের করে অ্যাপের নিজের নিয়ম। “পড়ে শোনান”-এর বাংলা কণ্ঠ AI দিয়ে আগে থেকে তৈরি রেকর্ড। কণ্ঠ: elevenlabs.io (Farzana, মডেল Eleven v3)। টিম কণ্ঠ বেছে অডিও তৈরি করেছে, Claude লেখাটি লিখেছে ও অডিও কেটে জোড়া দিয়েছে।', 'The app has no AI model of its own. Pay and alerts follow fixed rules. When kilos or taka are spoken, the browser’s own speech recognition (Google’s in Chrome) turns the sound into words, so it may go to that company’s server. The app does not keep it, and its own rules read the number. The Bengali voice behind “Read it to me” is an AI-generated recording made in advance. Voice: elevenlabs.io (Farzana, model Eleven v3). The team chose the voice and generated the audio; Claude wrote the script and cut the audio into pieces.')}</p>
      <div className="overflow-x-auto rounded-2xl border border-line bg-white"><table className="w-full text-left"><thead className="bg-t-green"><tr>{[t('লাইব্রেরি', 'Library'), t('কাজ', 'Used for'), t('লাইসেন্স', 'Licence')].map((h) => <th key={h} className="px-4 py-3 md:px-5">{h}</th>)}</tr></thead><tbody className="divide-y divide-line">{libraries.map(([name, licence, bn, en]) => <tr key={name}><td className="px-4 py-2.5 font-semibold md:px-5">{name}</td><td className="px-4 py-2.5 md:px-5">{t(bn, en)}</td><td className="px-4 py-2.5 whitespace-nowrap md:px-5">{licence}</td></tr>)}</tbody></table></div></>],
    ['pictures', t('ছবি', 'Pictures'), <>
      <p>{t('প্রথম পাতার ছবিগুলো বাংলাদেশের আসল চা শ্রমিকদের, উন্মুক্ত লাইসেন্সে পাওয়া। তাঁরা এই অ্যাপের ব্যবহারকারী নন, আর এখানকার কোনো অভিযোগের সঙ্গে তাঁদের সম্পর্ক নেই। ছবিগুলো কেটে ছোট করা হয়েছে। কম্পিউটারের জন্য ১ ও ৩ নম্বর ছবির বাঁ পাশে সেই ছবিরই পেছনের দৃশ্য ঝাপসা করে বাড়ানো হয়েছে, মানুষ একই আছেন। লাইসেন্স আগেরটাই আছে।', 'The home page pictures show real tea workers in Bangladesh and come with open licences. They do not use this app and have no link to any complaint in it. The pictures were cropped and made smaller. For computer screens, pictures 1 and 3 were widened on the left with a blurred copy of their own background; the people are unchanged. All keep their original licences.')}</p>
      <ol className="list-decimal space-y-2 pl-6 marker:font-semibold marker:text-leaf">{photos.map((p) => <li key={p.file}>{t(`${p.alt[0]}। ছবি: `, `${p.alt[1]}. Photo: `)}<a className="font-semibold text-garden underline" href={p.page}>{p.by}</a>, <a className="text-garden underline" href={p.licence[1]}>{p.licence[0]}</a></li>)}</ol>
      <p>{t('বাগানের ছবি Unsplash লাইসেন্সে: ', 'Garden photos, under the Unsplash License: ')}Mosharraf Hossain, Md Samsuzzoha Shayon.</p></>],
    ['limits', t('সীমাবদ্ধতা', 'Limitations'), <List items={[
      t('এটি হ্যাকাথনের নমুনা। সব নাম, বাগান, মজুরি ও সেবাকেন্দ্র কাল্পনিক। শুধু ৯৯৯, ১৬২৬৩ ও ১৬৩৫৭ আসল নম্বর। “ডেমো: সংযোগ বন্ধ” সুইচ সংযোগ হারানোর অভিনয় মাত্র, তবে এর পেছনে তথ্য জমা রাখার ব্যবস্থাটি আসল।', 'This is a hackathon prototype. All names, gardens, wages and service points are invented. Only the numbers 999, 16263 and 16357 are real. The “Demo: go offline” switch only imitates a lost connection; the offline queue behind it is real.'),
      t('মালিককে টাকা দিতে বাধ্য করতে পারে না, আর হিসাবে কম মানেই অন্যায় প্রমাণিত নয়।', 'It cannot force an employer to pay, and a shortfall is not proof of wrongdoing.'),
      t('প্রমাণ ফাইল যাচাই করা দলিল নয়, লেখা হিসাবের কপি।', 'The evidence file is a copy of what was entered, not a verified document.'),
      t('অভিযোগপত্র একটি খসড়া। এতে আইনের ধারা বা সময়সীমা নেই, আইনজীবী বা অধিদপ্তর এটি যাচাই করেনি, আর অ্যাপ নিজে কোথাও পাঠায় না।', 'The complaint letter is a draft. It quotes no law or deadline, has not been checked by a lawyer or the inspection office, and the app does not send it anywhere.'),
      t('জমা দেওয়া মজুরির হিসাব পরে বদলানো বা মোছা যায় না। এক দিনে পাতা তোলার একটিই হিসাব থাকে।', 'A saved wage record cannot be changed or deleted, and each day holds one plucking record.'),
      t('নাম গোপন রাখা অভিযোগ যে এনজিও কর্মী লেখেন, তিনি মানুষটিকে চেনেন। বিবরণ থেকেও পরিচয় বোঝা যেতে পারে।', 'The NGO worker who takes an anonymous complaint still knows who made it, and the description itself may give someone away.'),
      t('৬ সংখ্যার পিন ছোট। কারও হাতে ফোন থাকলে দক্ষ কেউ সময় নিয়ে তা ভাঙতে পারে।', 'A 6-digit PIN is short. A skilled person holding the phone could break it in time.'),
      t('“পড়ে শোনান” মাসের মোট হিসাব, চিঠির মূল কথা, কেসের অবস্থা, সমস্যা জানানোর নিয়ম ও হেল্পলাইন পড়ে শোনায়, প্রতিটি লাইন নয়।', '“Read it to me” covers the month’s totals, the main points of the letter, where a case stands, how to report a problem and the helplines, not every line.'),
      t('মুখে সংখ্যা বলতে ইন্টারনেট ও Chrome-এর মতো ব্রাউজার লাগে। বেশি শব্দে বা আঞ্চলিক উচ্চারণে ভুল হতে পারে, তাই জমার আগে অ্যাপ সংখ্যাটি শুনিয়ে দেয়।', 'Saying a number needs the internet and a browser such as Chrome. Noise or dialect can be misheard, so the app says the number back before anything is saved.'),
      t('ছবি জমা দেওয়া ও SMS এখনও নেই।', 'Photo uploads and SMS are not built yet.'),
      t('আসল চা শ্রমিক বা মাঠের সংস্থার সঙ্গে এখনও যাচাই করা হয়নি।', 'It has not yet been checked with real tea workers or a field organisation.')]} />],
  ];
  return <>
    <header className="sticky top-0 z-30 border-b border-line bg-white/95"><div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2.5 md:px-8"><Link to="/"><Logo /></Link><div className="flex items-center gap-1"><LangButton /><Link to="/login" className="btn btn-main">{t('লগইন', 'Sign in')}</Link></div></div></header>
    <div className="mx-auto max-w-6xl px-4 py-10 md:px-8 lg:grid lg:grid-cols-[13rem_1fr] lg:gap-12">
      <nav aria-label={t('সূচি', 'Contents')} className="max-lg:mb-10"><ul className="flex flex-wrap gap-x-5 lg:sticky lg:top-24 lg:flex-col">{sections.map(([id, title]) => <li key={id}><a href={`#${id}`} className="block py-1.5 font-semibold text-garden hover:underline">{title}</a></li>)}</ul></nav>
      <main className="min-w-0"><h1 className="text-4xl font-extrabold md:text-5xl">{t('ডকুমেন্টেশন', 'Documentation')}</h1>
        {sections.map(([id, title, body]) => <section key={id} id={id} className="mt-12 scroll-mt-24 space-y-4 [&_p]:max-w-[70ch]"><h2 className="text-3xl font-extrabold">{title}</h2>{body}</section>)}</main>
    </div>
  </>;
}
