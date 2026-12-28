import { redirect } from "next/navigation";
import { getPlayer } from "@/lib/players";
import { schools, unilagHalls } from "@/lib/tables";
import { Welcome } from "./Welcome";
export const metadata = { title: "Welcome" };
export default async function Page() {
  const me = await getPlayer(); if (!me) redirect("/find"); if (me.guest) redirect("/waitlist");
  return <main><section className="wrap pagehead"><h1>Good to have you, {me.name}.</h1><p className="soft">Two things and you&apos;re on the pitch.</p></section><div className="white sheetup"><div className="narrow page"><Welcome schools={await schools()} halls={unilagHalls} start={{ under18: me.under_18, school: me.school_id ?? "", hall: me.hall ?? "" }} /></div></div></main>;
}
