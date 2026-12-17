"use client";
import { Message } from "@/components/Bits";
export default function ErrorPage({ reset }: { reset: () => void }) { return <Message title="That one's on us."><p className="soft">Something broke on our side. Your name is safe.</p><button className="btn" onClick={reset}>Try again</button></Message>; }
