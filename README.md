# Placement Tracker

A local-first tracker for campus applications, deadlines, and interview prep.

## Run locally

```sh
npm ci
npm run dev
```

Open [the tracker](http://localhost:8765/). See [local setup](LOCAL-SETUP.md) for Clerk development keys and Google sign-in.

Choose **Start Tracking** to fill or generate a draft. **Add Application** opens Clerk sign-in and returns you to the draft.

The sign-in demo leaves SQLite off. Enable it with `CAMPUS_ENABLE_SQLITE=1` to save tracker data locally. Clerk manages accounts and sessions.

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
| `src/lib` | Browser storage, DOM utilities, and date helpers |

The JSX components define the page and dialog structure. The tracker runtime attaches the existing editor and dashboard behavior inside the React lifecycle. Typed modules hold shared application models, storage, notice parsing, and scheduling logic.

## Interview research

Set `OPENAI_API_KEY` in your local environment file to enable live research. Restart the Next.js server after changing it. The browser calls `/api/research`, and the server uses the key. **View sourced example** works without a key.

## Checks

```sh
npm run typecheck
npm run build
```

## Before a public release

Configure production Clerk credentials, choose a production storage backend, and apply access controls and usage limits to the research API before public deployment.
