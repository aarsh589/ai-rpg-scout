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
      body: JSON.stringify({ email: signup.elements.email.value }),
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
    .querySelectorAll(".table-scroll")
    .forEach((table) => tables.observe(table));
}
