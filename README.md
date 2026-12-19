# Placement Tracker

A local-first tracker for campus applications, deadlines, and interview prep.

## Run locally

```sh
npm ci
npm run dev
```

Open [the tracker](http://127.0.0.1:8765/). The project uses the Next.js dev server. Stop any existing Live Server instance on port 8765 before starting it.

Use the same URL in the same browser profile to access applications saved by the earlier version. The tracker keeps the original browser storage keys. Different browsers and hostnames have separate storage.

## Project map

| Folder | Owns |
| --- | --- |
| `src/app` | Next.js pages, global styles, and the research API route |
| `src/features/applications` | Dashboard, application editor, and application types and interactions |
| `src/features/alerts` | Weekly schedule, Due Today inputs, and calendar downloads |
| `src/features/notices` | Placement notice parsing |
| `src/features/student-profile` | Student profile and eligibility checks |
| `src/features/interview-prep` | Research, prep plan display, and PDF downloads |
| `src/lib` | Browser storage, DOM utilities, and date helpers |

The JSX components define the page and dialog structure. The tracker runtime attaches the existing editor and dashboard behavior inside the React lifecycle. Typed modules hold shared application models, storage, notice parsing, and scheduling logic.

## Interview research

Copy `.env.example` to `.env.local` and set `OPENAI_API_KEY` to enable live research. Restart the Next.js server after changing it. The browser calls `/api/research`, and the server uses the key. **View sourced example** works without a key.

## Checks

```sh
npm run typecheck
npm run build
```

## Before a public release

User accounts, Supabase sync, and deployment are separate from this local migration. Introduce authentication and per-user data access before moving browser data into PostgreSQL or exposing the research API publicly. The browser storage module is the current persistence boundary.
