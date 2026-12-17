# Ball Knowledge

A football quiz for people who say they know ball. This repo holds the landing page, the waitlist and the question bank's structure. The live game server comes next.

**Built with** Next.js, TypeScript, PostgreSQL and Brevo.

## How the waitlist works

1. A visitor answers three questions (easy, medium, hard) drawn at random from a pool of 60, then picks a username and club, and leaves an email.
2. The name is held for 48 hours while we wait for them to tap the link in the email.
3. Once confirmed, they get a page with their shirt, a personal link and a share picture. Each confirmed friend counts for them and for their fanbase.

## Decisions worth knowing

| Problem | What this does |
| --- | --- |
| Two people claim one name in the same second | A unique index on the lower-case name decides, not the code. Tested with 20 at once |
| An email provider fails after the sign-up is saved | Emails are written to an `outbox` table in the same transaction, then sent with retries |
| Two workers pick up the same email | `for update skip locked`, plus an idempotency key at the provider |
| Email scanners open every link | Opening a link changes nothing. Only the button on the page confirms |
| A leaked database | Links are signed, not stored, so nobody can rebuild a working one |
| Testing whether an email is on the list | Sign-up gives the same answer either way |
| A hostel shares one IP address | Limits are strict per email and loose per network. Raw IPs are never stored |
| Someone reads the quiz answers in the page source | The browser only gets the questions. Answers are checked on the server |
| Inboxes ignore custom fonts | Email headlines are drawn on the server as pictures, with the same words as alt text |
| Wrong quiz answers | The database refuses to publish a question without a source and a named reviewer, and three reports pull it |

## Run it

Needs Node 20.9+ and PostgreSQL.

```bash
npm install
cp .env.example .env.local     # fill in DATABASE_URL and APP_SECRET
node --env-file=.env.local scripts/migrate.mjs
npm run dev
```

Emails are saved to `.emails/` until you add a Brevo key. `npm run emails:preview` writes all nine as web pages.

## Test it

```bash
npm run build && npm start
DATABASE_URL=postgres://localhost/bk npm test   # in another terminal; empties that local database
```

## Send a launch email

```bash
node --env-file=.env.production.local --import tsx scripts/campaign.ts we-are-open          # shows the count
node --env-file=.env.production.local --import tsx scripts/campaign.ts we-are-open --send   # queues it
```

## Add questions

Keep question files outside this repo. New ones arrive as drafts and stay hidden until someone approves them at `/admin/questions`.

```bash
node --env-file=.env.local scripts/import-questions.mjs ../private/drafts.json            # for real games
node --env-file=.env.local scripts/import-questions.mjs ../private/signup.json --signup    # for the landing page
```

```json
[{ "text": "Which country won the 1996 Olympic men's football gold?", "options": ["Argentina", "Nigeria", "Brazil", "Portugal"],
   "correct_option": 2, "category": "africa", "difficulty": 1, "source_url": "https://..." }]
```

Setting up the live site: see [SETUP.md](SETUP.md).
