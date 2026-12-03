import { criteria } from "./rubric.js";
import { esc } from "./view.js";

export function weightEditor() {
  const fields = criteria.map(
    ({ key, label, weight }) =>
      `<label>${esc(label)}<span><input type="number" name="${key}" value="${weight}" min="0" max="100" step="1" required inputmode="numeric"> %</span></label>`,
  );
  return `<details class="weight-editor" hidden><summary>Adjust your rating weights</summary><form><p>Give more weight to what you care about. Use whole percentages that add up to 100. Your choices apply across this browser.</p><div class="weight-grid">${fields.join("")}</div><div class="weight-actions"><strong data-total>100% total</strong><button class="button green" type="submit">Apply weights</button><button type="button" data-restore>Use Scout weights</button></div><p role="status"></p></form></details>`;
}

export function personalScore(ratings, withLabel = true) {
  const scores = Object.fromEntries(
    criteria.map(({ key }) => [key, ratings[key].score]),
  );
  return `<span class="personal-score" data-scores="${esc(JSON.stringify(scores))}" hidden>${withLabel ? "Your rating · " : ""}<strong></strong> / 5</span>`;
}
