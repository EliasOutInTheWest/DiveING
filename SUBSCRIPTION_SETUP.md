# DiveING Plus – setup guide ($1.99/month, 14-day free trial)

Rules built in:
- Visitors: view the map only.
- Registered (verified) users: add spots, write reviews, follow.
- Plus (trial or paid): also post photos and videos.
- Admins: everything, no subscription needed.
- If a subscription ends, that user's photos/videos are deleted after 30 days (daily clean-up job). Users who never subscribed are not touched.

Run each command on its own, in the `divemap` folder.

## 1. Files
Extract `divemap-source-files.zip` into `divemap` (Replace all). Then:
    npm install stripe

If you already have a `vercel.json`, merge the `crons` entry from the new one into it.

## 2. Database
Supabase > SQL Editor: run `subscription.sql` (after all earlier SQL files, incl. progress.sql).

## 3. Stripe
1. Create an account at stripe.com (start in Test mode).
2. Product catalogue > Add product "DiveING Plus" > recurring price 1.99 USD / month. Copy the Price ID (price_...).
3. Developers > API keys: copy the Secret key (sk_test_...).
4. Settings > Billing > Customer portal: turn it on, allow "Cancel subscription".
5. Developers > Webhooks > Add endpoint:
   URL: https://dive-ing-v1.vercel.app/api/stripe/webhook
   Events: checkout.session.completed, customer.subscription.created, customer.subscription.updated, customer.subscription.deleted
   Copy the Signing secret (whsec_...).

## 4. Vercel environment variables (Project > Settings > Environment Variables)
- STRIPE_SECRET_KEY = sk_test_...
- STRIPE_WEBHOOK_SECRET = whsec_...
- STRIPE_PRICE_ID = price_...
- SUPABASE_SERVICE_ROLE_KEY = Supabase > Project settings > API > service_role (secret! never prefix with NEXT_PUBLIC)
- NEXT_PUBLIC_SITE_URL = https://dive-ing-v1.vercel.app
- CRON_SECRET = any long random string

Add the same ones to `.env.local` for local testing. Then redeploy.

## 5. Test
Open /subscribe, subscribe with card 4242 4242 4242 4242, any future date, any CVC. Check that posting a photo works. Cancel in the portal and check the status in Settings.
Local webhooks: `stripe listen --forward-to localhost:3000/api/stripe/webhook` (use its whsec_ in .env.local).

## 6. Going live
Repeat steps 3-4 in Live mode (new keys, new webhook, new price ID), redeploy. Before charging real users add Terms/Privacy pages and check sales-tax/VAT (Stripe Tax) for your region.

Note: a card is required to start the trial (Stripe default for subscriptions).
