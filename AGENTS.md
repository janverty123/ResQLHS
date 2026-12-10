# AGENTS.md: ResQLHS

## Current status
Read STATUS.md (progress) and DECISIONS.md (decisions with dates) first.

## Project home and local files
- This Oasan_Project folder is the permanent project home. Keep project files and deliverables inside it.
- ResQLHS is the system name selected by the user. Oasan_Project remains the workspace name; the original archived brief uses ResQ-LHS.
- Save deliverables in exports/, reusable media in assets/, reference material in references/, and project documentation in docs/.
- Read docs/PROJECT.md for the setup status and open decisions. The application has not been scaffolded; the stack below remains a proposal from the source brief.
- When selecting a workflow, read docs/agents/SKILLS.md. Use relevant local skills from .agents/skills/. Before using another available skill for this project, copy its complete folder and supporting resources here and record its origin in that guide.
- For student UI, start with resq-visual-alert-ui and use the Expo and React Native skills as needed. Use web-specific UI recipes for dashboard/; translate general design principles to native controls rather than copying HTML or CSS APIs into app/.
- Keep references/claude-original/ unchanged as the source archive. Its proposed .codex/config.toml is reference material; this import has not enabled additional services.
- Verify current data-source and platform assumptions before implementation. Safety actions, thresholds, and campus routes require school approval before operational use.

## What this project is
ResQLHS is a mobile app for Lagro High School (Quezon City, Philippines). It sends earthquake and typhoon alerts to students' phones and shows what to do visually: a color-coded alert screen, one big action icon, and a campus map with safe zones, evacuation routes, and areas to avoid. Students tap "I'm safe", and school staff see a dashboard of students who have not checked in. It is a school research project built by students with no budget.

## Hard constraints (read first)
1. Free only. Use the Firebase Spark plan, GitHub Actions, and free public data feeds. Do NOT add anything that needs a billing account: no Cloud Functions, no Cloud Storage, no paid APIs, no paid SMS gateway.
2. This is NOT an early-warning system. Alerts arrive after an agency publishes an event, plus a polling delay of several minutes. Never write "predict", "early warning", or "instant" in UI text, comments, or docs. Say "post-event alert".
3. Android first. iOS push needs a paid Apple developer account, so do not build iOS-specific work unless asked.
4. Students are minors. Collect the minimum data and follow the Data Privacy Act of 2012 (RA 10173). Never put real student data in the repo, tests, logs, or prompts. Use fake IDs such as STU-0001.
5. Safety wording belongs to the school DRRM Coordinator. Do not invent evacuation instructions. Use only actions in shared/actions.json and zones in shared/zones.geojson.
6. Alert thresholds in shared/rules.json are PLACEHOLDERS until the DRRM Coordinator approves them. Keep them in that file. Never hard-code thresholds in app code.

## Stack (planned; ask before changing)
- Student app: Expo (React Native), JavaScript, Android first. Push through Firebase Cloud Messaging (FCM). Push needs an Expo development build, not Expo Go.
- Data: Firebase Auth and Firestore on the Spark plan.
- Poller: Node.js script run on a schedule by GitHub Actions. It sends FCM through the Firebase Admin SDK.
- Admin dashboard: small React web app on Firebase Hosting.
- Maps: a bundled campus floor plan (image or SVG) with a GeoJSON overlay, so the guide works offline. A live map is only for outside campus. Source: assets/campus-map/lhs-sdrrmc-evacuation-map.jpg (school SDRRMC evacuation map; evacuation area = Ascension Road).
- Language: JavaScript (ES modules). The team knows JavaScript and Java, so keep code simple and commented.

## Repo layout
app/            Expo student app
dashboard/      React admin dashboard
poller/         Node script run by GitHub Actions
shared/         rules.json, actions.json, zones.geojson, hazard-profile.json
tests/fixtures/ replayed USGS events and fake alerts (fake data only)
docs/           research paper and flowcharts (do not edit unless asked)
.github/workflows/poll.yml
.agents/skills/ project skills
.codex/config.toml

## Data sources
- USGS earthquake GeoJSON feed: primary, free, documented.
- Open-Meteo: free, no key; rain and wind forecast for the school's coordinates.
- PHIVOLCS and PAGASA: no open API. Access depends on a formal request. Code must work without them; build them as optional adapters. Respect terms of use and rate limits.
- GeoRiskPH / HazardHunterPH: the school's hazard profile is stored once in shared/hazard-profile.json and used to adjust alert levels. It is not a live feed.
- Manual alert: the DRRM Coordinator can create an alert from the dashboard when feeds fail.

## Alert logic (decided 7 Dec 2026: staff alarm, feeds suggest)
- Alerts are NEVER sent automatically. A staff member presses the alarm on the dashboard; that writes the alert and sends it to phones.
- Feeds only produce a SUGGESTION shown to staff (e.g. "M5.1 quake 40 km away. Send alert?"): fetch, filter, normalize to one event shape, compute distance from the school (haversine), take the first matching rule in shared/rules.json, adjust with the hazard profile. If no rule matches, show nothing.
- Prototype (due 9 Dec 2026): the dashboard reads USGS / Open-Meteo directly in the browser; no poller. A scheduled poller is optional later work.
- App: receive the staff alert (push, plus a Firestore realtime listener as fallback), then show the alert screen and map.
- Earthquakes: magnitude, distance, depth. Typhoons: PAGASA wind signal level (TCWS) and rainfall forecast.
- When offline, show the last alert with its timestamp.

## UI rules (visual first)
- Lead with the action, then event details. One short line of text at most.
- Never rely on color alone: use color, icon, text, and vibration or sound.
- Large touch targets; must run on low-end Android phones.
- Map: draw the route to the nearest safe zone and shade avoid areas.

## Check-in
- Save "I'm safe" on the phone first (AsyncStorage queue with a timestamp), upload when online, retry on failure. Do not rely on Firestore offline persistence in React Native.
- The dashboard only shows synced check-ins. Label it clearly.
- Do not collect GPS location for check-in unless the team decides to.

## Security
- Firestore rules: deny by default. A student can write only their own check-in. Only admins read all check-ins. Only the poller or an admin writes alerts. Never ship "allow read, write: if true".
- Secrets live in GitHub Actions secrets and a local .env (gitignored). Never print or commit the Firebase service account key.
- No analytics SDKs.

## Working agreements
- Work in small steps. For anything large, propose a plan and wait for approval.
- Explain changes in simple terms; the team are students.
- Run tests and lint before saying a task is done. If they cannot run, say so.
- Ask before: adding dependencies, changing Firebase config or rules, deleting files, or touching docs/.
- Do not use full-auto or danger-full-access modes.
- Use fixtures in tests/fixtures/ so no real earthquake is needed.
- Record timestamps (event time, published time, fetched time, sent time, displayed time) so alert delay can be measured for the research paper.

## Commands (fill in after scaffolding)
- Install: `npm install` inside app/ and inside dashboard/ (Node 26 LTS at C:\Program Files\nodejs)
- App (Expo SDK 58, runs in Expo Go for now): `cd app; npx expo start`, scan QR with Expo Go. Bundle check: `npx expo export --platform android`
- App dev build (needed for real push): (add)
- Dashboard dev: `cd dashboard; npm run dev` → http://localhost:5173. Build: `npm run build`. Lint: `npm run lint`
- Fake demo logins: DEMO-ACCOUNTS.local.md (local only; never commit or share)
- Poller dry run: (add)
- Tests: `cd app; npm test` (logic) and `node src/map/check-map.js` (every building route ends in the evacuation area). Dashboard: `cd dashboard; npm test`
- Note (7 Dec): staff screens now live in the phone app (role-based). dashboard/ is kept but no longer used.

## Done means
- Works on a real Android phone.
- Tests pass using fixtures.
- No secrets and no real student data.
- Docs and this file updated if commands or structure changed.
