import { redirect } from "next/navigation";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Message } from "@/components/Bits";
import { Shirt } from "@/components/Shirt";
import { clubById } from "@/lib/clubs";
import { readToken } from "@/lib/tokens";
import { getEntry } from "@/lib/waitlist";
export const metadata = { title: "Confirm your name", robots: { index: false } };
// Opening this page changes nothing. Email scanners open every link, so only the button confirms.
export default async function Page({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  const entry = await getEntry(readToken("confirm", t));
  if (!entry || !t) redirect("/find?why=expired");
  return <Message title={`${entry.username}. Is that you?`}><Shirt club={clubById(entry.club_id)} name={entry.username} className="hero-shirt" /><ConfirmButton token={t} kind="confirm" label="Yes, that's my name" /></Message>;
}
