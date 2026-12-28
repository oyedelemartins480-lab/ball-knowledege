import Link from "next/link";
import { Message } from "./Bits";
import { getPlayer, suspended } from "@/lib/players";
import { canPlay, settings } from "@/lib/settings";
import { redirect } from "next/navigation";
import { sessionId } from "@/lib/http";
import { getEntry } from "@/lib/waitlist";
import { site } from "@/lib/config";
import { dayName } from "@/lib/time";
/** Everything behind this is the game itself: closed before we open, and during maintenance. */
export async function Gate({ children }: { children: React.ReactNode }) {
  if (!(await canPlay()) && !(await settings()).paused && (await getEntry(await sessionId()))?.confirmed_at) redirect("/me/invite"); // on the list, waiting for us to open
  if (!(await canPlay())) return (await settings()).paused
    ? <Message title="Water break."><p className="soft">We&apos;re fixing something. Games return shortly, and your streak is safe.</p><a className="btn" href="/home">Try again</a></Message>
    : <Message title="The gates aren't open yet."><p className="soft">Claim your name now and it&apos;s yours when we open.</p><Link className="btn" href="/waitlist">Claim my name</Link><Link href="/">Back to the front page</Link></Message>;
  const me = await getPlayer();
  if (me && suspended(me)) return <Message title="You're suspended."><p className="soft">{me.suspended_why || "You broke the community rules."} You can play again on {dayName(me.suspended_until!)}.</p><a className="btn" href={`mailto:${site.contactEmail}?subject=Appeal: ${me.name}`}>Appeal by email</a><Link href="/rules">Read the rules</Link></Message>;
  return children;
}
