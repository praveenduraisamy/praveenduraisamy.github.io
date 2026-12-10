// Read-only workbook viewer. Sheet data comes from projects/<slug>/data.js.
(() => {
  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  function paint(td, css) {
    const s = td.style;
    if (css.b) s.fontWeight = "700";
    if (css.i) s.fontStyle = "italic";
    if (css.s) s.fontSize = (css.s * 4) / 3 + "px";
    if (css.c) s.color = css.c;
    if (css.bg) s.backgroundColor = css.bg;
    if (css.bl) s.borderLeft = css.bl;
    if (css.br) s.borderRight = css.br;
    if (css.bt) s.borderTop = css.bt;
    if (css.bb) s.borderBottom = css.bb;
    if (css.h) s.textAlign = css.h;
    if (css.v) s.verticalAlign = css.v;
    if (css.in) s.paddingLeft = 4 + css.in * 9 + "px";
  }

  function buildTable(sheet) {
    const table = el("table", "xl-table" + (sheet.grid ? " xl-grid-lines" : ""));
    const group = el("colgroup");
    const widths = [36, ...sheet.cols.map((c) => c.w)];
    for (const width of widths) {
      const col = el("col");
      col.style.width = width + "px";
      group.append(col);
    }
    table.style.width = widths.reduce((a, b) => a + b, 0) + "px";
    const head = el("tr", "xl-letters");
    head.append(el("th"));
    for (const c of sheet.cols) head.append(el("th", "", c.n));
    const body = el("tbody");
    body.append(head);
    sheet.rows.forEach((row, r) => {
      const tr = el("tr");
      tr.style.height = row.h + "px";
      tr.append(el("th", "", String(r + 1)));
      row.cells.forEach((cell, c) => {
        if (cell === null) return; // hidden behind a merged cell
        const td = el("td");
        td.dataset.r = r;
        td.dataset.c = c;
        if (cell.rs) td.rowSpan = cell.rs;
        if (cell.cs) td.colSpan = cell.cs;
        const css = cell.css || {};
        paint(td, css);
        if (cell.t !== undefined) {
          const span = el("span", css.w ? "xl-wrap" : "", cell.t);
          if (cell.num) {
            if (!css.h) td.style.textAlign = "right";
          } else if (!css.w && !cell.rs) {
            // Like Excel, long text runs into empty cells to its right.
            const next = row.cells[c + 1];
            if (next && next.t === undefined) td.classList.add("xl-spill");
          }
          td.append(span);
        }
        if (cell.note) td.classList.add("xl-has-note");
        tr.append(td);
      });
      body.append(tr);
    });
    table.append(group, body);
    return table;
  }

  function buildChart(chart) {
    const wrap = el("figure", "xl-chart");
    wrap.append(el("figcaption", "", chart.title));
    const max = Math.max(...chart.bars.map((b) => b.high)) * 1.08;
    for (const bar of chart.bars) {
      const line = el("div", "xl-bar-line");
      const track = el("div", "xl-bar-track");
      const fill = el("div", "xl-bar");
      fill.style.left = (bar.low / max) * 100 + "%";
      fill.style.width = ((bar.high - bar.low) / max) * 100 + "%";
      track.append(fill);
      line.append(el("span", "xl-bar-label", bar.label), track, el("span", "xl-bar-range", bar.lowText ? `${bar.lowText} – ${bar.highText}` : `€${bar.low.toFixed(2)} – €${bar.high.toFixed(2)}`));
      wrap.append(line);
    }
    return wrap;
  }

  // "#dcf" shows that folder's cards; "#a-project" shows that one card. With neither, no card shows.
  const cards = [...document.querySelectorAll(".project-card")];
  const columns = [...document.querySelectorAll(".model-column")];
  const choose = () => {
    const id = location.hash.slice(1);
    // The overview has no cards: a folder or project address moves on to its group's page.
    const away = !cards.length && /^[a-z0-9-]+$/.test(id) && document.querySelector(`.model-column a[href$="#${id}"]`);
    if (away) { location.replace(away.href); return; }
    const card = cards.find((c) => c.id === id);
    const folder = card ? card.dataset.category : id;
    for (const column of columns) {
      const on = column.id === folder;
      column.classList.toggle("is-selected", on);
      const link = column.querySelector(".model-folder");
      if (on) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    }
    for (const c of cards) c.hidden = card ? c !== card : c.dataset.category !== folder;
    // A folder shows its newest three in full and the older ones as short rows. One chosen project is always full.
    cards.filter((c) => !c.hidden).forEach((c, i) => c.classList.toggle("project-compact", !card && i >= 3));
    const first = cards.find((c) => !c.hidden);
    if (first) first.scrollIntoView({ block: "nearest" });
  };
  window.addEventListener("hashchange", choose);
  // Choosing the same link twice changes no hash, so clicks are watched too.
  document.addEventListener("click", (e) => {
    const link = e.target.closest('a[href*="#"]');
    if (link && link.pathname === location.pathname) setTimeout(choose);
  });

  // Small picture of one sheet on each project card.
  for (const holder of document.querySelectorAll("[data-preview]")) {
    const data = window.PROJECT_DATA[holder.dataset.preview];
    const table = buildTable(data.sheets[Number(holder.dataset.sheet)]);
    holder.append(table);
    const fit = () => { table.style.transform = `scale(${holder.clientWidth / table.offsetWidth})`; };
    new ResizeObserver(fit).observe(holder);
    fit();
  }

  choose();

  const dialog = document.getElementById("viewer");
  const grid = dialog.querySelector(".xl-scroll");
  const tabs = dialog.querySelector(".xl-tabs");
  const nameBox = dialog.querySelector(".xl-name");
  const formula = dialog.querySelector(".xl-formula");
  const note = dialog.querySelector(".xl-note");
  const title = dialog.querySelector(".xl-title");
  let data, pagesPattern, sheet, selected, zoom = 1;

  function select(td) {
    if (!td) return;
    if (selected) selected.classList.remove("xl-selected");
    selected = td;
    td.classList.add("xl-selected");
    const cell = sheet.rows[td.dataset.r].cells[td.dataset.c];
    nameBox.textContent = sheet.cols[td.dataset.c].n + (Number(td.dataset.r) + 1);
    formula.textContent = cell.f || cell.raw || cell.t || "";
    note.textContent = cell.note || "";
    note.hidden = !cell.note;
    td.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  // Keep the rows and columns that are frozen in Excel in place while scrolling.
  function freeze(table) {
    if (!sheet.freeze) return;
    const [, letters, number] = /^([A-Z]+)(\d+)$/.exec(sheet.freeze);
    const columns = sheet.cols.findIndex((c) => c.n === letters);
    const rows = Number(number) - 1;
    const trs = table.querySelectorAll("tbody tr");
    const lefts = [36];
    for (let c = 0; c < columns; c++) lefts.push(lefts[c] + sheet.cols[c].w);
    let top = trs[0].offsetHeight;
    for (const td of table.querySelectorAll("td")) {
      const r = Number(td.dataset.r), c = Number(td.dataset.c);
      if (c < columns) { td.classList.add("xl-fixed"); td.style.left = lefts[c] + "px"; }
      if (r < rows) {
        let offset = top;
        for (let i = 0; i < r; i++) offset += sheet.rows[i].h;
        td.classList.add("xl-fixed", c < columns ? "xl-corner" : "xl-top");
        td.style.top = offset + "px";
      }
    }
  }

  function show(index) {
    [...tabs.children].forEach((tab, i) => tab.setAttribute("aria-selected", String(i === index)));
    grid.replaceChildren();
    grid.scrollTo(0, 0);
    selected = null;
    const isGuide = index === data.sheets.length;
    dialog.classList.toggle("xl-guide-open", isGuide);
    note.hidden = true;
    if (isGuide) {
      const pages = el("div", "xl-pages");
      for (let n = 1; n <= data.pages; n++) {
        const image = el("img");
        image.src = pagesPattern.replace("{n}", n);
        image.alt = `${title.textContent}, page ${n}`;
        image.loading = n > 2 ? "lazy" : "eager";
        pages.append(image);
      }
      pages.style.zoom = zoom;
      grid.append(pages);
      return;
    }
    sheet = data.sheets[index];
    const table = buildTable(sheet);
    table.style.zoom = zoom;
    grid.append(table);
    if (sheet.chart) grid.append(buildChart(sheet.chart));
    freeze(table);
    nameBox.textContent = "";
    formula.textContent = "";
  }

  function open(button) {
    const card = button.closest(".project-card");
    data = window.PROJECT_DATA[button.dataset.open];
    pagesPattern = card.dataset.pages;
    const pdf = "guide" in button.dataset;
    // The PDF button opens a plain page viewer; the model button opens the Excel-style viewer.
    dialog.classList.toggle("xl-pdf-mode", pdf);
    title.textContent = pdf ? card.dataset.name + " – " + (button.dataset.title || dialog.querySelector(".xl-guide-name").textContent) : card.dataset.name;
    tabs.replaceChildren();
    data.sheets.map((s) => s.name).forEach((name, i) => {
      const tab = el("button", "", name);
      tab.type = "button";
      tab.setAttribute("role", "tab");
      tab.addEventListener("click", () => show(i));
      tabs.append(tab);
    });
    zoom = 1;
    dialog.showModal();
    show(pdf ? data.sheets.length : 0);
  }

  for (const button of document.querySelectorAll("[data-open]")) button.addEventListener("click", () => open(button));
  dialog.querySelector(".xl-close").addEventListener("click", () => dialog.close());
  for (const button of dialog.querySelectorAll("[data-zoom]")) {
    button.addEventListener("click", () => {
      zoom = Math.min(2, Math.max(0.6, zoom + Number(button.dataset.zoom)));
      const content = grid.firstElementChild;
      if (content) content.style.zoom = zoom;
    });
  }
  grid.addEventListener("click", (e) => select(e.target.closest("td")));
  grid.addEventListener("keydown", (e) => {
    const move = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    if (!move || !selected) return;
    e.preventDefault();
    let r = Number(selected.dataset.r), c = Number(selected.dataset.c), next;
    while (!next) {
      r += move[0];
      c += move[1];
      if (r < 0 || c < 0 || r >= sheet.rows.length || c >= sheet.cols.length) return;
      next = grid.querySelector(`td[data-r="${r}"][data-c="${c}"]`);
    }
    select(next);
  });
})();
