# Run PlacementGo locally

Use Node.js 24 and run `npm run dev`. Open `http://localhost:8765` in Chrome. Keep `APP_ORIGIN` set to the exact browser origin.

## PostgreSQL

In the ignored `.env`, set `PLACEMENTGO_POSTGRES_URL` to the database connection URI. Run `npm run db:migrate` against the database before starting the application. The command records applied migrations and can be rerun. Use `PLACEMENTGO_POSTGRES_ADMIN_URL` when migrations run as a separate PostgreSQL owner.

PostgreSQL links `placement_students` and `placement_workspaces` by Clerk account ID. Applications belong to that workspace. Their rounds and prep are available through `placement_interview_rounds` and `placement_interview_prep`. Saves and status changes feed `placement_application_events`. Clerk remains the source of sign-in identity.

The student table stores the stable leaderboard identity and account activity timestamps. The workspace table stores the student’s private profile and the revision used to detect concurrent edits. Application rows store the current state. Application events preserve when the state changed. PostgreSQL derives all leaderboard counts, rankings, and streaks from these records.

Leaderboard profiles use the first recorded submitted status per application. Dates and streaks use Asia/Kolkata. Historical applications with an unknown submission date count toward rank and totals.

## Clerk and Google

Use a Clerk Development instance with Google enabled under **SSO connections**. Store the Clerk publishable and secret keys in an ignored local environment file. On a Development instance, Clerk provides shared Google OAuth credentials.

Select **Start Tracking**, generate or fill a draft, and click **Add Application**. Sign in using Google to review the same draft. Generate an interview prep plan if you want one, then save to the dashboard. The server takes the Clerk account ID from the authenticated session for each workspace request.

[Clerk’s Google connection setup](https://clerk.com/docs/guides/configure/auth-strategies/social-connections/google)

## Groq and FLUX

Add the AI keys below to your ignored `.env`.

| Variable | Where to get it | App usage |
| --- | --- | --- |
| `GROQ_API_KEY` | [Groq API quickstart](https://console.groq.com/docs/quickstart) | Required for signed-in interview research |
| `BFL_API_KEY` | [Black Forest Labs API setup](https://docs.bfl.ai/quick_start/get_started) | Reserved for FLUX image generation. Leave blank until an image feature is added. |

Restart Next.js after changing `.env`. Generate a draft, sign in through **Add Application**, then choose **Generate interview prep**, check the source links, and use **Save to Dashboard**. Download the saved plan from the application row.

## Deployment environment

Add production values directly in your hosting dashboard. Keep `GROQ_API_KEY` and `CLERK_SECRET_KEY` as server secrets. Add `BFL_API_KEY` as a server secret when an image feature uses it. Set `APP_ORIGIN` to the exact public HTTPS origin and `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` to the production publishable key.

Use a [production Clerk instance](https://clerk.com/docs/guides/development/deployment/production). Configure the [Google OAuth client in Clerk](https://clerk.com/docs/guides/configure/auth-strategies/social-connections/google).

For Vercel, create a hosted PostgreSQL database and use its pooled connection URI in the server-only `PLACEMENTGO_POSTGRES_URL` environment variable. The app verifies TLS on hosted database connections. Run the same migrations against the hosted database using its direct owner URI before deploying. Keep the migration owner URI in the environment used to run migrations. Give the app role access to read the app views and tables, write students, workspaces, and applications, and append events through the application trigger.

## Placement Inbox

Paste a college email and sign in to save a reviewed draft. The **Form filling** status keeps the form task and its deadline visible on the dashboard.

Use Nango for both mailbox providers by setting MAIL_INBOX_PROVIDER=nango and NANGO_API_KEY in the ignored .env. In Nango, create managed Gmail and Outlook integrations with IDs campustrack-gmail-readonly and campustrack-outlook-readonly in the same environment. The app creates a short-lived session for each connection and requests delegated read-only access. Each signed-in student can connect Gmail and Outlook on the same PlacementGo account, and disconnect either independently.

With Nango, Vercel runs a daily scan between 08:30 and 09:29 IST even when students close PlacementGo. Use **Check for new notices** for an immediate scan. A notice needs a company, role, and clear deadline to save automatically. If it requires an application form, it also needs one clear HTTPS form link. Other hiring notices stay in PostgreSQL for review. The Inbox badge includes unseen imports on this browser and notices awaiting review. The dashboard uses the imported deadline for its existing alerts. Reprocessing the same message does not add another application, including after an imported application is deleted.

Before deploying background sync, apply migration `005_placement_inbox.sql` on the hosted database and grant the app role SELECT, INSERT, and UPDATE on `placement_inbox_notices`. Configure a random production `CRON_SECRET` as a sensitive Vercel environment variable. Vercel sends it to `GET /api/cron/placement-inbox` as a bearer token. To invoke the route locally, put the secret in the ignored `.env` and send the same Authorization header. The cron response returns aggregate counts only.

The first version checks a bounded window of recent Inbox messages (up to 12 Gmail candidates within 21 days and up to eight Outlook candidates among the latest 35 Outlook messages). Browser notifications are shown while a tab is open.

For the older direct Gmail or Outlook setup:

Register a web OAuth app with the provider. Use `http://localhost:8765/api/placement-inbox` as the local redirect URI and keep it on the same origin as PlacementGo. Add the matching `INBOX_*_CLIENT_ID` and `INBOX_*_CLIENT_SECRET` values to the ignored `.env`, then restart Next.js. Enable the Gmail API and grant `gmail.readonly` for Google. For Microsoft, enable delegated `Mail.Read` and choose an account type that supports the intended college tenants. A college or provider may need to approve the app before students can connect.

The pilot scans while the Inbox or dashboard is open. Notices with complete details appear under **Today’s hiring alerts** after saving. Mail tokens for the direct connector live in server memory for the current Clerk session and expire within an hour. The tracker keeps extracted placement details. Raw emails and attachments are discarded.
