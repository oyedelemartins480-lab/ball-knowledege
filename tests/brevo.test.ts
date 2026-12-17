// Checks exactly what we send to Brevo, using a stand-in for its API.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { after, before, test } from "node:test";
let reply = 201; const got: { headers: Record<string, unknown>; body: any }[] = [];
const fake = createServer((req, res) => { let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => { got.push({ headers: req.headers, body: JSON.parse(b) }); res.writeHead(reply).end('{"code":"x"}'); }); });
let mailer: typeof import("../lib/mailer");
before(async () => {
  await new Promise<void>((r) => fake.listen(0, r));
  Object.assign(process.env, { BREVO_URL: `http://localhost:${(fake.address() as { port: number }).port}`, BREVO_API_KEY: "key", APP_SECRET: "x".repeat(32), EMAIL_FROM: "Ball Knowledge <ballknowledge@wmars.live>", CONTACT_EMAIL: "hello@wmars.live" });
  mailer = await import("../lib/mailer");
});
after(() => fake.close());
const mail = { id: "7", to: "tobi@example.com", template: "confirm", subject: "Hi", html: "<p>Hi</p>", text: "Hi", headers: { "List-Unsubscribe": "<https://x>" } };
test("sends from our address, with a key that stays the same on a retry", async () => {
  await mailer.deliverMail(mail); await mailer.deliverMail(mail); await mailer.deliverMail({ ...mail, id: "8" });
  const [a, b, c] = got;
  assert.equal(a.headers["api-key"], "key");
  assert.deepEqual(a.body.sender, { name: "Ball Knowledge", email: "ballknowledge@wmars.live" });
  assert.deepEqual([a.body.to, a.body.replyTo.email, a.body.htmlContent], [[{ email: "tobi@example.com" }], "hello@wmars.live", "<p>Hi</p>"]);
  assert.match(a.body.headers.idempotencyKey, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-a[0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.equal(a.body.headers.idempotencyKey, b.body.headers.idempotencyKey);
  assert.notEqual(a.body.headers.idempotencyKey, c.body.headers.idempotencyKey);
});
test("knows a used-up daily limit from a bad email from a wobble", async () => {
  reply = 402; await assert.rejects(mailer.deliverMail(mail), mailer.DailyLimit);
  reply = 400; await assert.rejects(mailer.deliverMail(mail), mailer.Permanent);
  reply = 500; await assert.rejects(mailer.deliverMail(mail), (e) => !(e instanceof mailer.Permanent) && !(e instanceof mailer.DailyLimit));
});
