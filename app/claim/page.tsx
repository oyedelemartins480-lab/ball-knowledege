import { redirect } from "next/navigation";
import { readToken } from "@/lib/tokens";
import { Form } from "../waitlist/Form";
export const metadata = { title: "Pick your name", robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  if (!readToken("google", t)) redirect("/find?why=google");
  return <Form token={t} />;
}
