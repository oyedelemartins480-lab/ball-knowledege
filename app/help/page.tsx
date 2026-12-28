import Link from "next/link";
import { Sections, TextPage } from "@/components/TextPage";
import { site } from "@/lib/config";
export const metadata = { title: "Help" };
export default function Page() {
  return <TextPage title="Help." intro={<>Can&apos;t find it here? Email <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>.</>}><Sections list={[
    ["My sign-in email didn't come", <>Look in spam or promotions. If it isn&apos;t there after five minutes, <Link href="/find">ask for another</Link> and check the spelling of your address.</>],
    ["My network dropped in the middle of a game", "Open the same link again. The clock runs on our side, so you come back at the current question. Questions you missed score nothing."],
    ["I played as a guest. Can I keep my points?", <>Yes. <Link href="/waitlist">Claim your name</Link> from the same phone and everything moves over.</>],
    ["A question is wrong", "Finish the game, tap See the answers, then Report this question. A person checks every report."],
    ["My streak ended and I did play", "Days run from midnight to midnight, Lagos time. A game counts for the day you finish it. If it still looks wrong, email us your username and the date."],
    ["Someone is cheating or has an abusive name", "Open their profile and tap Report this player."],
    ["How do I put it on my home screen?", "On Android, open the Chrome menu and tap Add to Home screen. On iPhone, tap Share in Safari, then Add to Home Screen."],
    ["How much data does it use?", "Very little. A full game is mostly text, so it uses less than opening a few photos."],
    ["How do I delete my account?", <>Go to <Link href="/settings">Settings</Link> and tap Delete my details. It happens at once.</>],
  ]} /></TextPage>;
}
