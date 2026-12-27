# Database setup

Run the files in the Supabase SQL editor, in this order. Every file is safe to run again.
If your project is already running, just run **`update-all.sql`**: it looks which of the updates are missing and adds only those.
(It is made from the files below with `node database/tools/make-update.mjs`.)

| # | File | What it adds |
|---|------|--------------|
| 01–08 | see the main README | tables, admins, accounts, roles, routes, photos, reviews |
| 09 | `09-likes-filters.sql` | likes and filters |
| 10 | `10-videos-feed.sql` | videos and the feed |
| 11 | `11-social.sql` | profiles, follows, people search |
| 12 | `12-activities.sql` | the six adventure types |
| 13 | `13-providers.sql` | schools, rentals, shops |
| 14 | `14-progress.sql` | XP, levels, achievements |
| 15 | `15-security-hardening.sql` | extra safety rules |
| 16 | `16-subscription.sql` | DiveING Plus (Stripe) |
| 17 | `17-plus.sql` | Plus perks, upload limit, logbook |
| 18 | `18-gear-and-fish.sql` | gear list and fish seen at spots |
| 19 | `19-schools-pro.sql` | school pages, courses, team |
| 20 | `20-chat-and-finder.sql` | chat and diver finder |
| 21 | `21-media-private.sql` | private posts |
| 22 | `22-school-pages.sql` | school website pages |
| 23 | `23-school-theme.sql` | colours and fonts of school pages |
| 24 | `24-school-owner-and-visibility.sql` | school owner, what a school page shows |
| 25 | `25-approval-guests-review-likes.sql` | approval by an admin, posts without an account, likes on reviews |
| 26 | `26-more-activities.sql` | 24 activities instead of 6 (needs 12) |

`data/` has the dive spots and schools to import (run after 12). `tools/` has helpers:
`check-uploads.sql` shows why picture uploads fail, `duplicates-check.sql` / `duplicates-fix.sql` find and merge double pins.
