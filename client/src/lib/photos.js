// The home page slideshow, in order: each picture and the words that appear over it.
// For every picture, client/public/img holds worker-N-wide.webp for computers and worker-N.webp for phones.
// "focus" says which part must stay in view when the screen cuts the picture: first phone, then computer.
// The licences ask for the photographer's name and a link, so keep "by", "page" and "licence" with each picture.
const ccBySa = ['CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/'];
const commons = 'https://commons.wikimedia.org/wiki/File:';

export const photos = [
  { file: 'worker-1', focus: ['50% 20%', '75% 45%'], by: 'MD sajjad hossain photography', page: `${commons}Female_tea_worker.jpg`, licence: ccBySa,
    alt: ['বাঁশের টুপি মাথায় দুজন নারী চা পাতা তুলছেন', 'Two women in bamboo hats picking tea leaves'],
    title: ['চা-সাথী', 'Cha-Sathi'], big: true, text: ['প্রতিটি চা-শ্রমিকের জন্য নিরাপদ জীবন, ন্যায্য অধিকার', 'A safe life and fair rights for every tea worker'] },
  { file: 'worker-2', focus: ['50% 35%', '100% 45%'], by: 'Saif@ Mobilephotography', page: 'https://unsplash.com/photos/SAUotxT6RM8', licence: ['Unsplash License', 'https://unsplash.com/license'],
    alt: ['শ্রীমঙ্গলের বাগানে চা পাতা তুলছেন একজন নারী', 'A woman picking tea leaves in Sreemangal'],
    title: ['মজুরির হিসাব নিজেই দেখুন', 'See how your wage adds up'], text: ['কত কেজি তুলেছেন লিখুন, কত টাকা পাওনা সঙ্গে সঙ্গে জানুন।', 'Enter the kilos you picked and know at once what you are owed.'] },
  { file: 'worker-3', focus: ['50% 10%', '40% 25%'], by: 'Anik Sarker', page: `${commons}${encodeURIComponent('চা_শ্রমিক')}.jpg`, licence: ccBySa,
    alt: ['সিলেটের কালাগুল চা বাগানে কাজ করছেন একজন চা শ্রমিক', 'A tea worker at Kalagul Tea Garden, Sylhet'],
    title: ['ইন্টারনেট ছাড়াও চলে', 'It works without internet'], text: ['বাগানে নেটওয়ার্ক না থাকলেও লিখুন। সংযোগ এলে নিজে থেকেই জমা হবে।', 'No signal in the garden? Write it anyway. It is sent when you are back online.'] },
  { file: 'worker-4', focus: ['50% 10%', '50% 30%'], by: 'Tanvirislamdip2610', page: `${commons}TID_4967.jpg`, licence: ccBySa,
    alt: ['মাধবপুর লেকের পাশের বাগানে একজন চা শ্রমিক, পেছন থেকে', 'A tea worker seen from behind, in a garden beside the lake at Madhabpur'],
    title: ['লিখতে না পারলে মুখে বলুন', 'Cannot write? Just say it'], text: ['কথা রেকর্ড করে সমস্যা জানান, সঙ্গে সঙ্গে কেস নম্বর পান।', 'Record the problem in your own voice and get a case number straight away.'] },
  { file: 'worker-5', focus: ['50% 35%', '50% 45%'], by: 'Taufik0', page: `${commons}Tea_garden_beauty.jpg`, licence: ccBySa,
    alt: ['সিলেট অঞ্চলের এক চা বাগানের পথে মাথায় বোঝা নিয়ে হাঁটছেন কয়েকজন নারী', 'Women carrying loads on their heads along a tea garden path in the Sylhet region'],
    title: ['সমাধান পর্যন্ত পাশে আছি', 'With you until it is settled'], text: ['কে, কবে, কী করেছেন, কেসের প্রতিটি ধাপ নিজে দেখুন।', 'See every step of your case: who did what, and when.'] },
];
