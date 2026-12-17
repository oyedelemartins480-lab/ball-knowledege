# Put the waitlist online

Supabase and Vercel run on a separate account. Only GitHub is on the main one. Use a second browser profile so the accounts don't mix.

## 1. GitHub (main account)
Done. The code lives in this repo.

## 2. Supabase (other account)
1. Create a project. Pick a region in Europe, and save the database password.
2. Press **Connect**, choose **Transaction pooler**, and copy the connection string. Put your password in it. This is `DATABASE_URL`.
3. In the database settings, download the SSL certificate. Its contents are `DATABASE_CA`.
4. Put both in a file called `.env.production.local` on your computer, then create the tables:
   `node --env-file=.env.production.local scripts/migrate.mjs`
   In that file, wrap the certificate in double quotes.

## 3. Questions
1. Add the 60 landing page questions: `node --env-file=.env.production.local scripts/import-questions.mjs questions/signup-questions.json --signup`
   The `questions` folder is ignored by Git. Keep a copy somewhere private.
2. Once the site is up, approve them one by one at `/admin/questions`. Until there is at least one live question at each level, visitors get three spare ones.

## 4. Brevo (email)
1. Make a free account and finish the profile. Brevo checks new accounts before they can send.
2. In the senders and domains settings, add `wmars.live` and create the DNS records it shows you. Leave the Zoho records (MX, SPF, DKIM) alone. If a `_dmarc` record already exists, edit it rather than adding a second one.
3. In Zoho, create `ballknowledge@wmars.live` or add it as an alias, so replies reach you.
4. Create an API key (not an SMTP key). This is `BREVO_API_KEY`.

## 5. Vercel (other account)
A GitHub account can only be connected to one Vercel account, so don't import the repo. Deploy from your computer the first time:
1. `npm i -g vercel`, then `vercel login` with the other account.
2. In this folder run `vercel link` and create a new project.
3. Add every setting from `.env.example` under **Settings > Environment Variables**, for Production. Make `APP_SECRET` and `CRON_SECRET` with `openssl rand -base64 48`, one each.
4. `vercel --prod`
5. Set `SITE_URL` to the address Vercel gives you, or to your own domain once it is added under **Settings > Domains**. Run `vercel --prod` again. Emails use this address for their pictures and links, so set it before anyone signs up.

## 6. Deploy on every push (optional)
In the GitHub repo, under **Settings > Secrets and variables > Actions**:
- Secrets: `VERCEL_TOKEN` (from the other Vercel account), and `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` (both in `.vercel/project.json` after `vercel link`).
- Variable: `DEPLOY` set to `on`.

If Vercel refuses a deploy because it doesn't recognise the commit's author, carry on with `vercel --prod` from your computer.

## Before you share the link
- [ ] Fill in every [BRACKET] on the privacy page and have it checked
- [ ] Approve the questions at `/admin/questions`
- [ ] Sign up with a Gmail and a Yahoo address, and check neither lands in spam
- [ ] Open a friend link in WhatsApp and check the picture appears
- [ ] Delete your test names from your page
- [ ] Open `/admin` and check the numbers
