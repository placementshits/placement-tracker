# Run CampusTrack locally

Use Node.js 24 and run `npm run dev`. Open `http://localhost:8765` in Chrome. Keep `APP_ORIGIN` set to the exact browser origin. Application storage is paused for the sign-in demo. Set `CAMPUS_ENABLE_SQLITE=1` when you are ready to use SQLite for applications and profiles.

## Clerk and Google

Use a Clerk Development instance with Google enabled under **SSO connections**. Store the Clerk publishable and secret keys in an ignored local environment file. On a Development instance, Clerk provides shared Google OAuth credentials.

Select **Start Tracking**, generate or fill a draft, and click **Add Application**. Sign in using Google and return to the same unsaved draft. Clerk manages accounts, names, and sessions. When application storage is enabled, SQLite stores tracker data by the authenticated Clerk user ID.

Earlier SQLite workspaces are preserved separately. The dashboard offers **Copy saved demo application** for the previous Orchard Labs example. That action copies the sample into the signed-in workspace without deleting the original. Existing password hashes and local sessions are excluded from authentication.

[Clerk’s Google connection setup](https://clerk.com/docs/guides/configure/auth-strategies/social-connections/google)
