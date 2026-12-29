// Nebula is the default. The round button steps through the themes and remembers the choice on this device.
(() => {
  const themes = ["nebula", "aurora", "royal", "ember", "classic"], light = ["royal", "ember", "classic"], root = document.documentElement;
  let now = "nebula";
  try { const saved = new URLSearchParams(location.search).get("theme") || localStorage.getItem("ss-look"); if (themes.includes(saved)) now = saved; } catch {}
  const title = t => t[0].toUpperCase() + t.slice(1);
  let button, label, hide;
  function use(t) {
    now = t;
    if (t === "classic") delete root.dataset.theme; else root.dataset.theme = t;
    if (!button) return;
    button.textContent = light.includes(t) ? "☀" : "☾";
    button.setAttribute("aria-label", `Theme: ${title(t)}. Tap to change.`); button.title = button.getAttribute("aria-label");
  }
  use(now);
  addEventListener("DOMContentLoaded", () => {
    button = document.createElement("button"); button.type = "button"; button.id = "look";
    label = document.createElement("span"); label.id = "look-name"; label.setAttribute("role", "status");
    button.onclick = () => {
      use(themes[(themes.indexOf(now) + 1) % themes.length]);
      try { localStorage.setItem("ss-look", now); } catch {}
      label.textContent = title(now); label.classList.add("on");
      clearTimeout(hide); hide = setTimeout(() => label.classList.remove("on"), 1500);
      button.classList.remove("spin"); void button.offsetWidth; button.classList.add("spin");
    };
    document.body.append(button, label); use(now);
  });
})();
