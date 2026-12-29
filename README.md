# SkillForge AI

A placement preparation workspace built with Vite, TypeScript, Supabase Auth, PostgreSQL and Edge Functions.

## Run locally

Use Node 24 and npm. Install the locked dependencies with `npm ci`, copy `.env.example` to `.env.local`, and supply the Supabase project URL and **public browser key**. Never put a service-role key, Gemini API key or access token in a `VITE_` variable.

```sh
npm run dev
npm run build
npm run preview
```

## Workspaces

| Route | Behaviour |
| --- | --- |
| /dashboard, /planner, /profile | Signed-in profile, daily study tasks, skills and preparation checklist |
| /coach | Signed-in career coaching through a Supabase Edge Function |
| /roadmaps | Four guided paths, optional signed-in AI generation and weekly milestones |
| /arena | Five JavaScript challenges with isolated QuickJS execution, time and memory limits |
| /resume-builder | Three print layouts, PDF via the print dialog and an optional account draft |
| /resume-analyzer | Local text and keyword checks, optional server review for text or PDF files |
| /interview | Technical and behavioural written practice with optional rule-based feedback and score saving |
| /tracker | Application board for deadlines and five hiring stages |

Roadmap progress, coding drafts and applications live in browser storage per account or guest. They stay on the same device and site origin after logout. Guest resume drafts and interview answers are transient. Interview scores are writing indicators. The review service cannot check technical correctness. Scanned PDFs may need text pasted manually.

## Tests

Install Chromium once with `npx playwright install chromium`, then run `npm test`. Alternatively, set `TEST_BROWSER_CHANNEL=chrome` to use an installed Chrome. To run the suite against a hosted build, set `SKILLFORGE_TEST_URL` to its HTTPS origin and use `npx playwright test`.

The browser suite covers guest interactions, responsive layouts, route guards, recovery, draft persistence, score saving and account errors. It intercepts account and function requests with fixtures. The separate `tests/account-rollback.sql` integration check exercises the Supabase schema with a temporary synthetic user and rolls back. Run that complete file only in a controlled test database with the required schema and trigger already present.

## Hosting

Vercel builds `dist` and serves client routes through `vercel.json`. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` on the target environment before building. Set the production site URL in Supabase Auth and allow the exact `/dashboard` and `/update-password` return URLs for each trusted origin.

The frontend uses the existing Supabase project. Source for the server functions lives in `supabase/functions`. Set `GEMINI_API_KEY` only in Supabase Edge Function secrets. The coach checks the signed-in user before requesting Gemini. Deploying the frontend does not deploy the Edge Functions.

The migrations here document profiles and skills and are **not a full database snapshot**. Do not reset or replace a live database from these files. A separate project also needs the existing study_tasks, resumes and mock_interview_sessions schema and owner-scoped policies. Do not push the whole development configuration to production.
