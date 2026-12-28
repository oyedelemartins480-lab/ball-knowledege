export type Badge = { id: string; name: string; how: string; secret?: boolean };
export const badges: Badge[] = [
  { id: "first-whistle", name: "First Whistle", how: "Finish your first game." },
  { id: "hat-trick", name: "Hat-trick", how: "Get three right answers in a row." },
  { id: "perfect-10", name: "Perfect 10", how: "Get every answer right in a live room." },
  { id: "clean-sheet", name: "Clean Sheet", how: "Get five out of five in the Daily Ball Check." },
  { id: "speed-merchant", name: "Speed Merchant", how: "Answer correctly in under two seconds." },
  { id: "comeback-kid", name: "Comeback Kid", how: "Win a room after sitting in the bottom half at question 5." },
  { id: "match-winner", name: "Match Winner", how: "Finish first in a room of four or more." },
  { id: "week-warrior", name: "Week Warrior", how: "Play seven days in a row." },
  { id: "month-machine", name: "Month Machine", how: "Play thirty days in a row." },
  { id: "century", name: "Century", how: "Play a hundred days in a row." },
  { id: "recruiter", name: "Recruiter", how: "Get three friends to join from your link." },
  { id: "founding-fan", name: "Founding Fan", how: "Claim your name before we opened." },
  { id: "club-captain", name: "Club Captain", how: "Finish a week in your club's top ten." },
  { id: "campus-champion", name: "Campus Champion", how: "Finish a week in your school's top ten." },
  { id: "graduate", name: "Graduate", how: "Earn your first B.Sc." },
  { id: "cup-player", name: "Cup Player", how: "Play a game in a Ball Knowledge Cup." },
  { id: "night-owl", name: "Night Owl", how: "Win a room between midnight and 4am.", secret: true },
  { id: "last-gasp", name: "Last Gasp", how: "Answer correctly in the final second.", secret: true },
];
export const badgeById = (id: string) => badges.find((b) => b.id === id);
