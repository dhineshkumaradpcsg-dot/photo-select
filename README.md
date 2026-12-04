# Photo Selection App: Milestone 1 (Foundation)

## Phone-only setup steps
1. **GitHub**: create a new repo, then upload all these files (keep the folder structure).
2. **Supabase**: create a project. SQL Editor: run `sql/schema.sql`, then `sql/policies.sql`.
3. **Google login**: Google Cloud Console > APIs & Services > Credentials > OAuth client (Web).
   Authorized redirect URI = the callback URL shown in Supabase > Auth > Providers > Google.
   Paste Client ID and Secret into that Supabase page and enable it.
4. **Supabase > Auth > URL Configuration**: set Site URL to your Vercel URL and add
   `https://YOUR-APP.vercel.app/auth/callback` to Redirect URLs.
5. **Vercel**: import the GitHub repo. Add env variables from `.env.example`
   (Supabase > Project Settings > API). Deploy.
6. Open `/login`, sign in with Google, you land on the dashboard. It shows a one-line SQL with your user id.
   Run it once in the Supabase SQL editor, then refresh. You are now the only admin.

## Test checklist
- `/` shows the Sign in button.
- `/login` > Google > returns to `/admin/dashboard`.
- Before the SQL insert: "Not an admin" message. After: "Admin dashboard".
- Sign in with a second Google account: it must stay "Not an admin".

## Milestone 2, Part A (premium UI + admin events)
- New env variable: `GALLERY_KEY_PEPPER` (long random text). Add it in Vercel, then redeploy.
- Admin pages: `/admin/dashboard` (events), `/admin/events/new`, `/admin/events/[id]` (code, selected photos with filenames, CSV/TXT download, reopen, delete).
- Codes are stored as hashes. The plain code is shown only once, right after you create it.
- Coming in Part B: photo upload to R2 + sharp compression, real thumbnails.

## Client index (premium) + real code check
- `/selection`: premium sign-in, then code entry. A link like `/selection?c=123456` pre-fills the code (also works for QR).
- `/api/selection/verify`: checks Google sign-in, wrong-code limit (5 tries then 15 minute lock, saved in `audit_log`), per-IP limit, then saves `gallery_access`.
- `/selection/[eventId]`: client event page (title, counter, days left). Photo grid comes in Milestone 3.
- Test: create a code in admin, open `/selection` in a private window with a different Google account, enter the code.
