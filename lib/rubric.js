export const ratingGroups = [
  { key: "world", label: "World and cast" },
  { key: "decisions", label: "Moves and outcomes" },
  { key: "access", label: "Presentation and access" },
  { key: "genre", label: "Place in the genre" },
];

export const criteria = [
  {
    key: "continuity",
    group: "world",
    label: "World memory",
    description:
      "Does the world keep the facts straight, and for how long? We look for a debt, a promise or a transferred item surviving a scene change and a return visit. A visible record helps the player repair a lapse. We distinguish a two-turn callback from evidence of recall across sessions.",
  },
  {
    key: "npc",
    group: "world",
    label: "NPC motives and reactions",
    description:
      "Once a character knows what happened, does it change what they want or do? A witness might remember a bribe perfectly and still sound like every other accommodating stranger. A rival who refuses a favor for a reason of their own gives us more to judge.",
  },
  {
    key: "agency",
    group: "decisions",
    label: "Player control",
    description:
      "Can you leave the offered path, and do you keep control of your own character? We weigh both kinds of authorship. A game can accept a detour and still put words in your mouth, decide how you feel or resolve a move before you choose it.",
  },
  {
    key: "mechanics",
    group: "decisions",
    label: "Playable systems",
    description:
      "Which systems actually change what you can do? We look for interactions between inventory, resources, position, skills and character state. A marked-off spell slot that limits a later turn is evidence of a mechanic. A lavish description of the same spell tells us about its prose.",
  },
  {
    key: "fairness",
    group: "decisions",
    label: "Fair rulings",
    description:
      "Can a player tell how a result was earned, and does the same rule apply next time? Chance has a place. A visible target and a consistently applied modifier make even an unlucky failure intelligible. A game with only one rule can apply it fairly. A deep combat system can still ignore it.",
  },
  {
    key: "visuals",
    group: "access",
    label: "Visual design",
    description:
      "What do the actual screens, maps, portraits or illustrations contribute? We consider legibility, visual coherence and whether the art makes a scene easier to follow. Text-led games can earn credit for readable presentation. We identify optional image features and distinguish them from what you see in ordinary play.",
  },
  {
    key: "access",
    group: "access",
    label: "Access and cost",
    description:
      "What does it take to get the intended session going and keep it affordable? We consider setup, free access, paid features, turn limits and host obligations. A beautifully drawn map can earn visual credit while its subscription price makes a regular group harder to run.",
  },
  {
    key: "xFactor",
    group: "genre",
    label: "Distinctive play",
    description:
      "What would a player give up by choosing the closest alternative? We look for a particular kind of evening that is unusually hard to reproduce in the closest available alternatives. A familiar feature can be excellent and widely available at the same time.",
  },
];

export const scale = [
  ["1", "Little or no support. An ordinary example exposes the gap."],
  ["2", "Limited support. The player supplies much of what is missing."],
  ["3", "Useful in ordinary play, with recurring compromises."],
  ["4", "A clear strength. It holds up beyond a single favorable example."],
  [
    "5",
    "Exceptional on this axis, including in the harder cases the game invites.",
  ],
];

export function validScore(value) {
  return (
    Number.isFinite(value) &&
    value >= 1 &&
    value <= 5 &&
    Number.isInteger(value * 2)
  );
}

export function overallRating(ratings) {
  if (
    !criteria.every(
      ({ key }) =>
        validScore(ratings?.[key]?.score) &&
        typeof ratings[key].reason === "string" &&
        ratings[key].reason.trim(),
    )
  )
    return null;
  const total = criteria.reduce((sum, { key }) => sum + ratings[key].score, 0);
  return Math.round((total * 10) / criteria.length) / 10;
}
