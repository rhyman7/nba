// The +EDGE look on Team Ratings, Compare and How to read (Nov 30, 2026; mockup approved by Ryan).
// Screen only: it runs when <html> has the class "edge-look" (site-bar.js, data-look="edge"), and
// everything it adds has the class pe-x, which is hidden in print, so paper is as before. It reads
// the tables the pages already draw, so a number here is always the same as the table's.
// The same file on the NBA and college sites.
(function () {
  if (!document.documentElement.classList.contains("edge-look")) return;
  const page = document.body.dataset.page;
  const MINUS = "−";
  const num = s => parseFloat(String(s).replace(MINUS, "-").replace("+", ""));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const watch = (el, fn) => { if (!el) return; new MutationObserver(fn).observe(el, { childList: true }); fn(); };

  /* ---------- Team Ratings ---------- */
  if (page === "ratings") {
    const out = document.getElementById("ratingsTable");
    const GROUPS = [["core", "Ratings", ["W-L", "Adj. net", "Adj. off", "Adj. def", "Net", "SRS", "SoS", "Pace"]],
      ["ff", "Four Factors", ["eFG%", "TOV%", "ORB%", "FT rate", "Opp eFG%", "Forced TOV%", "DRB%", "Opp FT rate"]],
      ["luck", "Shooting and luck", ["Last 10", "Luck", "Close", "3P%", "Opp 3P%"]]];
    let group = "core";
    const line = document.createElement("section");
    line.className = "pe-x pe-card pe-line";
    line.innerHTML = '<div class="pe-h"><h2>Every team on one line</h2><small>adjusted net rating, per 100 possessions</small></div><div class="pe-plot"></div>';
    const seg = document.createElement("div");
    seg.className = "pe-x pe-tools";
    seg.innerHTML = '<div class="wgb-seg" role="group" aria-label="Columns">' + GROUPS.map(g => `<button type="button" data-g="${g[0]}" aria-pressed="${g[0] === group}">${g[1]}</button>`).join("") +
      '</div><small>Adj. net and the team are always shown; the switch picks the other columns.</small>';
    out.before(line, seg);
    seg.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return;
      group = b.dataset.g;
      seg.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b));
      const t = out.querySelector("table"); if (t) t.dataset.pg = group;
    });
    let rows = [];
    const plot = () => {
      const box = line.querySelector(".pe-plot"), W = box.clientWidth;
      if (!W || !rows.length) { box.innerHTML = ""; return; }
      const max = Math.max(8, ...rows.map(r => Math.abs(r.v))) * 1.05;
      const many = rows.length > 40, step = many ? 10 : 54, lanes = [];
      const pts = rows.map(r => ({ ...r, x: W / 2 + r.v / max * (W / 2 - 18) })).sort((a, b) => a.x - b.x);
      pts.forEach(p => { let k = 0; while (lanes[k] != null && p.x - lanes[k] < step) k++; lanes[k] = p.x; p.k = k; });
      const LH = many ? 10 : 28, H = lanes.length * LH;
      const ticks = [-1, -0.5, 0, 0.5, 1].map(f => Math.round(f * max / 5) * 5).filter((v, i, a) => a.indexOf(v) === i);
      box.style.height = (H + 34) + "px";
      box.innerHTML = `<span class="pe-zero" style="left:${W / 2}px;height:${H + 4}px"></span><span class="pe-ax" style="top:${H + 6}px"></span>` +
        pts.map(p => many
          ? `<span class="pe-dot${p.v > 0 ? " up" : ""}" title="${esc(p.name)} ${esc(p.s)}" style="left:${p.x}px;top:${H - (p.k + 1) * LH + 2}px"></span>`
          : `<span class="pe-pt" title="${esc(p.name)} ${esc(p.s)}" style="left:${p.x}px;top:${H - (p.k + 1) * LH}px">${p.chip}</span>`).join("") +
        ticks.map(t => `<span class="pe-tk" style="left:${W / 2 + t / max * (W / 2 - 18)}px;top:${H + 12}px">${t > 0 ? "+" + t : t < 0 ? MINUS + -t : 0}</span>`).join("") +
        "";
      line.querySelector(".pe-h small").textContent = `adjusted net rating, per 100 possessions · ${rows.length} teams`;
    };
    const decorate = () => {
      const t = out.querySelector("table.ratings-table"); if (!t) return;
      t.dataset.pg = group;
      const heads = [...t.tHead.rows[0].cells].map(th => th.textContent.replace(/[▾▴]/g, "").trim());
      const gOf = h => (GROUPS.find(g => g[2].includes(h)) || [""])[0];
      const net = heads.indexOf("Adj. net"), keep = new Set(["#", "Team", "Conf", "W-L", "Adj. net"]);
      const cls = heads.map(h => keep.has(h) ? "" : gOf(h));
      [...t.rows].forEach(r => [...r.cells].forEach((c, i) => { if (cls[i]) c.dataset.g = cls[i]; }));
      const vals = [...t.tBodies[0].rows].map(r => num(r.cells[net].textContent)).filter(v => !isNaN(v));
      const max = Math.max(8, ...vals.map(Math.abs));
      rows = [...t.tBodies[0].rows].map(r => {
        const c = r.cells[net], v = num(c.textContent), w = Math.min(Math.abs(v) / max, 1) * 50;
        c.classList.add("pe-netc");
        c.insertAdjacentHTML("beforeend", `<span class="pe-x pe-nb"><i class="${v >= 0 ? "up" : "dn"}" style="${v >= 0 ? "left" : "right"}:50%;width:${w}%"></i></span>`);
        const slab = r.querySelector(".slab"), a = r.querySelector("a");
        return { v, s: c.firstChild ? c.firstChild.textContent : "", name: a ? a.textContent : "", chip: slab ? slab.outerHTML : "" };
      });
      plot();
    };
    watch(out, decorate);
    let rz; window.addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(plot, 150); });
  }

  /* ---------- Compare ---------- */
  if (page === "compare") {
    const out = document.getElementById("teamCards");
    watch(out, () => {
      const grid = out.querySelector(".edge-grid"); if (!grid || out.querySelector(".pe-tally")) return;
      const s1 = document.getElementById("team1Select"), s2 = document.getElementById("team2Select");
      const a = s1.value, b = s2.value, n = { [a]: 0, [b]: 0, even: 0 };
      let total = 0, va = "", vb = "";
      grid.querySelectorAll(".tape:not(.tape-h) .edge").forEach(e => {
        total++;
        const tc = e.querySelector(".tc");
        if (!tc) { n.even++; return; }
        const k = tc.textContent.trim(); if (k in n) n[k]++;
        if (k === a && !va) va = tc.getAttribute("style"); if (k === b && !vb) vb = tc.getAttribute("style");
      });
      const name = s => esc(s.options[s.selectedIndex] ? s.options[s.selectedIndex].text : s.value);
      const seg = (k, v, lab) => n[k] ? `<i style="flex:${n[k]};${v || ""}" class="${v ? "tc" : "ev"}">${lab}</i>` : "";
      out.insertAdjacentHTML("afterbegin", `<section class="pe-x pe-card pe-tally"><div class="pe-h"><h2>Who has the edge</h2><small>${total} head-to-head stats</small></div>
        <div class="pe-bar">${seg(a, va, esc(a) + " " + n[a])}${seg("even", "", "Even " + n.even)}${seg(b, vb, n[b] + " " + esc(b))}</div>
        <p class="eg-note">How many of the rows below each side wins: ${name(s1)} ${n[a]}, ${name(s2)} ${n[b]}, even ${n.even}. A count, not a prediction: the ratings and the value board are where strength is weighed.</p></section>`);
    });
  }

  /* ---------- How to read ---------- */
  if (page === "read") {
    const m = document.getElementById("matters");
    const p = m && m.nextElementSibling && m.nextElementSibling.tagName === "P" ? m.nextElementSibling : null;
    if (p) p.insertAdjacentHTML("afterend", `<div class="pe-x pe-card pe-ff"><div class="pe-h"><h2>The Four Factors, by weight</h2><small>Dean Oliver</small></div>
      <div class="pe-ffbar"><span style="flex:40;background:#81f393">Shooting<small>eFG% 40%</small></span><span style="flex:25;background:#b9f7c3">Turnovers<small>25%</small></span><span style="flex:20;background:#8fb4ff">Off. rebounds<small>20%</small></span><span style="flex:15;background:#f2b45a">FT<small>15%</small></span></div></div>`);
    const noise = document.getElementById("noise");
    const ul = noise && noise.nextElementSibling;
    if (ul && ul.tagName === "UL") ul.classList.add("pe-noise");
  }
})();
