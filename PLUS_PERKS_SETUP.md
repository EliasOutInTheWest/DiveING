# DiveING Plus perks update

What changes
- Free account: 10 photos/videos per month (calendar month, UTC), videos up to 60 s / 50 MB, 3 medals on the profile, 1x XP.
- Plus (trial, paid) and admins: unlimited uploads, videos up to 180 s / 200 MB, feed boost (+35% ranking), +25% XP,
  6 medals, animated golden avatar frame + PLUS badge + glinting medals, private logbook (/logbook, with stats and CSV export).
- Deleting a post does NOT give the upload back.
- When Plus ends: only the posts made WHILE Plus was active are deleted after 30 days. Free-limit posts, spots, reviews and the
  logbook always stay. The logbook becomes read-only (view, export, delete) until the person subscribes again.

Steps (one command at a time, in the divemap folder)
1. Extract divemap-source-files.zip into divemap (Replace all). No new npm packages are needed.
2. Supabase > SQL Editor: run plus.sql (after subscription.sql). Safe to run twice.
3. git add .
4. git commit -m "Plus perks and logbook"
5. git push
   Vercel deploys by itself. No new environment variables.

Test
- Log in as a normal (non-admin) account without a subscription: the upload form shows "x of 10 free uploads left".
- Subscribe with card 4242 4242 4242 4242: the avatar gets the golden frame, /logbook accepts new entries.

Important: 200 MB videos
Supabase Free plans cap EVERY upload at 50 MB (Storage settings). plus.sql sets the video bucket to 200 MB, but real uploads
over 50 MB only work after upgrading the Supabase project to Pro (then raise the global limit in Storage > Settings).
Until then Plus videos work up to 50 MB.

Good to know
- The limits for video length and size are checked in the app. The 10 per month limit and Plus-only logbook are enforced in the database.
- Admins count as Plus (golden frame, unlimited uploads) but their posts are never deleted.
- XP boost and extra medal slots only apply while Plus is active (the boost is part of the live XP number).
