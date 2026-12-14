import { weightEditor } from "./weights.js";
import { criteria, ratingGroups, scale } from "./rubric.js";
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
        "We review AI role-playing games from the player’s side of the screen. We look at who controls the protagonist, which facts survive between sessions and whether combat, inventory and relationships affect later decisions. Our reviews also cover platform access and the cost of continuing a campaign.",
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
      "Every Scout review scores eight things you can encounter in play. The game profile gives you the numbers at a glance. The full review explains the experience behind each mark.",
    sections: [
      [
        "What counts as evidence",
        "Game documentation establishes which tools exist and what an account includes. Published reviews and player accounts help us judge where those tools hold up, where they demand extra work and which failures are reproducible. A report of one forgotten character does not establish how often a game loses track. We look for the setup, the length of play and what the player could inspect or fix.",
      ],
      [
        "When a game or its price changes",
        "Each score belongs to the reviewed game and access conditions described in the article. If a patch introduces a lasting inventory or a plan removes group access, that can change the relevant criterion. A larger model or a longer feature list earns no automatic increase. Sources below each verdict let you check the details that matter to your campaign.",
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
        "When you subscribe, the publication stores your email address, subscription date and signup permission in its newsletter database. The editor can view and export active subscriptions. When an issue is sent, our delivery provider, Resend, receives the address and newsletter content. We use subscriber addresses for the Scout newsletter. We count new signups, repeat submissions, rejected forms and removals by day. These totals contain no addresses or visitor identifiers. We skip counting when Do Not Track or Global Privacy Control is enabled.",
      ],
      [
        "Leaving the list",
        "Use the personal unsubscribe link in a mailing, or email the editor from the address you registered and ask to be removed. Submitting the unsubscribe form removes that entry from the active list.",
      ],
      [
        "Page views and referrals",
        "We count views of public pages by date, page path and a broad source such as Google or ChatGPT. These counters use no analytics cookies and store no visitor identifiers, search text or referral URLs. We skip requests with Do Not Track or Global Privacy Control enabled.",
      ],
      [
        "External links",
        "Game sites and sources have their own privacy policies. This site serves its editorial illustrations and fonts directly. Following a link to another publication takes you to its service.",
      ],
    ],
  },
};
function ratingMethod() {
  return `<section class="rubric-method" id="star-ratings"><h2>Eight questions in four groups</h2>
  <p>World memory and Agency each carry 20% because an RPG depends on remembering your choices and letting you make the next one. Character fidelity, Game mechanics and Coherence each carry 15%. Visual quality, Cost and X factor each carry 5%. If a companion forgets a truce, that affects world memory. If they remember the truce and cheerfully help the person they still have reason to distrust, that affects their motives and reactions.</p>
  ${ratingGroups
    .map(
      (group) =>
        `<section class="rubric-group"><h3>${esc(group.label)}</h3><dl class="rubric-list">${criteria
          .filter((c) => c.group === group.key)
          .map(
            ({ label, weight, description }) =>
              `<div><dt>${esc(label)} · ${weight}%</dt><dd>${esc(description)}</dd></div>`,
          )
          .join("")}</dl></section>`,
    )
    .join("")}</section>
  <section><h2>What one to five stars means</h2><p>We score each axis in half-star steps. A half star places the game between the two descriptions on either side. We look for both range and reliability. For Agency, an open world only earns top marks when the narrator also leaves your character’s words and intentions to you. For X factor, the distance from the closest alternative matters more than the length of the feature list.</p>
  <dl class="scale-list">${scale.map(([score, description]) => `<div><dt>${score} <span aria-hidden="true">★</span><span class="sr-only">stars</span></dt><dd>${esc(description)}</dd></div>`).join("")}</dl></section>
  <section><h2>How to calculate a Scout rating</h2><p>Multiply each star rating by its percentage, add the results and round once to the nearest tenth. A 4 in Agency contributes 0.8 stars to the total at its published weight of 20%. If every other criterion scores 3, the Scout rating is 3.2 out of 5.</p><p>You can choose different percentages for your own score. Your choices apply to reviews, game profiles and comparisons on this browser.</p>${weightEditor()}</section>`;
}
export function infoPage(kind, origin) {
  const d = details[kind];
  return {
    title: d.title,
    summary: d.summary,
    schema: [crumbSchema([[d.section, "/" + kind + "/"]], origin)],
    body: `<div class="wrap subpage info-page">${pageIntro(d.title, d.summary, d.section, d.mark)}<article class="prose">${kind === "methodology" ? ratingMethod() : ""}${d.sections.map(([head, p]) => `<section><h2>${esc(head)}</h2><p>${esc(p)}</p></section>`).join("")}${kind !== "privacy" ? '<section><h2>Notes from two public demos</h2><p>Read our <a href="/articles/deep-realms-review/">two-turn Deep Realms play check</a> and our <a href="/articles/hidden-door-modifier-cards/">walkthrough of Hidden Door’s Dracula setup</a> for examples of what we could verify directly.</p></section>' : ""}${kind === "about" ? '<p><a class="text-link" href="/methodology/">Read our full review methodology</a></p>' : ""}<p><a class="text-link" href="mailto:${contact}">${icon("mail", 17)} ${contact}</a></p></article></div>`,
  };
}
