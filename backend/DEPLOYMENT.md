# Deploy the Skill Hub AI Worker

This deploys the AI backend separately from the GitHub Pages frontend.

## What this Worker does

- Accepts requests only from `https://penpen143.github.io`.
- Requires the private `STUDY_TOKEN` secret.
- Applies a Cloudflare rate limit.
- Uses a provider adapter: Cloudflare Workers AI by default, or an explicitly configured OpenAI-compatible endpoint. It never switches providers automatically.
- Does not intentionally store request bodies or generated answers.

## Before deploying

You need access to a Cloudflare account with Workers and Workers AI available. If the account setup requires an adult account holder, ask a parent or guardian to manage that account. Do not send account passwords, API tokens, or the study token in chat or commit them to GitHub.

The Wrangler configuration enables a `workers.dev` URL and uses rate-limit namespace ID `2026122901`. Cloudflare rate-limit namespace IDs must be positive integers and unique within the account. If that ID is already used by another Worker in your account, change it to another unused positive integer before deploying. Sharing an ID shares rate-limit counters for matching keys.

## Deploy from a computer

1. Install a current Node.js LTS release.
2. Open a terminal in this repository's `backend` folder.
3. Authenticate Wrangler:

   ```sh
   npx wrangler login
   ```

4. Create a long random token locally (at least 32 characters). Keep it private.
5. Add it as a Cloudflare Worker secret. Wrangler prompts for the value:

   ```sh
   npx wrangler secret put STUDY_TOKEN
   ```

6. Deploy:

   ```sh
   npx wrangler deploy
   ```

7. Wrangler prints the Worker URL. It should look like:

   ```
   https://skillhub-study-api.<your-account-subdomain>.workers.dev
   ```

Do not paste the secret into a command-line argument, source file, GitHub issue, or chat transcript.

## Provider configuration

The default is `AI_PROVIDER=workers-ai`, which uses the existing Cloudflare AI binding and the model selected in `worker.mjs`.

To use an OpenAI-compatible provider instead, set these Worker environment variables in the Cloudflare dashboard:

- `AI_PROVIDER=openai-compatible`
- `AI_BASE_URL`: the provider's HTTPS chat-completions endpoint
- `AI_MODEL`: the exact model identifier
- `AI_API_KEY`: a Worker secret, never a plain variable or frontend setting

The adapter sends a bounded chat-completions request and expects the standard `choices[0].message.content` response. Confirm that the provider and exact model are genuinely free under its current terms before configuring it. This code does not enforce a provider's free-tier status; the account owner must verify quotas and disable any paid fallback or auto-top-up at the provider. Provider errors (including quota errors) fail closed; no other provider is called automatically. Never use a paid model or enable billing to work around a quota.

## Connect Skill Hub

1. Open https://penpen143.github.io/skillhub/
2. Open Settings.
3. In **AI Tutor connection**, enter the deployed Worker URL.
4. Enter the same `STUDY_TOKEN` value into the access-token field.
5. Open a skill topic, choose a tutor mode, enter a learning question, and select **Generate with AI**.

The access token is held in page memory only and must be re-entered after a page reload. However, any secret entered into a browser page can be inspected by that browser session, developer tools, extensions, or injected scripts. This is not a production-grade sign-in flow. Do not use a shared device or treat the token as hidden from the browser user. The Worker URL is saved in that browser's local storage.

## Verify the deployment

- Visiting the Worker root URL should return `404 Not found`; the API route is `/api/study`.
- A request without the token should return `401 Unauthorized`.
- A correctly authenticated request from the Skill Hub site should return JSON with `content` and `model`.
- A rate-limited request should return `429`.

A successful GitHub Pages deployment does not prove that the Cloudflare Worker is deployed. Verify the Worker URL and make one real AI Tutor request before treating the integration as live.

## Current limitations

- The Worker supports explain, practice, mini-roadmap, guide, notes, review, and structured course response modes. The course mode is backend-only; there is no connected course-builder screen yet.
- Mini-roadmaps and generated courses are not automatically converted into dashboard tasks.
- AI answers are not grounded in verified source retrieval. Uploaded-file analysis, automatic source citations, background push notifications, cloud sync, and AI fallback providers are not implemented.
- The Worker is not deployed by this repository's GitHub Pages workflow. A successful Pages build does not mean the AI backend is live.
- Free AI usage is provider-specific, quota-limited, and may change. Verify current terms and limits before enabling any provider.
