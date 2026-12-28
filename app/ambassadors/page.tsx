import { Apply } from "@/components/Apply";
import { TextPage } from "@/components/TextPage";
export const metadata = { title: "Ambassadors" };
export default function Page() { return <TextPage title="Captain your hall." intro="One person for each hall at UNILAG, then one for each school."><h2>What you do</h2><p>Get your people playing. Run a private room on match nights. Tell us what they laugh at and what they complain about.</p><h2>What you get</h2><p>New features first, a direct line to the two of us, and your hall&apos;s name going up the table. It isn&apos;t paid.</p><Apply kind="ambassador" fields={["Your name", "Your school and hall", "How would you get people playing?"]} button="Put me forward" /></TextPage>; }
