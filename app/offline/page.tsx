import { Message } from "@/components/Bits";
import { Retry } from "./Retry";
export const metadata = { title: "No connection" };
export default function Page() { return <Message title="No network."><p className="soft balance">Your points and streak are safe with us. We&apos;ll bring you back as soon as you&apos;re connected.</p><Retry /></Message>; }
