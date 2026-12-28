import { Apply } from "@/components/Apply";
import { TextPage } from "@/components/TextPage";
export const metadata = { title: "Creators" };
export default function Page() { return <TextPage title="Play your followers." intro="You against up to 99 of them, on questions you choose the topic for."><p>Tell us when you want to go live. We&apos;ll help you set up the room and be around in case anything breaks. It&apos;s free.</p><Apply kind="creator" fields={["Your name", "Your page or channel", "When would you like to do it?"]} button="Ask for a room" /></TextPage>; }
