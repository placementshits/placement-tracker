# Run PlacementGo locally

Use Node.js 24 and run `npm run dev`. Open `http://localhost:8765` in Chrome. Keep `APP_ORIGIN` set to the exact browser origin. With SQLite off, your dashboard is saved in this browser by signed-in account. Set `CAMPUS_ENABLE_SQLITE=1` to use local SQLite storage.

## Clerk and Google

Use a Clerk Development instance with Google enabled under **SSO connections**. Store the Clerk publishable and secret keys in an ignored local environment file. On a Development instance, Clerk provides shared Google OAuth credentials.

Select **Start Tracking**, generate or fill a draft, and click **Add Application**. Sign in using Google to review the same draft. Generate an interview prep plan if you want one, then save to the dashboard. Clerk manages accounts, names, and sessions. When application storage is enabled, SQLite stores tracker data by the authenticated Clerk user ID.

Earlier SQLite workspaces are preserved separately. The dashboard offers **Copy saved demo application** for the previous Orchard Labs example. That action copies the sample into the signed-in workspace without deleting the original. Existing password hashes and local sessions are excluded from authentication.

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

Use a [production Clerk instance](https://clerk.com/docs/guides/development/deployment/production). Configure the [Google OAuth client in Clerk](https://clerk.com/docs/guides/configure/auth-strategies/social-connections/google). Keep SQLite disabled on a host without persistent storage.

## Placement Inbox

Use **Preview sample alert** for the demo, or paste a college email and sign in to save a reviewed draft. The **Form filling** status keeps the form task and its deadline visible on the dashboard.

Use Nango for both mailbox providers by setting MAIL_INBOX_PROVIDER=nango and NANGO_API_KEY in the ignored .env. In Nango, create managed Gmail and Outlook integrations with IDs campustrack-gmail-readonly and campustrack-outlook-readonly in the same environment. The app creates a short-lived session for each connection and requests delegated read-only access. Each signed-in student can connect Gmail and Outlook on the same PlacementGo account, and disconnect either independently.

PlacementGo checks for hiring notices while the inbox or dashboard is open. Complete notices are saved to the tracker. Incomplete notices stay in the inbox for review. Browser storage works with the database off. The weekly prep leaderboard shows local progress and sample rankings.

For the older direct Gmail or Outlook setup:

Register a web OAuth app with the provider. Use `http://localhost:8765/api/placement-inbox` as the local redirect URI and keep it on the same origin as PlacementGo. Add the matching `INBOX_*_CLIENT_ID` and `INBOX_*_CLIENT_SECRET` values to the ignored `.env`, then restart Next.js. Enable the Gmail API and grant `gmail.readonly` for Google. For Microsoft, enable delegated `Mail.Read` and choose an account type that supports the intended college tenants. A college or provider may need to approve the app before students can connect.

The pilot scans while the Inbox or dashboard is open. Matching notices with a company and role are saved automatically and appear under **Today’s hiring alerts**. Incomplete notices stay in the Inbox for review. Mail tokens live in server memory for the current Clerk session and expire within an hour. The tracker keeps extracted placement details. Raw emails and attachments are discarded.
