# চা-সাথী (Cha-Sathi)

A welfare and accountability platform for tea workers in Bangladesh. Hackathon prototype for SDG 8 (Decent Work and Economic Growth), **target 8.8**: labour rights and safe working environments.
Workers record their work and pay, report problems in writing or by voice, and have the last word on whether a problem is solved. An NGO worker does the same for anyone without a phone. An admin checks each case.

**All names, gardens, amounts and cases in this project are fictional.** The “Demo: go offline” switch only imitates a lost connection; the offline queue behind it is real.

- Demo script, under 3 minutes: [DEMO.md](DEMO.md)
- Documentation inside the app, no sign-in needed: `/docs`

## Run it

You need Node.js 22 or newer. There is no database to install: without `DATABASE_URL` the app runs a built-in PostgreSQL (PGlite). Run these one at a time in this folder:

```
npm install
npm run build
npm start
```

Open http://localhost:4000. If Windows PowerShell blocks `npm`, type `npm.cmd` instead. While coding, use `npm run dev` and open http://localhost:5173 (offline page loading works only in the built version).

| Panel | Login | Password or PIN |
|---|---|---|
| Tea worker (চা শ্রমিক) | W-CAFE2026 | 202612 |
| NGO worker (এনজিও কর্মী) | ngo@demo.cha | cha-demo-2026 |
| Admin (অ্যাডমিন) | admin@demo.cha | cha-demo-2026 |

`npm test` runs the API tests. `npm run reset` (server stopped) restores the sample data.

## Features

**Tea worker:** sign in with a card and PIN; type or say the kilos plucked and the taka received, and see the pay worked out; monthly totals, read aloud; a printable evidence file; a ready-to-sign complaint letter to the labour inspection office (DIFE), in Bengali, with its main points read aloud before signing; problems reported by picture, voice or text; keep a report from the NGO worker; follow each case, hear where it stands, and answer yes or no when it is marked solved; services and helplines; erase name and phone.

**NGO worker:** register workers with consent; issue cards and PINs; record wages, complaints and welfare problems for others; anonymous complaints; print case slips, evidence files and complaint letters; enter a worker's yes or no.

**Admin:** set wage rates; dashboard; joint wage alerts; late-case alerts (new cases not opened for 3 days, or 1 day if urgent); review, verify, refer and close cases; see names only by giving a reason; audit log; users.

**Everywhere:** worker and NGO panels work without internet and sync on their own; no duplicates; encrypted on the device; Bengali and English; phone and computer.

## How pay is worked out

The admin sets a daily wage, a target in kilos, a rate for extra kilos and a start date, for all gardens or for one.

- At or above target: `daily wage + (kg − target) × extra rate`
- Below target: `daily wage × kg ÷ target`
- Example: 187 taka, 23 kg target, 20 kg plucked = 162.61 taka
- Work other than plucking is typed in by hand
- A difference of less than 1 taka counts as rounding, not as a shortfall

**The below-target rule is an assumption.** Gardens may deduct differently. The sample rate (187 taka, 23 kg, 5 taka per extra kilo) is for the demo only. Check each garden's rule before real use.

A new rate never changes records already saved. The formula lives in one file, `shared/wage.js`, used by both the server and the app; the server's result is the one that counts.

## Disclosure: AI, team, libraries, pictures

**What AI did**

- **Claude (Anthropic)** wrote this version's code, screens, Bengali and English text, sample data, tests and documentation, including this README and the demo script, working from the team's proposal, design mockup and instructions. It also suggested features, the wage rule and the joint-alert limit, and wrote later bug fixes.
- **ChatGPT (OpenAI)** was used for the design concept.
- **ElevenLabs** (voice: elevenlabs.io, "Farzana - Gentle and Expressive", model Eleven v3) spoke the Bengali that the app reads aloud. It is an AI-generated voice. The team chose the voice and generated the audio in advance; Claude wrote the script and cut the audio into short pieces.

**What the team did**

- **Sayma:** user interface design and theme, pictures, the choice of three panels and a few of the first features, testing on phone and computer.
- **Shymoon:** chose SDG 8 and the tea workers' problem; set up the repository, the database and the live site; had the idea of saying kilos and taka instead of typing them; made the ElevenLabs audio.
- **Mahib Ullah:** the demo video, and final testing of the live site.
- **Together:** decided which of Claude's suggestions to use and in what order, and ran the app on their own computers.

**Repository history.** The repository was opened late on 30 December 2026. The first commit holds everything built in the round up to then. Later work is committed step by step.

**The app has no AI model of its own.** Pay and alerts follow fixed rules. One button uses an outside service: when a worker says a number instead of typing it, the browser's own speech recognition (Google's in Chrome) turns the sound into words, so the sound may go to that company's server. The app does not keep it. Rules in `shared/spokenNumber.js` then read the number, and the app says it back. Reading aloud in Bengali plays the recorded pieces one after another, so it needs no Bengali voice on the device and works offline once the recording has loaded. In English it uses the device's own voice.

**Libraries**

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

**Pictures**

- Home page slider: real tea workers in Bangladesh, from open-licence photos. They do not use this app and have no link to any complaint in it. Each has a phone version (`worker-1.webp`) and a computer version (`worker-1-wide.webp`). The photos were cropped and made smaller, and the computer versions of 1 and 3 were widened on the left with a blurred copy of their own background; the people are unchanged. Each keeps its original licence.
  1. `worker-1.webp`: [Female tea worker](https://commons.wikimedia.org/wiki/File:Female_tea_worker.jpg) by MD sajjad hossain photography, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
  2. `worker-2.webp`: [Sreemangal](https://unsplash.com/photos/SAUotxT6RM8) by Saif@ Mobilephotography, [Unsplash License](https://unsplash.com/license)
  3. `worker-3.webp`: [চা শ্রমিক](https://commons.wikimedia.org/wiki/File:%E0%A6%9A%E0%A6%BE_%E0%A6%B6%E0%A7%8D%E0%A6%B0%E0%A6%AE%E0%A6%BF%E0%A6%95.jpg), Kalagul Tea Garden, Sylhet, by Anik Sarker, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
  4. `worker-4.webp`: [TID 4967](https://commons.wikimedia.org/wiki/File:TID_4967.jpg), Madhabpur, Sreemangal, by Tanvirislamdip2610, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
  5. `worker-5.webp`: [Tea garden beauty](https://commons.wikimedia.org/wiki/File:Tea_garden_beauty.jpg), Sylhet region, by Taufik0, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
- To change a slider picture or the words over it, edit `client/src/lib/photos.js` and the files in `client/public/img`.
- Garden photos, Unsplash License: Mosharraf Hossain ([`valley.webp`](https://unsplash.com/photos/i3W2OJRKsL0); [`hill.webp` and `hill-wide.webp`](https://unsplash.com/photos/0cld8OL3hX0), Sreemangal, on the sign-in page, cropped and made a little warmer), [Md Samsuzzoha Shayon](https://unsplash.com/photos/2XBfNQD0i0Y) (`leaves.webp`).
- Logo: drawn for this project.

## Put it online

One web service serves both the API and the app, with a separate hosted PostgreSQL. `render.yaml` holds the settings for Render; the database can be any PostgreSQL, for example Neon. Our live site uses Render and Neon on their free plans. A free Render service sleeps when idle, so UptimeRobot opens `/api/config` every 5 minutes to keep it awake.

1. Put this folder in a GitHub repository, with `package.json` at the top level.
2. Create a PostgreSQL database and copy its connection string (`postgresql://...`).
3. On Render choose New, then Blueprint, pick the repository, and paste the connection string as `DATABASE_URL`. `JWT_SECRET` is made for you.
4. Open the address it gives you, then `/docs`.

On another host, use build command `npm install --include=dev && npm run build`, start command `npm start`, and set `NODE_ENV=production`, `JWT_SECRET` (long and random) and `DATABASE_URL`. In production the server refuses to start without `DATABASE_URL`, because a host's local files, and with them the built-in database, are lost on restart.

HTTPS is required: browsers block encryption and the microphone on plain http, except on localhost.

**Check that data is kept:** save a wage, restart the service from the host's dashboard, sign in again. The wage should still be there.

**Restore the sample data online.** This erases everything in that database. In Windows CMD, in this folder:

```
set DATABASE_URL=postgresql://...
npm run reset -- --yes
```

Demo accounts are public. Before any real use, set `DEMO_MODE=false` on a **new** database. That leaves no accounts, so the first admin has to be inserted by hand.

## How it is built

```
Phone or computer                         Server
 form or voice -> encrypt -> IndexedDB --> POST /api/sync
         AES-GCM key from password/PIN     check role, consent and ownership
         case number made on the device    claim client ID + save, in one transaction
                                           audit log -> PostgreSQL
```

- `shared/wage.js`: the pay formula, the 1 taka rounding rule and the joint-alert minimum.
- `client/src/pages/`: `Worker.jsx`, `Ngo.jsx` and `Admin.jsx` are the three panels. `Cases.jsx`, `Evidence.jsx`, `Letter.jsx` and `Docs.jsx` are shared.
- `client/src/lib/`: `store.jsx` (sign-in, offline queue, sync), `vault.js` (encryption), `Voice.jsx` (recording), `Speak.jsx` (reading aloud), `SayNumber.jsx` (saying a number instead of typing it).
- `shared/voice.js` picks the recorded pieces for an amount, a month, a letter or a case. The recording is in `client/src/voice/`.
- `shared/spokenNumber.js` turns spoken Bengali such as “সাড়ে বিশ কেজি” into a number. If it is unclear it asks again instead of guessing.
- `server/src/`: `sync.js` (every record from the field), `cases.js` (who sees what, which status follows which), `rates.js`, `admin.js`, `schema.sql`.

| A judge may ask | Answer |
|---|---|
| What about workers with no phone? | An NGO worker records for them and gives a paper slip. The worker panel is optional. |
| Can the app be tricked into a different pay figure? | The server works out plucking pay itself and ignores the figure the device sends. |
| Two people enter the same day? | A day holds one plucking record per worker. The second is refused with a message. |
| Sent twice on a bad connection? | The client-made ID is claimed in the same transaction as the save, so a repeat is ignored. |
| Can the admin close a case that is not solved? | The worker can answer no, which sends it back to review. An NGO worker can answer for them, and the worker can overrule that. |
| Does the joint alert expose anyone? | It gives a count and a total only, and groups under 5 are filtered out in the database query. |
| Can the admin see names? | Only by writing a reason, which goes into the audit log. Playing a voice message is logged too. |
| Phone is lost or shared? | Records on it are encrypted, and signing out deletes the key. |

## Limitations

- It cannot force an employer to pay, and a shortfall is not proof of wrongdoing. The evidence file is a copy of what was entered, not a verified document.
- The complaint letter is a draft built from those figures. It quotes no law or deadline, has not been checked by a lawyer or DIFE, and the app does not send it anywhere.
- A saved wage record cannot be changed or deleted.
- The NGO worker who takes an anonymous complaint still knows who made it, and the description itself may give someone away.
- A 6-digit PIN is short. A skilled person holding the phone could break it in time.
- Read-aloud covers the month's totals, the main points of the letter, where a case stands, how to report a problem and the helplines. It does not read every line, and amounts are joined from short pieces.
- Case notes, sent voice messages and the admin panel need a connection.
- Saying a number needs a connection and a browser with Bengali speech recognition, such as Chrome. Elsewhere the button is hidden or asks the worker to type. Noise and strong dialects can be misheard, so the app says each number back before anything is saved.
- The garden service list is sample data. The helplines 999, 16263 and 16357 are real.
- One organisation only; no photo uploads or SMS; no password reset for NGO workers and admins; no automatic deletion of old records.
- Not yet checked with real tea workers or a field organisation.
