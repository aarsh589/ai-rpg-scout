const signup = document.querySelector(".newsletter-form");
signup?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const status = signup.querySelector("[role=status]");
  const button = signup.querySelector("button");
  if (button.disabled || !signup.reportValidity()) return;
  button.disabled = true;
  status.textContent = "Saving your subscription…";
  try {
    const response = await fetch(signup.action, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        email: signup.elements.email.value,
        consent: signup.elements.consent.checked,
      }),
    });
    const data = await response.json();
    status.textContent =
      data.message ||
      (response.ok ? "Your subscription is saved." : "Please try again.");
    if (response.ok) signup.reset();
  } catch {
    status.textContent = "The connection was interrupted. Please try again.";
  } finally {
    button.disabled = false;
  }
});
const menu = document.querySelector(".mobile-menu");
if (menu) {
  document.addEventListener("click", (event) => {
    if (!menu.contains(event.target)) menu.open = false;
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menu.open) {
      menu.open = false;
      menu.querySelector("summary").focus();
    }
  });
}

if (document.querySelector(".scorecard")) {
  const openLinkedRating = () => {
    const rating = document.getElementById(location.hash.slice(1));
    if (rating?.matches("details.criterion")) rating.open = true;
  };
  openLinkedRating();
  window.addEventListener("hashchange", openLinkedRating);
}

if (navigator.clipboard?.writeText) {
  for (const button of document.querySelectorAll(".copy-example")) {
    button.hidden = false;
    button.addEventListener("click", async () => {
      const example = button.closest("figure");
      const status = example.querySelector("[role=status]");
      try {
        await navigator.clipboard.writeText(
          example.querySelector(".example-text").textContent,
        );
        button.textContent = "Copied";
        status.textContent = "Example copied to clipboard.";
      } catch {
        button.textContent = "Select the example to copy";
        status.textContent =
          "Clipboard unavailable. Select the example text to copy it.";
      }
    });
  }
}

if (window.ResizeObserver) {
  const tables = new ResizeObserver((entries) => {
    for (const { target } of entries) {
      const overflows = target.scrollWidth > target.clientWidth + 1;
      target.previousElementSibling.hidden = !overflows;
      target.tabIndex = overflows ? 0 : -1;
    }
  });
  document
    .querySelectorAll(".table-scroll, .compare-scroll")
    .forEach((table) => tables.observe(table));
}

const editor = document.querySelector(".weight-editor");
if (editor) {
  const preference = "scout-rating-weights-v1";
  const form = editor.querySelector("form");
  const fields = [...form.querySelectorAll("input")];
  const status = form.querySelector("[role=status]");
  const total = form.querySelector("[data-total]");
  const defaults = Object.fromEntries(
    fields.map((f) => [f.name, Number(f.defaultValue)]),
  );
  const sum = (w) => fields.reduce((n, f) => n + w[f.name], 0);
  const valid = (w) =>
    w &&
    fields.every(
      (f) => Number.isInteger(w[f.name]) && w[f.name] >= 0 && w[f.name] <= 100,
    ) &&
    sum(w) === 100;
  const read = () =>
    Object.fromEntries(fields.map((f) => [f.name, f.valueAsNumber]));
  const show = (w) => {
    const custom = fields.some((f) => w[f.name] !== defaults[f.name]);
    for (const field of fields) field.value = w[field.name];
    total.textContent = "100% total";
    for (const output of document.querySelectorAll("[data-scores]")) {
      const scores = JSON.parse(output.dataset.scores);
      const points = fields.reduce((n, f) => n + scores[f.name] * w[f.name], 0);
      output.querySelector("strong").textContent = (
        Math.round(points / 10) / 10
      ).toFixed(1);
      output.hidden = !custom;
    }
    const row = document.querySelector("[data-personal-row]");
    if (row) row.hidden = !custom;
  };
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(preference));
  } catch {}
  show(valid(saved) ? saved : defaults);
  editor.hidden = false;
  form.addEventListener("input", () => {
    const n = sum(read());
    total.textContent = Number.isFinite(n)
      ? n + "% total"
      : "Enter every weight";
    status.textContent = "";
  });
  function apply(w, reset) {
    show(w);
    try {
      if (reset) localStorage.removeItem(preference);
      else localStorage.setItem(preference, JSON.stringify(w));
      status.textContent = reset
        ? "Scout weights restored."
        : "Your weights are saved.";
    } catch {
      status.textContent =
        "Applied for this page. Browser storage is unavailable.";
    }
  }
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const w = read();
    if (valid(w)) apply(w, false);
    else status.textContent = "Adjust the percentages until the total is 100%.";
  });
  form
    .querySelector("[data-restore]")
    .addEventListener("click", () => apply(defaults, true));
}

const comparison = document.querySelector(".compare-controls");
if (comparison) {
  const selects = [...comparison.querySelectorAll("select")];
  const add = comparison.querySelector(".compare-add");
  const optional = selects.slice(2).map((s) => s.closest("label"));
  for (const label of optional)
    label.hidden = !label.querySelector("select").value;
  const refresh = () => {
    add.hidden = optional.every((label) => !label.hidden);
    for (const select of selects) {
      const other = new Set(
        selects.filter((s) => s !== select).map((s) => s.value),
      );
      for (const option of select.options)
        option.disabled = Boolean(
          option.value &&
            other.has(option.value) &&
            option.value !== select.value,
        );
    }
  };
  add.addEventListener("click", () => {
    const field = optional.find((label) => label.hidden);
    if (!field) return;
    field.hidden = false;
    field.querySelector("select").focus();
    refresh();
  });
  comparison.addEventListener("change", refresh);
  refresh();
}
