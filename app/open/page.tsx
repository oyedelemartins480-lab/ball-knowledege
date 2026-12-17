import { redirect } from "next/navigation";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Message } from "@/components/Bits";
import { readToken } from "@/lib/tokens";
import { getEntry } from "@/lib/waitlist";
export const metadata = { title: "Open your page", robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  const entry = await getEntry(readToken("login", t));
  if (!entry || !t) redirect("/find?why=expired");
  return <Message title={`Welcome back, ${entry.username}.`}><ConfirmButton token={t} kind="login" label="Open my page" /></Message>;
}
