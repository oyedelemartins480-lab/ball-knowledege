import { Sections, TextPage } from "@/components/TextPage";
import { site } from "@/lib/config";
export const metadata = { title: "Terms" };
// Plain-language draft. A lawyer should read it before a big launch.
export default function Page() {
  return <TextPage title="Terms." intro="Last changed 28 December 2026."><Sections list={[
    ["What this is", `${site.name} is a free football quiz. There is no money in it: no entry fees, no staking and no cash prizes. XP, badges and degrees have no money value and can't be sold or swapped.`],
    ["Who can play", "You need to be 13 or older. If you're under 18, a parent or guardian should agree to you playing."],
    ["Your account", "One account each. Keep your sign-in links to yourself, because anyone with a fresh one can open your account."],
    ["Fair play", "Follow the community rules. We can remove results, rename accounts, or suspend or close accounts that break them."],
    ["When a game goes wrong", "If something breaks on our side we may cancel a game. A cancelled game doesn't count for or against anyone."],
    ["Questions and answers", "We check every question, and we still make mistakes. If a question turns out to be wrong we take it down. We don't usually change old results."],
    ["What belongs to whom", "The questions, design and name belong to us. Club, league and player names belong to their owners. None of them runs, sponsors or approves this game."],
    ["Changes and ending", "We may change the game or these terms, and we'll say so here. You can leave and delete your account at any time."],
    ["The law", "Nigerian law applies. Nothing here takes away rights that the law gives you."],
    ["Contact", <a key="c" href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>],
  ]} /></TextPage>;
}
