import type { Metadata } from "next";
import { googleOn } from "@/lib/google";
import { publicEntry } from "@/lib/waitlist";
import { Form } from "./Form";
export const metadata: Metadata = { title: "Claim your name" };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams;
  const friend = typeof q.ref === "string" ? await publicEntry(q.ref) : null;
  const source = typeof q.utm_source === "string" ? q.utm_source.slice(0, 40) : undefined;
  return <Form invitedBy={friend?.username} source={source} google={googleOn()} />;
}
