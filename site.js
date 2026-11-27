// Language switch and mobile menu. window.I18N comes from i18n.js.
(() => {
  const LANGS = ["en", "fr", "de"];
  const clean = (s) => s.replace(/\s+/g, " ").trim();
  const table = new Map(window.I18N.map((row) => [row[0], row]));

  const texts = [];
  const walker = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (node.parentElement.closest("script, style, [data-no-i18n]")) continue;
    if (table.has(clean(node.nodeValue))) texts.push([node, node.nodeValue]);
  }
  const labels = [...document.querySelectorAll("[aria-label]")]
    .map((el) => [el, el.getAttribute("aria-label")])
    .filter(([, value]) => table.has(value));

  const nav = document.getElementById("mobile-nav");
  const button = document.querySelector('[aria-controls="mobile-nav"]');
  const icon = button.querySelector("svg");
  const menuLabel = button.querySelector(".sr-only");
  const menuIcon = icon.innerHTML;
  const closeIcon = '<path d="M18 6 6 18"></path><path d="m6 6 12 12"></path>';
  let lang = "en";

  const translate = (english) => table.get(english)[LANGS.indexOf(lang)];

  const setOpen = (open) => {
    nav.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
    icon.innerHTML = open ? closeIcon : menuIcon;
    icon.classList.toggle("lucide-menu", !open);
    icon.classList.toggle("lucide-x", open);
    menuLabel.textContent = translate(open ? "Close menu" : "Open menu");
  };

  const setLang = (next) => {
    lang = LANGS.includes(next) ? next : "en";
    document.documentElement.lang = lang;
    for (const [node, original] of texts) {
      // Keep the surrounding spaces so inline text does not run together.
      const [, lead, tail] = /^(\s*)[\s\S]*?(\s*)$/.exec(original);
      node.nodeValue = lead + translate(clean(original)) + tail;
    }
    for (const [el, original] of labels) el.setAttribute("aria-label", translate(original));
    for (const el of document.querySelectorAll("button[data-lang]")) el.setAttribute("aria-pressed", String(el.dataset.lang === lang));
    for (const el of document.querySelectorAll(".lang-current")) el.innerHTML = document.querySelector(`button[data-lang="${lang}"]`).innerHTML;
    // Carry the choice across pages even where storage is unavailable (file://).
    for (const link of document.querySelectorAll("a[data-page]")) {
      const [path, hash] = link.getAttribute("href").split("#");
      const file = path.split("?")[0];
      link.setAttribute("href", file + (lang === "en" ? "?lang=en" : "?lang=" + lang) + (hash ? "#" + hash : ""));
    }
    setOpen(!nav.hidden);
    try { localStorage.setItem("lang", lang); } catch {}
  };

  // Projects menu: the arrow opens the list on touch screens; hover and focus work through CSS.
  for (const toggle of document.querySelectorAll(".sub-toggle")) {
    const item = toggle.parentElement;
    const set = (open) => { item.classList.toggle("open", open); toggle.setAttribute("aria-expanded", String(open)); };
    toggle.addEventListener("click", () => set(!item.classList.contains("open")));
    document.addEventListener("click", (e) => { if (!item.contains(e.target)) set(false); });
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      set(false);
      if (item.contains(document.activeElement)) document.activeElement.blur();
    });
  }

  const dropdown = document.querySelector(".lang-menu");
  for (const el of document.querySelectorAll("button[data-lang]")) el.addEventListener("click", () => { setLang(el.dataset.lang); dropdown.open = false; });
  document.addEventListener("click", (e) => { if (!dropdown.contains(e.target)) dropdown.open = false; });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") dropdown.open = false; });
  button.addEventListener("click", () => setOpen(nav.hidden));
  nav.addEventListener("click", (e) => { if (e.target.closest("a")) setOpen(false); });

  let saved;
  try { saved = localStorage.getItem("lang"); } catch {}
  setLang(new URLSearchParams(location.search).get("lang") || saved || "en");
})();
