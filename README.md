# Skill Hub

A personal learning tracker built as a static web app for GitHub Pages.

## Current features

- Create, rename, archive, restore and delete skills.
- Generate rule-based roadmaps from a skill, current level, learning goal, daily time allocation and optional target date.
- Track topic completion, practice time and exam attempts.
- Topic learning guides, starter lessons for selected subjects, and editable notebook notes.
- AI Tutor can connect directly to a local llama.cpp server without a hosted API key or per-request cloud charge.
- Curated reference links and user-added web links.
- Local reminders while the app is open.
- Browser-local storage with JSON backup and restore, including IndexedDB attachments.
- Light, dark and system appearance settings.

## Architecture and data

- Frontend: `index.html`, hosted on GitHub Pages.
- Browser data: `localStorage` key `skillhub-v1`.
- Attachment store: IndexedDB database `skillhub-files`.
- Local AI: browser-to-loopback connection to a llama.cpp OpenAI-compatible server (no hosted API key).
- Optional remote AI backend: provider-independent Cloudflare Worker in `backend/worker.mjs`.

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

GitHub Actions runs these checks, local browser-flow tests and a live-site browser smoke test.

## Not yet complete

- The Cloudflare Worker has **not** been deployed or connected to a live AI account.
- Local AI requires the user to install a compatible local inference runtime and download a model; model weights are not bundled. Remote Worker mode is optional, not deployed, and its browser-held bearer token is not production-grade authentication.
- The structured `course` response is implemented and tested in the Worker, but there is not yet a connected course-builder interface.
- AI-generated answers are not grounded in a verified source retrieval system. The app does not yet automatically inspect uploaded documents, build citations, or convert all generated curricula into tasks.
- Background push notifications, cross-device sync, and detailed analytics are not implemented.
- Roadmap planning is rule-based, not an AI assessment of the learner's ability.

See [backend/DEPLOYMENT.md](backend/DEPLOYMENT.md) for local llama.cpp setup and optional remote Worker configuration.
