export type Club = { id: string; name: string; body: string; sleeve: string; trim: string; text: string; plural: string };
const c = (id: string, name: string, body: string, sleeve: string, trim: string, text: string, plural = name): Club => ({ id, name, body, sleeve, trim, text, plural });
// Plain shirt colours only: no crests, sponsors or kit designs.
export const clubs: Club[] = [
  c("arsenal", "Arsenal", "#D4142A", "#FFFFFF", "#FFFFFF", "#FFFFFF"),
  c("chelsea", "Chelsea", "#2148B8", "#2148B8", "#FFFFFF", "#FFFFFF"),
  c("man-united", "Man United", "#D4142A", "#D4142A", "#141414", "#FFFFFF"),
  c("liverpool", "Liverpool", "#A50E22", "#A50E22", "#A50E22", "#FFFFFF"),
  c("real-madrid", "Real Madrid", "#FFFFFF", "#FFFFFF", "#2A2C5A", "#2A2C5A"),
  c("barcelona", "Barcelona", "#7E1A45", "#22418F", "#22418F", "#F6C945"),
  c("man-city", "Man City", "#8CC7EE", "#8CC7EE", "#FFFFFF", "#14264A"),
  c("other", "Other club", "#D9D9D6", "#D9D9D6", "#6A6A66", "#2B2B2B", "The others"),
];
export const clubById = (id: string) => clubs.find((x) => x.id === id) ?? clubs[clubs.length - 1];
