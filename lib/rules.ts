import { z } from "zod";
import { clubs } from "./clubs";
const reserved = ["admin", "administrator", "moderator", "official", "support", "staff", "ballknowledge", "ballknowledg", "system", "help", "security", "billing", "null", "undefined", "referee"];
const abusive = ["fuck", "shit", "nigga", "nigger", "cunt", "faggot", "rapist", "whore", "ashawo", "hitler", "nazi", "pussy", "bitch"];
const plain = (s: string) => s.toLowerCase().replace(/0/g, "o").replace(/1/g, "i").replace(/3/g, "e").replace(/4/g, "a").replace(/5/g, "s");
export const usernamePattern = /^[A-Za-z0-9]{3,12}$/;
export const usernameAllowed = (name: string) =>
  !reserved.includes(name.toLowerCase()) && !reserved.includes(plain(name)) && !abusive.some((w) => plain(name).includes(w));

/** One inbox, one name: tobi+1@gmail.com and t.obi@gmail.com are the same person. */
export function emailKey(email: string) {
  let [user, domain] = email.trim().toLowerCase().split("@");
  user = user.split("+")[0];
  if (domain === "googlemail.com") domain = "gmail.com";
  if (domain === "gmail.com") user = user.replaceAll(".", "");
  return `${user}@${domain}`;
}
export const signupSchema = z.object({
  username: z.string().trim().regex(usernamePattern, "Use 3 to 12 letters or numbers."),
  email: z.string().trim().max(200).pipe(z.email("Enter an email like tobi@gmail.com.")),
  club: z.string().refine((id) => clubs.some((c) => c.id === id), "Pick a club."),
  otherClub: z.string().trim().max(40).optional(),
  ref: z.string().regex(usernamePattern).optional().catch(undefined),
  source: z.string().max(40).optional().catch(undefined),
  website: z.string().optional(), // hidden field that only bots fill in
});
