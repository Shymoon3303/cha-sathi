# চা-সাথী (Cha-Sathi)

**A tea worker's own record of work, pay and complaints. It can be spoken instead of typed, and it works without internet.**

- **Live app:** https://cha-sathi.onrender.com
- **Documentation:** https://cha-sathi.onrender.com/docs
- **Domain:** SDG 8, Decent Work and Economic Growth. **Target 8.8:** labour rights and safe working environments
- **Event:** SEU CS SPARK 2026 Hackathon, Round 1. **Team:** Infinite Loop

| Worker's home | Saying the kilos and taka | Complaint letter |
|---|---|---|
| <img src="screenshots/worker-home.webp" width="240" alt="Worker's home page with this month's pay"> | <img src="screenshots/wage-by-voice.webp" width="240" alt="Wage form with a button for speaking the number"> | <img src="screenshots/complaint-letter.webp" width="240" alt="Complaint letter page with read-aloud and print buttons"> |

<img src="screenshots/admin-dashboard.webp" width="740" alt="Admin dashboard with alerts for late cases and shared wage problems">

## The problem

Tea workers in Bangladesh are paid by the day against a plucking target. When pay is short, a worker often has no record of the kilos plucked, the amount due or the amount received, so a complaint is easy to dismiss. Many workers cannot fill in a written form, and gardens often have weak internet.

## What Cha-Sathi does

The worker types or says the kilos and the taka received. The app works out the pay due and the shortfall, and keeps the record. From it the worker can complain by voice, print an evidence file, or print a letter ready to sign. An NGO worker does the same for anyone without a phone. An admin checks each case, but the worker has the last word on whether the problem is solved.

## Try it

Open https://cha-sathi.onrender.com/login, choose a panel, and press “ঘর পূরণ করুন” to fill in the details.

| Panel | Login | Password or PIN |
|---|---|---|
| Tea worker (চা শ্রমিক) | W-CAFE2026 | 202612 |
| NGO worker (এনজিও কর্মী) | ngo@demo.cha | cha-demo-2026 |
| Admin (অ্যাডমিন) | admin@demo.cha | cha-demo-2026 |

To see two panels at once, open the second in an incognito window. A short tour is at https://cha-sathi.onrender.com/docs#try. Everyone shares the same sample data, so a step may already have been done by an earlier visitor. Speaking a number works best in Chrome, with the microphone allowed.

**All names, gardens, amounts and cases are fictional sample data.** The “Demo: go offline” switch only imitates a lost connection; the offline queue behind it is real.

## Features

**Tea worker**
- Type or say the kilos plucked and the taka received; the pay due and the shortfall are worked out
- Hear monthly totals, case news, helplines and the main points of the letter read aloud in Bengali
- A printable evidence file, and a ready-to-sign complaint letter to the labour inspection office (DIFE)
- Report a problem by picture, voice or text, and hide it from the NGO worker if needed
- Follow each case, and answer yes or no when it is marked solved
- Erase name and phone

**NGO worker**
- Register workers with consent, and issue cards and PINs
- Record wages, complaints and welfare problems for others, including anonymous complaints
- Print case slips, evidence files and complaint letters
- Enter a worker's yes or no

**Admin**
- Set wage rates; review, verify, refer and close cases
- Joint wage alert when 5 or more workers in one garden are underpaid in a month, without names
- Late-case alert for new cases not opened for 3 days, or 1 day if urgent
- See names only by giving a reason; dashboard, audit log and users

**Everywhere:** worker and NGO panels work without internet and sync on their own; Bengali and English; phone and computer.

## How pay is worked out

The admin sets a daily wage, a target in kilos, a rate for extra kilos and a start date, for all gardens or for one.

- At or above target: `daily wage + (kg − target) × extra rate`
- Below target: `daily wage × kg ÷ target`
- Example: 187 taka, 23 kg target, 20 kg plucked = 162.61 taka
- Work other than plucking is entered by hand
- A difference of less than 1 taka counts as rounding, not as a shortfall

**The below-target rule is an assumption.** Gardens may deduct differently, and the sample rate is for the demo only. Check each garden's rule before real use. A new rate never changes records already saved.

## Run it on your computer

You need Node.js 22 or newer. There is no database to install: without `DATABASE_URL` the app runs a built-in PostgreSQL (PGlite). Run these one at a time:

```
git clone https://github.com/Shymoon3303/cha-sathi.git
cd cha-sathi
npm install
npm run build
npm start
```

Open http://localhost:4000. If Windows PowerShell blocks `npm`, type `npm.cmd` instead.

- `npm test` runs the automated tests on a fresh sample database.
- `npm run reset` (server stopped) restores the sample data.
- `npm run dev` is for coding, at http://localhost:5173.

Exact dependency versions are in `package-lock.json`.

## How it is built

React app, Express API and PostgreSQL, served together as one web service.

```
Phone or computer                         Server
 form or voice -> encrypt -> IndexedDB --> POST /api/sync
         AES-GCM key from password/PIN     check role, consent and ownership
         case number made on the device    claim client ID + save, in one transaction
                                           audit log -> PostgreSQL
```

| Folder | What is in it |
|---|---|
| `shared/` | Rules used by both sides: pay (`wage.js`), spoken Bengali numbers (`spokenNumber.js`), which recorded pieces to play (`voice.js`), the letter, late cases |
| `client/src/pages/` | The three panels (`Worker.jsx`, `Ngo.jsx`, `Admin.jsx`) and shared pages |
| `client/src/lib/` | Sign-in, offline queue and sync (`store.jsx`), encryption (`vault.js`), recording, reading aloud, speaking a number |
| `server/src/` | Records from the field (`sync.js`), cases (`cases.js`), rates, admin, database schema |
| `server/test/` | Automated tests |

**How it protects workers and their data**

- The server works out plucking pay itself and ignores the figure a device sends.
- A day holds one plucking record per worker. A record sent twice on a bad connection is saved once.
- Records waiting on a phone are encrypted, and signing out deletes the key.
- The admin sees a name only after writing a reason, which goes into the audit log.
- The joint alert shows a count and a total only. Groups under 5 are left out in the database query.
- If the worker answers no, a closed case goes back to review.

## Put it online

`render.yaml` holds the settings for Render, and the database can be any PostgreSQL. Our live site uses Render and Neon on their free plans. A free Render service sleeps when idle, so UptimeRobot opens `/api/config` every 5 minutes to keep it awake.

1. On Render choose New, then Blueprint, and pick this repository.
2. Paste a PostgreSQL connection string as `DATABASE_URL`. `JWT_SECRET` is made for you.
3. Open the address it gives you, then `/docs`.

On another host, use build command `npm install --include=dev && npm run build`, start command `npm start`, and set `NODE_ENV=production`, `JWT_SECRET` (long and random) and `DATABASE_URL`. HTTPS is required.

To restore the sample data online, which erases everything in that database, run this in Windows CMD in this folder:

```
set DATABASE_URL=postgresql://...
npm run reset -- --yes
```

Demo accounts are public. Before any real use, set `DEMO_MODE=false` on a new database and add the first admin by hand.

## Team and AI: who did what

**Team Infinite Loop**

- **Tayamul Islam Shymoon:** chose SDG 8 and the tea workers' problem; set up the repository, the database and the live site; had the idea of saying kilos and taka instead of typing them; made the ElevenLabs audio.
- **Ayman Nehar Siddiqa Sayma:** user interface design and theme, pictures, the home page slider and sign-in page, the choice of three panels and a few of the first features; testing on phone and computer.
- **Mahib Ullah:** the demo video, and final testing of the live site.
- **Together:** decided which of Claude's suggestions to use and in what order, and ran the app on their own computers.

**AI tools**

- **Claude (Anthropic)** wrote the code, screens, Bengali and English text, sample data, tests and documentation, including this README and the demo script ([DEMO.md](DEMO.md)), working from the team's proposal, design mockup and instructions. It also suggested features, the wage rule and the joint-alert limit, and fixed bugs. The demo video was also made with Claude.
- **ChatGPT (OpenAI)** was used for the design concept.
- **ElevenLabs** (voice: elevenlabs.io, “Farzana - Gentle and Expressive”, model Eleven v3) spoke the Bengali that the app reads aloud. It is an AI-generated voice. The team chose the voice and generated the audio in advance; Claude wrote the script and cut the audio into short pieces. Every voice in the demo video is AI too (elevenlabs.io), including the one that speaks as Rahima.

**AI inside the app.** The app has no AI model of its own; pay and alerts follow fixed rules. One button uses an outside service: when a worker says a number, the browser's own speech recognition (Google's in Chrome) turns the sound into words, so the sound may go to that company's server. The app does not keep it. Our own rules then read the number, and the app says it back.

**Repository history.** The repository was opened late on 30 December 2026. The first commit holds everything built in the round up to then. Later work is committed step by step.

## Libraries and pictures

| Library | Used for | Licence |
|---|---|---|
| React, React DOM | Screens | MIT |
| React Router | Moving between pages | MIT |
| Vite, @vitejs/plugin-react | Building the app | MIT |
| Tailwind CSS | Styling | MIT |
| Lucide | Icons | ISC |
| Anek Bangla (Fontsource) | Bengali and Latin type | OFL-1.1 |
| Express | Server and API | MIT |
| node-postgres (pg) | Connecting to PostgreSQL | MIT |
| PGlite | Built-in database for local use | Apache-2.0 |
| Zod | Checking incoming data | MIT |
| bcryptjs | Protecting passwords and PINs | BSD-3-Clause |
| jsonwebtoken | Keeping people signed in | MIT |
| Helmet, express-rate-limit | Server security | MIT |
| dotenv | Reading settings | BSD-2-Clause |
| concurrently | Running both parts while coding | MIT |

Demo video: the music was made for the video with the FluidR3 GM sound font (MIT). Its photos are credited on its last screen.

Outside services: Render (hosting), Neon (database), UptimeRobot (keeps the live site awake).

- Home page slider: real tea workers in Bangladesh, from open-licence photos. They do not use this app and have no link to any complaint in it. Each has a phone version (`worker-1.webp`) and a computer version (`worker-1-wide.webp`). The photos were cropped and made smaller, and the computer versions of 1 and 3 were widened on the left with a blurred copy of their own background; the people are unchanged. Each keeps its original licence.
  1. `worker-1.webp`: [Female tea worker](https://commons.wikimedia.org/wiki/File:Female_tea_worker.jpg) by MD sajjad hossain photography, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
  2. `worker-2.webp`: [Sreemangal](https://unsplash.com/photos/SAUotxT6RM8) by Saif@ Mobilephotography, [Unsplash License](https://unsplash.com/license)
  3. `worker-3.webp`: [চা শ্রমিক](https://commons.wikimedia.org/wiki/File:%E0%A6%9A%E0%A6%BE_%E0%A6%B6%E0%A7%8D%E0%A6%B0%E0%A6%AE%E0%A6%BF%E0%A6%95.jpg), Kalagul Tea Garden, Sylhet, by Anik Sarker, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
  4. `worker-4.webp`: [TID 4967](https://commons.wikimedia.org/wiki/File:TID_4967.jpg), Madhabpur, Sreemangal, by Tanvirislamdip2610, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
  5. `worker-5.webp`: [Tea garden beauty](https://commons.wikimedia.org/wiki/File:Tea_garden_beauty.jpg), Sylhet region, by Taufik0, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
- Garden photos, Unsplash License: Mosharraf Hossain ([`valley.webp`](https://unsplash.com/photos/i3W2OJRKsL0); [`hill.webp` and `hill-wide.webp`](https://unsplash.com/photos/0cld8OL3hX0), Sreemangal, on the sign-in page, cropped and made a little warmer), [Md Samsuzzoha Shayon](https://unsplash.com/photos/2XBfNQD0i0Y) (`leaves.webp`).
- Logo: drawn for this project.

## Limitations

- It cannot force an employer to pay, and a shortfall is not proof of wrongdoing. The evidence file is a copy of what was entered, not a verified document.
- The complaint letter is a draft built from those figures. It quotes no law or deadline, has not been checked by a lawyer or DIFE, and the app does not send it anywhere.
- A saved wage record cannot be changed or deleted.
- The NGO worker who takes an anonymous complaint still knows who made it, and the description itself may give someone away.
- A 6-digit PIN is short. A skilled person holding the phone could break it in time.
- Read-aloud covers the month's totals, the main points of the letter, where a case stands, how to report a problem and the helplines. It does not read every line, and amounts are joined from short pieces.
- Case notes, sent voice messages and the admin panel need a connection.
- Saying a number needs a connection and a browser with Bengali speech recognition, such as Chrome. Elsewhere the button is hidden or asks the worker to type. Noise and strong dialects can be misheard, so the app says each number back before anything is saved. In the demo video, Rahima's voice and the listening step are simulated and labelled; in the real app, Chrome listens.
- The garden service list is sample data. The helplines 999, 16263 and 16357 are real.
- One organisation only; no photo uploads or SMS; no password reset for NGO workers and admins; no automatic deletion of old records.
- Not yet checked with real tea workers or a field organisation.
