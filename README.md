# Placement Tracker

A local-first tracker for campus applications, deadlines, and interview prep.

## Run locally

```sh
npm ci
npm run dev
```

Open [the tracker](http://localhost:8765/). See [local setup](LOCAL-SETUP.md) for Clerk development keys and Google sign-in.

Choose **Start Tracking** to fill or generate a draft. Select **Add Application** and sign in through Clerk to review it. Generate interview prep if you want a plan, then select **Save to Dashboard**.

With SQLite off, the dashboard stores applications, prep plans, and profiles in the current browser, grouped by signed-in account. Set `CAMPUS_ENABLE_SQLITE=1` to use the local SQLite workspace. Clerk manages sign-in in both modes.

## Project map

| Folder | Owns |
| --- | --- |
| `src/app` | Next.js pages, global styles, and the research API route |
| `src/features/applications` | Dashboard, application editor, and application types and interactions |
| `src/features/alerts` | Weekly schedule, Due Today inputs, and calendar downloads |
| `src/features/notices` | Placement notice parsing |
| `src/features/student-profile` | Student profile and eligibility checks |
| `src/features/workspace-access` | Welcome screen, application draft, and Clerk sign-in |
| `src/features/interview-prep` | Research, prep plan display, and PDF downloads |
| `src/features/leaderboard` | Opt-in display names and weekly prep progress |
| `src/lib` | Browser storage, DOM utilities, and date helpers |

The JSX components define the page and dialog structure. The tracker runtime attaches the existing editor and dashboard behavior inside the React lifecycle. Typed modules hold shared application models, storage, notice parsing, and scheduling logic.

## Interview research

Set `GROQ_API_KEY` in `.env` and restart Next.js to enable live Groq web search. You can override the default `openai/gpt-oss-120b` model with `GROQ_RESEARCH_MODEL`. Keep the key server-side.

Select **Generate interview prep** on the review screen. Source links appear below the prep table. **Save to Dashboard** keeps the plan with the application, and **Prep PDF** is available on its dashboard row.

Only the application fields used to tailor the plan are sent to Groq. The raw notice and Clerk account information are excluded. The research endpoint has per-account and shared limits within each server process.

## Leaderboard preview

The leaderboard shows sample rankings and your progress for the current Monday–Sunday week. Save a newly completed interview prep checklist item to earn one point for the day. Joining with a display name adds your entry after your first point. Leaving hides your entry and keeps your progress in this browser.

## Checks

```sh
npm run typecheck
npm run build
```

## Before a public release

Configure production Clerk credentials, choose a production storage backend, and apply access controls and usage limits to the research API before public deployment.
