import { clubById } from "../lib/clubs";
import { holdHours, site } from "../lib/config";
import { signPath } from "../lib/tokens";

export type Template = "confirm" | "already-on-list" | "name-held" | "friend-joined" | "recruiter-badge" | "beta-invite" | "we-are-open" | "cup-reminder" | "deleted";
export type Data = { username: string; club: string; friend?: string; friendClub?: string; friends?: string; confirmUrl: string; loginUrl: string; manageUrl: string };
type Mail = { subject: string; html: string; text: string; canUnsubscribe: boolean };
// Every email is a moment on the same pitch. "scene" names the drawing at the top.
type Parts = {
  subject: string; preview: string; scene: string; query?: Record<string, string>; title: string; left?: boolean;
  body: string[]; button?: [label: string, url: string]; after?: string; why: string; unsubscribe?: boolean;
};
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const clubName = (id: string) => (id === "other" ? "your club" : clubById(id).name);

export const templates: Record<Template, (d: Data) => Parts> = {
  confirm: (d) => ({
    subject: `Confirm ${d.username} is yours`, preview: `Tap the button within ${holdHours} hours and the name is on the shirt.`,
    scene: "penalty", title: `One kick and ${d.username} is yours.`,
    body: [`Someone used this email to claim the name ${d.username}. If that was you, confirm it and we'll print it on the shirt.`],
    button: ["Confirm my name", d.confirmUrl], after: `The link works for ${holdHours} hours. After that, the name goes to whoever asks next.`,
    why: "Wasn't you? Ignore this email and nothing happens.",
  }),
  "already-on-list": (d) => ({
    subject: `You're already on the list, ${d.username}`, preview: "Here's the way back to your page.",
    scene: "centre", query: { c: d.club }, title: "You're already on the pitch.",
    body: [`This email holds the name ${d.username}. Your page has your link, your friends and your fanbase.`],
    button: ["Open my page", d.loginUrl], after: "The link works for one hour. Don't forward it. It opens your page for anyone who has it.",
    why: "Didn't ask for this? Ignore it. Nothing has changed.",
  }),
  "name-held": (d) => ({
    subject: `${d.username} is yours`, preview: `Held until we open on ${site.openDay}.`,
    scene: "held", query: { c: d.club }, title: `${d.username} is yours.`,
    body: [`You're playing for ${clubName(d.club)}, and the name is held until we open on ${site.openDay}.`, "Every friend who joins from your link moves your fanbase up the table. Send it to the group chat that argues the most."],
    button: ["Share my shirt", `${site.url}/me`], why: "You got this because you joined the waitlist.", unsubscribe: true,
  }),
  "friend-joined": (d) => ({
    subject: `${d.friend} joined from your link`, preview: "Two more for the Recruiter badge.",
    scene: "pass", query: { c: d.club, f: d.friend ?? "", fc: d.friendClub ?? "other" }, title: `${d.friend} is in.`,
    body: [`Good pass. ${d.friend} joined from your link. Two more friends and the Recruiter badge is yours.`],
    button: ["Send my link again", `${site.url}/me`], why: "You asked to hear when friends join.", unsubscribe: true,
  }),
  "recruiter-badge": (d) => ({
    subject: "You've earned the Recruiter badge", preview: "Three friends joined from your link.",
    scene: "front-three", query: { t: d.friends ?? "" }, title: "Your front three is complete.",
    body: ["Three friends joined from your link. The Recruiter badge is on your profile from day one."],
    button: ["See my page", `${site.url}/me`], why: "You asked to hear when friends join.", unsubscribe: true,
  }),
  "beta-invite": (d) => ({
    subject: "You're in the test squad", preview: `Play a day early, on ${site.betaDay}.`,
    scene: "corner", left: true, title: "You start a day early.",
    body: [`You asked for a test seat, ${d.username}, and you've got one. The first rooms open on ${site.betaDay}.`, "Things will break. When they do, reply to this email and tell us what happened and which phone you're using."],
    button: ["Open my page", d.loginUrl], why: "You got this because you asked for a test seat.", unsubscribe: true,
  }),
  "we-are-open": (d) => ({
    subject: `We're open. ${d.username} is waiting`, preview: "Today's five questions are live.",
    scene: "kick-off", title: "Kick-off.",
    body: [`Your name is on the shirt, ${d.username}. Today's five questions are the same for everyone, and you get one try.`],
    button: ["Play today's questions", site.url], why: "You asked us to tell you when we open.", unsubscribe: true,
  }),
  "cup-reminder": () => ({
    subject: "The Boxing Day Cup is today", preview: "Live rooms around the kick-offs.",
    scene: "cup", title: `${site.cupShort}. Cup day.`,
    body: ["Live Showdowns run around today's Premier League kick-offs. Ten questions, up to 100 players a room, one podium.", "Play one and the Boxing Day badge is yours."],
    button: ["See today's Showdowns", site.url], why: "You asked for one reminder about the Cup.", unsubscribe: true,
  }),
  deleted: () => ({
    subject: "Your details are deleted", preview: "Your name is free for someone else.",
    scene: "full-time", title: "Full time.",
    body: ["We've deleted your email, your username and your club. The name is free for someone else now.", "Changed your mind? You can claim a name again any time."],
    why: "This is the last email you'll get from us.",
  }),
};

const green = "#0B5A3C", ink = "#06291B", pink = "#FF9CC2", soft = "#D3EBDD";
const body = "font-family:'Sofia Sans','Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif";
const display = "font-family:'Sofia Sans Extra Condensed','Arial Narrow','Roboto Condensed',Arial,sans-serif;font-weight:800";
const face = (family: string, file: string, weight: number) => `@font-face{font-family:'${family}';font-weight:${weight};src:url('${site.url}/fonts/${file}.woff2') format('woff2')}`;

export function render(name: Template, d: Data): Mail {
  const p = templates[name](d);
  const query = new URLSearchParams(p.query).toString();
  const path = `/mail/${p.scene}/${d.username}${query ? `?${query}` : ""}`;
  const art = `${site.url}${path}${query ? "&" : "?"}s=${signPath(path)}`;
  const align = p.left ? "left" : "center";
  const turf = `background-color:${green};background-image:url('${site.url}/mail/turf.png');background-repeat:repeat`;
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light only"><title>${esc(p.subject)}</title>
<style>${face("Sofia Sans", "sofia-sans-latin-400-normal", 400)}${face("Sofia Sans", "sofia-sans-latin-700-normal", 700)}${face("Sofia Sans Extra Condensed", "sofia-sans-extra-condensed-latin-800-normal", 800)}:root{color-scheme:light only}</style></head>
<body style="margin:0;padding:0;background-color:${green}">
<div style="display:none;max-height:0;overflow:hidden">${esc(p.preview)}${"&#8199;&#847; ".repeat(40)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${green}" background="${site.url}/mail/turf.png" style="${turf}"><tr><td align="center" style="padding:22px 14px 26px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:546px">
<tr><td align="center" style="padding:0 0 18px"><a href="${site.url}" style="text-decoration:none"><img src="${site.url}/mail/logo.png" width="141" height="32" alt="${esc(site.name)}" style="display:block;border:0;${display};font-size:28px;line-height:32px;color:#ffffff"></a></td></tr>
<tr><td style="border:3px solid #ffffff">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr><td style="font-size:0;line-height:0"><img src="${esc(art)}" width="540" alt="${esc(p.title)}" style="display:block;border:0;width:100%;max-width:540px;height:auto;${display};font-size:44px;line-height:48px;text-align:center;color:#ffffff"></td></tr>
<tr><td align="${align}" style="padding:${p.left ? "10px 28px 0" : "6px 26px 0"};${body};font-size:18px;line-height:1.5;color:#ffffff;text-align:${align}">
${p.body.map((t) => `<p style="margin:0 0 14px;text-wrap:balance">${esc(t)}</p>`).join("\n")}
</td></tr>
${p.button ? `<tr><td style="padding:10px 26px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" bgcolor="${pink}" style="background-color:${pink};border-radius:8px"><a href="${esc(p.button[1])}" style="display:block;padding:17px 20px;${body};font-size:20px;line-height:24px;font-weight:700;color:${ink};text-decoration:none">${esc(p.button[0])}</a></td></tr></table></td></tr>` : ""}
<tr><td align="${align}" style="padding:18px 26px 4px;${body};font-size:15px;line-height:1.5;color:${soft};text-align:${align}">${p.after ? esc(p.after) : "&nbsp;"}</td></tr>
<tr><td style="font-size:0;line-height:0"><img src="${site.url}/mail/end.png" width="540" alt="" style="display:block;border:0;width:100%;max-width:540px;height:auto"></td></tr>
</table></td></tr>
<tr><td align="center" style="padding:18px 12px 0;${body};font-size:14px;line-height:1.55;color:${soft};text-align:center">
${esc(p.why)}${p.unsubscribe && d.manageUrl ? ` <a href="${esc(d.manageUrl)}" style="color:#ffffff;text-decoration:underline">Change your emails or stop them</a>.` : ""}
${p.button && p.button[1].includes("?t=") ? `<br>Button not working? <a href="${esc(p.button[1])}" style="color:#ffffff;text-decoration:underline">Use this link instead</a>.` : ""}
</td></tr></table></td></tr></table></body></html>`;
  const text = [p.title, ...p.body, p.button ? `${p.button[0]}: ${p.button[1]}` : "", p.after ?? "", p.why, p.unsubscribe && d.manageUrl ? `Change your emails or stop them: ${d.manageUrl}` : ""].filter(Boolean).join("\n\n");
  return { subject: p.subject, html, text, canUnsubscribe: !!p.unsubscribe };
}
