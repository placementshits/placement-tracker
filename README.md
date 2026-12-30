# PlacementGo

A tracker for campus applications, deadlines, and interview prep.

## Run locally

```sh
npm ci
npm run dev
```

Open [the tracker](http://localhost:8765/). See [local setup](LOCAL-SETUP.md) for Clerk development keys and Google sign-in.

Choose **Start Tracking** to fill or generate a draft. Select **Add Application** and sign in through Clerk to review it. Generate interview prep if you want a plan, then select **Save to Dashboard**.

Clerk handles sign-in. PostgreSQL stores applications, prep plans, and profiles by Clerk account ID. Unsaved drafts stay in the current browser tab. Set up PostgreSQL and run the migrations before saving an application. See [local and deployment setup](LOCAL-SETUP.md).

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
| `src/features/leaderboard` | Rankings and read-only student activity |
| `src/lib` | PostgreSQL access, shared client utilities, and date helpers |
| `database/postgres` | Schema migrations and read-only reporting views |

The JSX components define the page and dialog structure. The tracker runtime attaches the existing editor and dashboard behavior inside the React lifecycle. Typed modules hold shared application models, storage, notice parsing, and scheduling logic.

## Interview research

Set `GROQ_API_KEY` in `.env` and restart Next.js to enable live Groq web search. You can override the default `openai/gpt-oss-120b` model with `GROQ_RESEARCH_MODEL`. Keep the key server-side.

Select **Generate interview prep** on the review screen. Source links appear below the prep table. **Save to Dashboard** keeps the plan with the application, and **Prep PDF** is available on its dashboard row.

Paste an optional public job description for role-specific recommendations. Groq extracts study topics from it before searching for candidate reports and learning resources. Raw placement notices and Clerk account information are excluded. The research endpoint has per-account and shared limits within each server process.

## Leaderboard

The leaderboard ranks signed-in students by the number of submitted applications. The read-only student profile shows submitted companies, daily counts, and application streaks. PostgreSQL computes these from application rows and status history.

## Checks

```sh
npm run typecheck
npm run build
```

## Before a public release

Configure production Clerk and hosted PostgreSQL, then verify workspace isolation with two separate accounts.
