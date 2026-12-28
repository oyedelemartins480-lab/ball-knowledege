// npm run emails:preview  ->  open email-previews/index.html
import { mkdir, writeFile } from "node:fs/promises";
import { render, templates, type Template } from "../emails/templates";
const d = { username: "Tobi", club: "chelsea", friend: "Ada", friendClub: "arsenal", friends: "Ada:arsenal,Bola:man-united,Chidi:liverpool", event: "The Ball Knowledge Cup", date: "27/3", time: "1:30pm", confirmUrl: "https://example.com/confirm?t=sample", loginUrl: "https://example.com/open?t=sample", manageUrl: "https://example.com/email?t=sample" };
await mkdir("email-previews", { recursive: true });
const names = Object.keys(templates) as Template[];
for (const n of names) await writeFile(`email-previews/${n}.html`, render(n, d).html);
await writeFile("email-previews/index.html", names.map((n) => `<p style="font:18px sans-serif"><a href="${n}.html">${n}</a>: ${render(n, d).subject}</p>`).join(""));
console.log(`${names.length} emails written to email-previews/`);
