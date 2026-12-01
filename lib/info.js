import { contact, esc, icon, pageIntro, crumbSchema } from "./view.js";

const details = {
  about: {
    title: "About AI RPG Scout",
    section: "About us",
    mark: "compass",
    summary:
      "A field guide for players looking for their next AI role-playing game.",
    sections: [
      [
        "What we look for",
        "A prisoner slips you a key in the first scene. Ten turns later, can you still use it? A game’s answer to that question tells you more about its design than a list of model names. We look for details like these when we cover AI role-playing games.",
      ],
      [
        "Who the guide is for",
        "Some players want a rulebook and a party sheet. Others want to write dialogue, make a map, or take an unexpected turn and see what the narrator does. Our directory describes the type of play each title supports. Our comparisons put the same question to two different games. For this first edition, we chose 12 titles that span those play styles and have enough independent reporting to support a review.",
      ],
      [
        "Where the reporting comes from",
        "AI-assisted research and drafting were used to produce this edition. Reviews draw on linked documentation and published accounts from players and reviewers. Where we tried a public demo, we describe the specific interaction and its limits. Our verdicts focus on who a game suits and what a player gives up.",
      ],
      [
        "Corrections and tips",
        "A patch can change a recommendation. If a link moves, a feature changes, or a guide misses a step, send the game name, the page URL, and what you found.",
      ],
    ],
  },
  methodology: {
    title: "How we review AI RPGs",
    section: "Methodology",
    mark: "scales",
    summary:
      "Our reviews ask four questions about the experience of running a campaign. The game’s rules, the documentation, and the reported experience each tell part of the story.",
    sections: [
      [
        "1. What choices can the player make?",
        "We look at the unit of play. A text box lets you attempt anything you can describe. A menu of actions gives you a clearer idea of what the game can resolve. A character-chat app can be excellent at conversation while leaving inventory and combat to the player. We ask whether the controls suit the kind of adventure the game promises.",
      ],
      [
        "2. What survives the next scene?",
        "We distinguish a lasting record from a convincing callback. A character sheet with an updated item, a visible rule, or a retrievable lore entry gives the player something to check. A recap can preserve the outline of a quest and still miss who holds the key. We look for accounts that name the setup, the length of play, and what the player could inspect.",
      ],
      [
        "3. Who settles a disputed outcome?",
        "We trace one consequential action, such as spending a resource or losing a fight. Does a rules engine decide, does the narrator improvise, or can the player edit the answer? Which parts of the result carry over? The same amount of improvisation can be a strength for a writer and a frustration for someone playing a tactical campaign.",
      ],
      [
        "4. What will a campaign ask of you?",
        "Turn limits, paid models, scenario setup, accessibility, and export options can matter more on day ten than on day one. We separate documented requirements from impressions and date accounts that depend on a particular version. When the evidence does not settle a detail we avoid treating it as established.",
      ],
      [
        "How we weigh the sources",
        "We use first-party documentation for advertised controls, access conditions, and patch details. We compare those descriptions with published play reports and player accounts. A forum comment can point to a failure worth investigating. It cannot establish how often that failure occurs. We identify commercial relationships when a source is another game maker.",
      ],
      [
        "What our verdict means",
        "Each review identifies a type of player, a reason to choose the game, and a material compromise. We do not assign point scores. Small public-demo checks are labeled with what we actually tried. A claim about a long campaign requires evidence from a long campaign.",
      ],
    ],
  },
  privacy: {
    title: "Privacy and the newsletter",
    section: "Privacy",
    mark: "mail",
    summary:
      "How AI RPG Scout uses an address submitted through its newsletter form.",
    sections: [
      [
        "Newsletter signups",
        "When you subscribe, the publication stores your email address and subscription date in its newsletter database. The editorial account can export the list to prepare mailings. We use subscriber addresses for the Scout newsletter.",
      ],
      [
        "Leaving the list",
        "Use the personal unsubscribe link in a mailing, or email the editor from the address you registered and ask to be removed. Submitting the unsubscribe form removes that entry from the active list.",
      ],
      [
        "External links",
        "Game sites and sources have their own privacy policies. This site serves its editorial illustrations and fonts directly. Following a link to another publication takes you to its service.",
      ],
    ],
  },
};
export function infoPage(kind) {
  const d = details[kind];
  return {
    title: d.title,
    summary: d.summary,
    schema: [crumbSchema([[d.section, "/" + kind + "/"]])],
    body: `<div class="wrap subpage info-page">${pageIntro(d.title, d.summary, d.section, d.mark)}<article class="prose">${d.sections.map(([head, p]) => `<section><h2>${esc(head)}</h2><p>${esc(p)}</p></section>`).join("")}${kind !== "privacy" ? '<section><h2>Notes from two public demos</h2><p>Read our <a href="/articles/deep-realms-review/">two-turn Deep Realms play check</a> and our <a href="/articles/hidden-door-modifier-cards/">walkthrough of Hidden Door’s Dracula setup</a> for examples of what we could verify directly.</p></section>' : ""}${kind === "about" ? '<p><a class="text-link" href="/methodology/">Read our full review methodology</a></p>' : ""}<p><a class="text-link" href="mailto:${contact}">${icon("mail", 17)} ${contact}</a></p></article></div>`,
  };
}
