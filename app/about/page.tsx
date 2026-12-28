import Link from "next/link";
import { TextPage } from "@/components/TextPage";
import { site } from "@/lib/config";
export const metadata = { title: "About" };
export default function Page() {
  return <TextPage title="Settle it here." intro="For everyone who has ever been told they don't know ball."><p>Every hostel, viewing centre and group chat has the same argument. Somebody says you don&apos;t know ball, and there is no way to prove it. So we built one.</p><p style={{ marginTop: 14 }}>{site.name} is made in Lagos by Martins Oyedele and Jeremiah Albert, two students who got tired of losing that argument on volume.</p><p style={{ marginTop: 14 }}>It&apos;s free, there is no betting, and a person checks every question before you see it.</p><h2>Get involved</h2><p><Link href="/ambassadors">Represent your hall or school</Link>, or <Link href="/creators">host a room for your followers</Link>. Press and partners can write to <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>. We don&apos;t work with betting companies.</p></TextPage>;
}
