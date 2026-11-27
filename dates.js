(() => {
  const show = () => document.querySelectorAll("time[datetime]").forEach((t) => {
    t.textContent = new Date(t.getAttribute("datetime") + "T12:00:00").toLocaleDateString(document.documentElement.lang === "en" ? "en-GB" : document.documentElement.lang, { day: "numeric", month: "long", year: "numeric" });
  });
  new MutationObserver(show).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  show();
})();
