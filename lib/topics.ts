import { clubs } from "./clubs";
// Topics are question categories, plus one for each club. The degree name is what goes on the certificate.
export const categories = [
  { id: "premier-league", name: "Premier League", degree: "Premier League Studies" },
  { id: "champions-league", name: "Champions League", degree: "Champions League Studies" },
  { id: "europe", name: "Europe's big leagues", degree: "European Football" },
  { id: "africa", name: "Super Eagles and Africa", degree: "African Football" },
  { id: "world-cup", name: "World Cup", degree: "World Cup History" },
  { id: "legends", name: "Legends and the Ballon d'Or", degree: "GOAT Debates" },
  { id: "transfers", name: "Transfers", degree: "Transfer Studies" },
  { id: "naija-culture", name: "Naija football culture", degree: "Naija Football Culture" },
];
export const clubTopics = clubs.filter((c) => c.id !== "other").map((c) => ({ id: `club-${c.id}`, name: c.name, degree: `${c.name} Studies` }));
export const topics = [{ id: "mixed", name: "Mixed bag", degree: "" }, ...categories, ...clubTopics];
export const topicById = (id: string) => topics.find((t) => t.id === id) ?? topics[0];
export const isTopic = (id: unknown): id is string => typeof id === "string" && topics.some((t) => t.id === id);
export const degreeTitle = (level: number, subject: string) => `${["", "Certificate in", "B.Sc.", "M.Sc.", "PhD"][level]} ${topicById(subject).degree}`;
/** pinned_degree is stored as "2:club-arsenal". */
export function pinned(value: string | null) {
  const [level, subject] = (value ?? "").split(":");
  return subject && isTopic(subject) ? degreeTitle(Number(level), subject) : null;
}
