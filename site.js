// Header, menu and footer shared by the public pages.
(() => {
  const here = location.pathname.replace(/^\//, "").replace(/\.html$/, "") || "index";
  const pages = [["index", "Home"], ["pricing", "Pricing"], ["handbook", "Handbook"], ["faqs", "FAQs"], ["contact", "Contact"]];
  const link = ([p, t]) => `<a href="${p}.html"${p === here ? ' aria-current="page"' : ""}>${t}</a>`;
  document.body.insertAdjacentHTML("afterbegin", `<header><div class="wrap"><a class="brand" href="index.html"><svg viewBox="296 260 248 262" width="34" height="36" aria-hidden="true"><path style="fill:var(--mark1)" d="M 313.21875 349.785156 L 385.117188 331.859375 C 394.402344 329.546875 403.804688 335.195312 406.121094 344.480469 L 439.648438 478.960938 C 441.964844 488.246094 436.316406 497.648438 427.03125 499.964844 L 355.132812 517.890625 C 345.847656 520.203125 336.445312 514.554688 334.128906 505.269531 L 300.601562 370.789062 C 298.285156 361.503906 303.933594 352.101562 313.21875 349.785156 Z M 313.21875 349.785156 "/><path style="fill:#14b8a6" d="M 454.132812 331.859375 L 526.03125 349.785156 C 535.316406 352.101562 540.964844 361.503906 538.648438 370.789062 L 505.121094 505.269531 C 502.804688 514.554688 493.402344 520.203125 484.117188 517.890625 L 412.21875 499.964844 C 402.933594 497.648438 397.285156 488.246094 399.601562 478.960938 L 433.128906 344.480469 C 435.445312 335.195312 444.847656 329.546875 454.132812 331.859375 Z M 454.132812 331.859375 "/><path style="fill:#14b8a6" d="M 395.25 288.75 C 395.25 302.417969 406.332031 313.5 420 313.5 C 433.667969 313.5 444.75 302.417969 444.75 288.75 C 444.75 275.082031 433.667969 264 420 264 C 406.332031 264 395.25 275.082031 395.25 288.75 Z M 395.25 288.75 "/></svg><span>Academic<b>Sync</b></span></a>
<button type="button" id="menu" aria-label="Open menu" aria-expanded="false"><span></span><span></span><span></span></button>
<nav>${pages.map(link).join("")}<a href="app.html">Sign in</a><a class="btn" href="index.html#demo">Book a demo</a></nav></div></header>`);
  document.body.insertAdjacentHTML("beforeend", `<footer><div class="wrap"><span>© 2027 AcademicSync</span>${pages.slice(1).map(link).join("")}<a href="privacy.html">Privacy</a><a href="mailto:schoolsync08@gmail.com">schoolsync08@gmail.com</a></div></footer>`);
  // On a phone the headings of this page sit under its name in the menu.
  const own = document.querySelector('header nav a[aria-current="page"]');
  if (own) own.after(...[...document.querySelectorAll(".chips a")].map(a => { const c = a.cloneNode(true); c.className = "sub"; return c; }));
  const menu = document.getElementById("menu"), nav = document.querySelector("header nav");
  const open = on => { nav.classList.toggle("open", on); menu.setAttribute("aria-expanded", on); };
  menu.onclick = () => open(!nav.classList.contains("open"));
  nav.addEventListener("click", e => { if (e.target.closest("a")) open(false); });
  document.addEventListener("keydown", e => e.key === "Escape" && open(false));
  document.addEventListener("click", e => { if (!e.target.closest("header")) open(false); });
  // Sections fade in as you scroll. Without this they are simply visible.
  if ("IntersectionObserver" in window) {
    const watch = new IntersectionObserver(list => list.forEach(e => { if (e.isIntersecting) { e.target.classList.add("seen"); watch.unobserve(e.target); } }), { threshold: 0.05 });
    document.querySelectorAll("main section").forEach(x => { x.classList.add("reveal"); watch.observe(x); });
  }
})();
