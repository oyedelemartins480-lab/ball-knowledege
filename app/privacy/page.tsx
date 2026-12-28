import Link from "next/link";
import { Sections, TextPage } from "@/components/TextPage";
import { site } from "@/lib/config";
export const metadata = { title: "Privacy" };
// Plain-language draft that matches what the code does. A lawyer should read it before a big launch.
export default function Privacy() {
  return <TextPage title="Privacy." intro="Last changed 28 December 2026."><Sections list={[
    ["What we collect", "When you play: your answers, scores and the days you played. When you claim a name: your email, username and club, and who invited you. If you choose to add them: your school, your hall, and whether you're under 18. If you turn on reminders: the address your browser gives us for notifications. If you write to us: your message and what kind of phone you're using."],
    ["What we don't keep", "Your network address. To stop abuse we keep a scrambled code made from it for about a month. We use one cookie to keep you signed in, and no advertising or tracking cookies."],
    ["Why", "To run the game, keep your name and progress, rank clubs and schools, stop cheating, and send the emails and reminders you choose."],
    ["Who sees it", "Other players can see your username, club, points, badges and degrees, unless you hide your name in Settings. Nobody else can see your email. We don't sell your details. Vercel runs our website, Supabase stores our data and Brevo sends our emails, on our behalf. Some of their computers are outside Nigeria. If you use Google to sign in, Google tells us your email address and nothing else."],
    ["How long we keep it", "If you don't confirm your email, we delete your details about a week after the link expires. Guest games are deleted 90 days after you last played. Accounts are deleted after two years without use."],
    ["Your rights", <>You can download everything we hold on you, correct it, or delete it, all from <Link href="/settings">Settings</Link>. Under the Nigeria Data Protection Act 2023 you can also object to how we use it, or complain to the Nigeria Data Protection Commission. Email <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a> and we&apos;ll reply within 30 days.</>],
    ["If you're under 18", "You need to be 13 or older, and a parent or guardian should agree to you playing. We hide your name on public tables, keep your profile private and show you no ads. A parent can email us to see or delete a child's details."],
  ]} /></TextPage>;
}
