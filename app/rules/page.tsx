import { Sections, TextPage } from "@/components/TextPage";
export const metadata = { title: "Community rules" };
export default function Page() {
  return <TextPage title="Banter, not abuse." intro="Laugh at the club. Leave the person alone."><Sections list={[
    ["Names", "No insults, slurs, hate or sexual words in a username or squad name. Don't pretend to be a club, a player or somebody else. We rename or remove names that break this."],
    ["Fair play", "Play your own games. No bots, scripts or extra accounts, and no sharing answers during a game. We look at answer speed and patterns."],
    ["Reports", "Report what breaks the rules, not people who beat you. A person reads every report."],
    ["What happens", "Small things get a rename or a warning. Cheating or abuse gets a suspension, and we tell you why and for how long. Repeat it and the account closes."],
    ["Appeals", "Think we got it wrong? The suspension page has a link to appeal. Someone who didn't make the first decision looks at it where we can."],
  ]} /></TextPage>;
}
