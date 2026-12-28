# Skill Hub

A personal learning tracker built as a static web app for GitHub Pages.

## Current features

- Create, rename, archive, restore and delete skills.
- Generate rule-based roadmaps from a skill, current level, learning goal, daily time allocation and optional target date.
- Track topic completion, practice time and exam attempts.
- Topic learning guides, starter lessons for selected subjects, and editable notebook notes.
- Curated reference links and user-added web links.
- Local reminders while the app is open.
- Browser-local storage with JSON backup and restore, including IndexedDB attachments.
- Light, dark and system appearance settings.

## Architecture and data

- Frontend: `index.html`, hosted on GitHub Pages.
- Browser data: `localStorage` key `skillhub-v1`.
- Attachment store: IndexedDB database `skillhub-files`.
- Optional AI backend: Cloudflare Worker in `backend/worker.mjs`.

The app does not have cloud sync. Clearing browser storage without a backup can remove local study data. Export a backup before changing browsers or devices.

## Run locally

Use Node.js 22 or later for the automated checks. To preview the static app, run:

```sh
python3 -m http.server 4173
```

Then open `http://localhost:4173/`.

## Automated checks

```sh
node scripts/check-frontend.mjs
node --check sw.js
node --check backend/worker.mjs
node --test backend/worker.test.mjs
npx --yes wrangler@latest deploy --dry-run --config backend/wrangler.toml
npm install --no-save @playwright/test
npx playwright install chromium
npx playwright test
```

GitHub Actions runs these checks and a separate browser smoke test after a successful Pages deployment.

## Not yet complete

- The Cloudflare Worker has **not** been deployed or connected to a live AI account.
- The AI Tutor requires a configured backend and currently has no production-grade sign-in flow. A bearer token entered in the browser is visible to that browser session and its developer tools; do not treat it as a safely hidden secret or use it on a shared device.
- The structured `course` response is implemented and tested in the Worker, but there is not yet a connected course-builder interface.
- AI-generated answers are not grounded in a verified source retrieval system. The app does not yet automatically inspect uploaded documents, build citations, or convert all generated curricula into tasks.
- Background push notifications, cross-device sync, and detailed analytics are not implemented.
- Roadmap planning is rule-based, not an AI assessment of the learner's ability.

See [backend/DEPLOYMENT.md](backend/DEPLOYMENT.md) before configuring the optional AI service.
