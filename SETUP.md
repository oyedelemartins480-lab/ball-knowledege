# Go live

You can do all of this from a phone or a browser. Supabase and Vercel stay on your separate account.

## 1. Database: Supabase
1. Create a project in a European region. Use a long password made only of letters and numbers, because symbols break the link.
2. Press **Connect**, choose **Transaction pooler**, and copy the link. Put your password where it says `[YOUR-PASSWORD]`.

## 2. Email: Brevo
1. Finish your profile. Brevo checks new accounts before they can send.
2. Add `wmars.live` under senders and domains, and create the DNS records it shows. Leave the Zoho records alone. If a `_dmarc` record exists, edit it instead of adding a second.
3. In Zoho, add `ballknowledge@wmars.live` as an address or alias, so replies reach you.
4. Create an **API key** (not an SMTP key).

## 3. Settings: Vercel
Open the project, then **Settings > Environment Variables**, and add these for Production:

| Name | Value |
| --- | --- |
| `DATABASE_URL` | the Supabase link from step 1 |
| `APP_SECRET` | 50 random letters and numbers. Never change it: everyone would be signed out |
| `ADMIN_PASSWORD` | your staff password, 12 characters or more |
| `CRON_SECRET` | another long random text |
| `BREVO_API_KEY` | the key from step 2 |

Then deploy the **latest commit**. Redeploying an old one brings back the old site.
- If **Settings > Git** shows this repo, open **Deployments**, choose **Create Deployment** and pick `main`.
- If it doesn't, GitHub can deploy for you. In this repo open **Settings > Secrets and variables > Actions**. Add the secrets `VERCEL_TOKEN` (Vercel account settings > Tokens), `VERCEL_ORG_ID` (your team ID, under the Vercel team settings) and `VERCEL_PROJECT_ID` (the project's settings page). Add a variable `DEPLOY` with the value `on`. Then run the latest job again under **Actions**.

The deploy creates the tables by itself.

## 4. Questions
1. Open `/admin` on the site and sign in.
2. **Setup** shows what is connected and what is missing.
3. **Questions**: upload `ball-knowledge-questions.json`. Open a batch, compare it with its source page, and approve it. The "By hand" batches need the closest look.

## 5. Open
On `/admin`, press **Open the game**. Until then only you and testers you invite can play.

## Optional
- **Your own domain:** add it in Vercel, then set `SITE_URL` to it with `https://` and redeploy.
- **Google sign-in:** create an OAuth web client in Google Cloud. **Setup** shows the redirect address to paste. Add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
- **Another email sender or address:** set `EMAIL_FROM` and `CONTACT_EMAIL`.

## Know the limits
- Brevo's free plan sends 300 emails a day. Extra ones wait for the next day. Guests can play without an email.
- Vercel's free plan is for non-commercial use. Move to a paid plan before you take sponsors.
- The privacy page and terms describe what the code does, in plain language. A lawyer should read them before a big launch, above all the part about under-18s.
