# Ball Knowledge

A football quiz for people who say they know ball. Live rooms of up to 100, a daily five-question check, degrees you earn, and club and campus tables. Free to play, no betting.

**Built with** Next.js, TypeScript, PostgreSQL and Brevo. The only services it needs are a web host, a database and an email sender, and it runs on the free tier of each.

## What's in it

- **Play:** Daily Ball Check, quick play, private rooms with a code, nightly Showdowns, topic practice, challenge links
- **Earn:** XP and ranks, a skill rating, degrees in 15 subjects, 18 badges, streaks with a freeze
- **Compete:** player tables, Club Wars, Campus Wars and halls, weekly leagues, squads, rivals
- **Join:** play as a guest first, then claim a name by email or Google and keep everything
- **Run it:** staff pages for questions, events, rooms, players, messages, numbers and a setup check

## A live room without a game server

The usual answer is WebSockets, a server that never sleeps, and Redis. This does it with plain requests and one row in PostgreSQL.

When a room kicks off, the opening and closing time of all ten questions is written to its row. After that, the state of the room is a function of the time, so any server can answer any request, and nothing is lost if one restarts. Each reply tells the phone how long to wait before asking again.

- **The server owns the clock.** Answer time is measured when the answer arrives. A fast phone or an edited page can't fake speed.
- **Answers never leave early.** The browser gets the question and options. The right answer is only sent once the question has closed.
- **Small rooms don't wait.** When everyone still in the room has answered, the rest of the timetable moves forward.
- **Dropping out is fine.** A phone that comes back asks for the state and carries on at the current question.

A load test on a two-core machine with 300 people in five rooms: 95% of state requests took under 0.3 seconds and 95% of answers under 0.02 seconds, with no errors. Run it with `npm run load`.

## Every question is a penalty

The four answers are the four corners of the goal. A right answer goes in, a wrong one is saved or comes off the post, and the crowd wears the player's club colours. It is one 2D canvas (`lib/stadium.ts`) and a synthesised crowd (`lib/sound.ts`), with no 3D library, images or audio files to download. The stands are painted once, a settled crowd is a single layer, and slow phones drop to 30 frames a second. People who ask their phone for less motion get still pictures.

## Decisions worth knowing

| Problem | What this does |
| --- | --- |
| Rewards paid twice | Each result is settled once, under a row lock, however many tabs ask |
| A hundred people finishing at once | Places and ratings are one query. Each player's rewards are paid when their phone next asks |
| Two people tap quick play together | An advisory lock, so they land in the same room |
| Someone starts a sign-up with your email | Confirming moves their guest score to a new id, so their old cookie stops working |
| Two people claim one name in the same second | A unique index decides, not the code. Tested with 20 at once |
| A big fanbase wins by size | Club Wars ranks average points per question, with a minimum number of players |
| An email provider fails after a sign-up is saved | Emails go into an `outbox` table in the same transaction, then get sent with retries |
| Email scanners open every link | Opening a link changes nothing. Only the button on the page confirms |
| Testing whether an email has an account | Sign-up gives the same answer either way |
| A hostel shares one IP address | Limits are strict per person and loose per network. Raw IPs are never stored |
| Wrong questions | The database refuses to publish one without a source and a named reviewer, and three reports pull it |
| Free hosting runs a timer once a day | Housekeeping also runs after a game starts, at most once a minute |
| Under-18s | Hidden on public tables, with a private profile |

## Where things are

`lib/game.ts` the rooms and solo games. `lib/rewards.ts` what a game pays. `lib/score.ts` the rules as plain functions. `lib/tables.ts` rankings. `db/` the schema. `tests/` the whole game played against a real database.

## Run it

Needs Node 20.9+ and PostgreSQL.

```bash
npm install
cp .env.example .env.local     # fill in DATABASE_URL, APP_SECRET and ADMIN_PASSWORD
npm run build && npm start     # the build also creates the tables
```

Open `/admin`, upload a question file and press **Open the game**. Emails are saved to `.emails/` until you add a Brevo key.

## Test it

```bash
DATABASE_URL=postgres://localhost/bk npm test   # with the site running; empties that local database
```

## Question files

The questions are not in this repo, because the answers would be too. A file is a list like this:

```json
[{ "text": "Which country won the 1996 Olympic men's football gold?", "options": ["Argentina", "Nigeria", "Brazil", "Portugal"],
   "correct_option": 2, "category": "africa", "difficulty": 1, "source_url": "https://...", "batch": "Olympics" }]
```

Questions that share a `batch` can be checked against their source and approved together.

Going live: see [SETUP.md](SETUP.md).
