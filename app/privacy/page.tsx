import Link from "next/link";
import { Logo } from "@/components/Bits";
import { site } from "@/lib/config";
export const metadata = { title: "Privacy" };
// Draft. Fill in the [BRACKETS] and have a lawyer check it before launch.
const sections: [string, string][] = [
  ["What we collect", "Your email, the username you pick, and your club. If you join from a friend's link, we also keep who invited you. To stop abuse, we keep a scrambled code made from your network address for two days, never the address itself."],
  ["Why", "To hold your username, count your club in the fanbase race, and send the emails you choose. Nothing else."],
  ["Who sees it", "Other people can see your username and club. They can't see your email. We don't sell your details. The companies that run our website, store our data and send our emails handle it for us: Vercel, Supabase and Brevo."],
  ["How long we keep it", "If you don't confirm your email, we delete your details about a week after your link expires. If you do, we keep them until you delete them or open an account. If you never open one, we delete them after [NUMBER] months."],
  ["Your rights", `You can delete your details yourself from your page. You can also ask to see or correct them under the Nigeria Data Protection Act 2023. Email ${site.contactEmail} and we'll reply within [NUMBER] days.`],
  ["If you're under 18", "[RULE FOR UNDER-18 SIGN-UPS, TO BE CONFIRMED BY A LAWYER]"],
];
export default function Privacy() {
  return <><header className="pitch"><div className="narrow text top"><Logo /></div></header><main className="narrow text page prose"><h1>Privacy</h1><p className="muted" style={{ marginTop: 10 }}>For the waitlist. Last changed [DATE].</p>{sections.map(([h, t]) => <section key={h}><h2>{h}</h2><p>{t}</p></section>)}<p style={{ marginTop: 30 }}><Link href="/find">Open my page to change or delete my details</Link></p></main></>;
}
