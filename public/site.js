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
