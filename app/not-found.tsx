import Link from "next/link";
import { Message } from "@/components/Bits";
export default function NotFound() { return <Message title="Offside."><p className="soft">There&apos;s nothing on this page.</p><Link className="btn" href="/">Back to the pitch</Link></Message>; }
