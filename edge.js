// The +EDGE look on tonight's games and the matchup page (Nov 30, 2026; Ryan approved the mockup
// "Basketball, in the +EDGE look" the same day). A page is in the look when its site-bar.js tag has
// data-look="edge" (site-bar.js puts the class "edge-look" on <html>). Everything here is screen
// only and display only: it reads the files the page already reads (data/data.json and the value
// board's feed through insights.js) and draws them as cards and bars. Nothing new is worked out
// beyond averages of numbers already on the page. Printing is unchanged: the old rows and panels
// stay in the page for paper, and edge.css hides them on screen only.
// The file is the same on the NBA and college sites except the EG_LG block just below.
const EG_LG = {
  league: "NBA",
  name: t => t.team,                                   // "Cleveland Cavaliers"
  sub: t => `${fmtRecord(t)} · net ${sgn(t.adjNet)} adj. · ${t.record.last10} last 10`,
  players: true,                                       // the feed has player projections
  // tonight's Matchup grades: player names link to their page there when they have one
  grades: "/bb-value-board/docs/nba/matchups.json",
  gradePage: id => `/bb-value-board/docs/nba/matchups.html#player-${id}`,
  rawModelTotal: false,   // the model's raw total is not shown (bb-value-board decision 0.4, Dec 3, 2026)
};
const EDGE = document.documentElement.classList.contains("edge-look");

/* ---------------- small helpers ---------------- */
function egChip(key, cls) {
  const c = teamColors(key);
  return `<span class="wgb-chip ${cls || ""}" style="${teamVars(key)};--tc-on:${c.on2}">${escapeHtml(key)}</span>`;
}
function egPct(p) { return Math.round(p * 100) + "%"; }
function egDist(a, b) { const f = (h, i) => parseInt(h.substr(i, 2), 16); return [1, 3, 5].reduce((s, i) => s + Math.abs(f(a, i) - f(b, i)), 0); }
// Bars for two teams side by side on navy: each team's readable colour, and when the two are close
// (Heat and Cavaliers), the home side uses its secondary colour instead.
function egPair(a, h) {
  const A = teamColors(a).ink, H = teamColors(h).ink;
  const sec = (TEAM_COLORS[h] || [])[1];
  if (egDist(A, H) < 120 && sec) {
    const alt = tcReadable(sec, TC_PANEL, 3, 1);
    if (egDist(A, alt) >= 120) return [A, alt];
  }
  return [A, H];
}
function egSplit(g, hw) {
  const [ca, ch] = egPair(g.away, g.home), aw = 1 - hw;
  return `<div class="eg-wp"><div class="eg-wp-lab"><span><b>${egPct(aw)}</b> ${escapeHtml(g.away)}</span><span>+EDGE win chance</span><span>${escapeHtml(g.home)} <b>${egPct(hw)}</b></span></div>
    <div class="wgb-split" aria-hidden="true"><i style="width:${(aw * 100).toFixed(1)}%;background:${ca}"></i><i style="flex:1;background:${ch}"></i></div></div>`;
}
// The value board's model line for a game (the same number the breakdown's "Model line" shows).
function egModel(b) { return b ? (b.projection != null ? b.projection : b.margin) : null; }
function egOut(b) {
  if (!b) return [];
  const out = (b.players && b.players.out) || {}, miss = b.missing || {};
  const side = k => (out[k] && out[k].length ? out[k] : Array.isArray(miss[k]) ? miss[k] : miss[k + "_names"]) || [];
  return [...side("away"), ...side("home")];
}
function egOutSide(b, k) {
  if (!b) return [];
  const out = (b.players && b.players.out) || {}, miss = b.missing || {};
  return (out[k] && out[k].length ? out[k] : Array.isArray(miss[k]) ? miss[k] : miss[k + "_names"]) || [];
}
function egRest(g, side) {
  const d = g[side + "Rest"];
  if (d === 0) return ` <span class="eg-tag eg-warn">Back-to-back</span>`;
  if (d != null && d >= 3) return ` <span class="eg-tag">${d} days rest</span>`;
  return "";
}

/* ---------------- tonight's games: one card per game ---------------- */
function egGameCard(g) {
  const L = liveFor(g);
  const isLive = !!L && L.state === "in";
  const done = isFinal(g) || (!!L && L.state === "post");
  const started = isLive || done;
  const ln = lineFor(g), mv = started ? null : lineMove(g);
  const side = key => {
    const t = team(g[key]), other = key === "away" ? "home" : "away";
    let right = "";
    let sc = isFinal(g) ? g[key + "Score"] : null, oc = isFinal(g) ? g[other + "Score"] : null;
    if (L && (L.state === "in" || L.state === "post") && L[key]) { sc = L[key].score; oc = L[other] ? L[other].score : null; }
    if (sc != null) right = `<span class="eg-score${done && oc != null && sc < oc ? " lost" : ""}">${sc}</span>`;
    else if (ln && (ln.pick || ln.fav)) right = `<span class="eg-ln">${ln.pick ? "PK" : ln.fav === key ? MINUS + ln.spread : "+" + ln.spread}</span>`;
    const seed = g.post && g.post[key + "Seed"];     // the NCAA tournament's seed, in place of the AP rank
    const name = t ? (seed ? `${seed} ${t.team}` : EG_LG.name(t)) : g[key + "Name"] || g[key];
    const sub = !t ? "" : sc != null || dayMode() === "past" ? fmtRecord(t) : EG_LG.sub(t);
    return `<div class="eg-team" style="${teamVars(g[key])}">${egChip(g[key])}<div class="eg-tn"><b>${escapeHtml(name)}${sc == null ? egRest(g, key) : ""}</b><small>${escapeHtml(sub)}</small></div>${right}</div>`;
  };
  let status;
  if (isLive) status = `<b class="eg-live"><span class="live-dot"></span>${escapeHtml(L.detail || "Live")}</b>`;
  else if (done) status = `<b>${escapeHtml((L && L.state === "post" && L.detail) || "Final")}</b>`;
  else status = `<b>${g.timeValid ? gameStart(g).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) : "Time TBD"}</b>`;

  let strip = "";
  if (!started) {
    const b = boardGame(g), rows = [];
    if (b && b.win_prob != null) rows.push(egSplit(g, b.win_prob));
    const model = egModel(b);
    const left = model != null ? `Model <b>${escapeHtml(spreadLabel(g, +Number(model).toFixed(1)))}</b>` : mv && mv.spread ? `Opened <b>${escapeHtml(mv.spread)}</b>` : ln ? "Market line" : "No line yet";
    const right = ln && ln.total != null ? `Total <b>${ln.total}</b>${mv && mv.total != null ? `, opened ${mv.total}` : ""}` : "";
    rows.push(`<div class="eg-row"><span>${left}</span><span>${right}</span></div>`);
    if (model != null && mv && mv.spread) rows.push(`<div class="eg-row"><span>Spread opened <b>${escapeHtml(mv.spread)}</b></span><span></span></div>`);
    const out = egOut(b);
    if (out.length) rows.push(`<div class="eg-out"><b>Out:</b> ${out.map(escapeHtml).join(", ")}</div>`);
    strip = `<div class="eg-strip">${rows.join("")}</div>`;
  }
  const post = g.post ? [g.post.name, g.post.tag].filter(Boolean).join(" · ") : "";   // a postseason game's label
  const where = [g.arena, g.tv, post ? null : g.note, g.altitude ? "Altitude" : null].filter(Boolean).join(" · ");
  const upcoming = dayMode() === "upcoming" && !started;
  return `<a class="eg-card${isLive ? " live" : ""}${upcoming ? " upcoming" : ""}" href="matchup.html?game=${encodeURIComponent(g.id)}">
    <div class="eg-top">${status}<span>${done ? "Box score" : "Matchup"} ›</span></div>
    ${post ? `<div class="eg-post">${escapeHtml(post)}</div>` : ""}${side("away")}${side("home")}${strip}
    ${where ? `<div class="eg-where">${escapeHtml(where)}</div>` : ""}
  </a>`;
}
// matchups.js's groups, as cards. The old rows are drawn beside them for print.
function egDayCards(groups) {
  return `<div class="eg-cards-wrap no-print">${groups.map(grp => `
    <section class="eg-slot">
      <h2 class="eg-slot-h">${grp.live ? '<span class="live-dot"></span>' : ""}${escapeHtml(grp.label)}${grp.games.length > 1 ? `<span>${grp.games.length} games</span>` : ""}</h2>
      <div class="eg-cards">${grp.games.map(egGameCard).join("")}</div>
    </section>`).join("")}</div>`;
}

/* ---------------- the matchup page ---------------- */
const EG_SECTIONS = [["eg-quick", "Overview"], ["eg-ff", "Four Factors"], ["eg-form", "Form"], ["eg-players", "Players"], ["eg-line", "The line"], ["eg-build", "Model"], ["eg-more", "More"]];

// board: the promise fillBoard returns (the value board's feed).
async function initEdgeGame(g, board) {
  const a = team(g.away), h = team(g.home);
  if (!a || !h) return;
  document.body.classList.add("eg-on");
  const wrap = document.createElement("div");
  wrap.className = "eg-wrap no-print";
  wrap.innerHTML = `
    <div id="eg-win"></div>
    <div class="eg-cols">
      <div class="eg-main">
        <section id="eg-quick" class="wgb-panel eg-sec"></section>
        <section id="eg-ff" class="wgb-panel eg-sec"></section>
        <section id="eg-form" class="wgb-panel eg-sec"></section>
        <section id="eg-players" class="wgb-panel eg-sec" hidden></section>
      </div>
      <div class="eg-rail">
        <section id="eg-line" class="wgb-panel eg-sec"></section>
        <section id="eg-build" class="wgb-panel eg-sec" hidden></section>
        <section id="eg-spot" class="wgb-panel eg-sec"></section>
        <section id="eg-more" class="wgb-panel eg-sec">
          <h2 class="wgb-panel-h">More on this game <small>Tap a header to open it</small></h2>
          <div id="eg-folds"></div>
        </section>
      </div>
    </div>`;
  const head = document.getElementById("gameHeader");
  head.after(wrap);
  const jump = document.createElement("nav");
  jump.className = "wgb-jump eg-jump no-print";
  jump.setAttribute("aria-label", "Jump to");
  wrap.before(jump);
  const drawJump = () => {
    jump.innerHTML = EG_SECTIONS.filter(([id]) => { const el = document.getElementById(id); return el && !el.hidden; })
      .map(([id, label]) => `<a href="#${id}">${label}</a>`).join("");
  };
  jump.addEventListener("click", e => {
    const el = e.target.closest("a"); if (!el) return;
    e.preventDefault();
    const s = document.getElementById(el.getAttribute("href").slice(1));
    if (s) s.scrollIntoView({ behavior: "smooth", block: "start" });
    jump.querySelectorAll("a").forEach(x => x.toggleAttribute("aria-current", x === el));
  });

  egFolds();
  const draw = (id, fn) => { const el = document.getElementById(id); try { fn(el); } catch (e) { el.hidden = true; } };
  draw("eg-quick", el => egQuick(el, g, a, h));
  draw("eg-ff", el => egFF(el, g, a, h));
  draw("eg-form", el => egForm(el, g, a, h));
  draw("eg-line", el => egLine(el, g, a, h));
  draw("eg-spot", el => egSpot(el, g, a, h));
  drawJump();
  await board;
  draw("eg-win", el => egWin(el, g));
  draw("eg-line", el => egLine(el, g, a, h));
  draw("eg-spot", el => egSpot(el, g, a, h));
  draw("eg-build", el => egBuild(el, g, a, h));
  if (EG_LG.players) draw("eg-players", el => egPlayers(el, g, a, h));
  drawJump();
}
// Called again when live.js brings a new line or score.
function egRefresh(g) {
  if (!document.getElementById("eg-quick")) return;
  const a = team(g.away), h = team(g.home);
  try { egQuick(document.getElementById("eg-quick"), g, a, h); } catch (e) { /* keep the last one */ }
  try { egLine(document.getElementById("eg-line"), g, a, h); } catch (e) { /* keep the last one */ }
  try { egWin(document.getElementById("eg-win"), g); } catch (e) { /* keep the last one */ }
}

// The breakdown's tables, Head to head and the team cards stay in the page (they print) and fold
// behind headers on screen (edge.css, .eg-shut).
function egFolds() {
  const host = document.getElementById("eg-folds");
  const items = [
    ["edges", "Head to head", "Every stat side by side, with ranks"],
    ["breakdown", "Luck check, season series and the full tables", "Expected record, close games, three-point luck, Four Factors tables"],
    ["teamCards", "Full team stats", "Both teams, offense, defense and players"],
  ];
  host.innerHTML = items.map(([id, label, sub]) => `<button type="button" class="eg-fold" aria-expanded="false" aria-controls="${id}"><span>${label}</span><small>${sub}</small></button>`).join("");
  items.forEach(([id]) => { const s = document.getElementById(id); if (s) s.classList.add("eg-shut"); });
  host.addEventListener("click", e => {
    const b = e.target.closest(".eg-fold"); if (!b) return;
    const s = document.getElementById(b.getAttribute("aria-controls"));
    const open = b.getAttribute("aria-expanded") !== "true";
    b.setAttribute("aria-expanded", open);
    if (s) { s.classList.toggle("eg-shut", !open); if (open) s.scrollIntoView({ behavior: "smooth", block: "start" }); }
  });
}

// The win chance under the header, before tip-off.
function egWin(el, g) {
  const L = liveFor(g), b = boardGame(g);
  const started = isFinal(g) || (L && (L.state === "in" || L.state === "post"));
  el.innerHTML = !started && b && b.win_prob != null ? `<div class="wgb-panel eg-winp">${egSplit(g, b.win_prob)}<p class="eg-note">The value board's chance for each team, with injuries and rest in. It has not beaten the closing line yet.</p></div>` : "";
}

function egQuick(el, g, a, h) {
  const html = quickRead(g, a, h, ratingsLine(g), marketLine(g));
  const items = html.match(/<li>[\s\S]*?<\/li>/g) || [];
  el.innerHTML = `<h2 class="wgb-panel-h">The game in plain English</h2><ul class="eg-notes">${items.join("")}</ul>`;
}

// Four Factors: each offense's expected number in this matchup against the league, as a bar.
let EG_FF_SIDE = "away";
function egFF(el, g, a, h) {
  const [ca, ch] = egPair(g.away, g.home);
  const draw = () => {
    const o = EG_FF_SIDE === "away" ? a : h, d = o === a ? h : a;
    const co = o === a ? ca : ch, cd = o === a ? ch : ca;
    const rows = factorRows(o, d);
    const R = 2.5, x = v => Math.max(2, Math.min(98, 50 + 48 * v / R));
    el.querySelector(".eg-ff-body").innerHTML = `<div class="eg-ffkey"><span>← ${escapeHtml(d.abbr)} defense</span><span>league</span><span>${escapeHtml(o.abbr)} offense →</span></div>`
      + rows.map(r => {
        const px = x(r.edge), col = r.edge >= 0 ? co : cd;
        return `<div class="eg-ffrow"><div class="nm"><b>${r.label.replace(/\s*<span[\s\S]*$/, "")}</b><small>${(r.label.match(/<span[^>]*>([^<]*)<\/span>/) || ["", ""])[1]}</small></div>
          <div class="eg-fftr"><span class="lg" style="left:50%"></span><span class="sp" style="left:${Math.min(50, px)}%;width:${Math.abs(px - 50)}%;background:${col}"></span><span class="pt" style="left:${px}%;background:${col}"></span></div>
          <div class="v">${r.exp.toFixed(1)}<small>lg ${r.lg.toFixed(1)}</small></div></div>`;
      }).join("")
      + `<p class="eg-note">${escapeHtml(o.abbr)} ${rows[0].offV.toFixed(1)} eFG% on offense, ${escapeHtml(d.abbr)} allows ${rows[0].defV.toFixed(1)}. Shooting matters most (40%), then turnovers (25%), offensive rebounds (20%) and free throws (15%).</p>`;
  };
  el.innerHTML = `<h2 class="wgb-panel-h">Where the game is decided <small>Four Factors</small></h2>
    <p class="eg-note eg-lead">Each offense's expected number in this matchup (its own plus what the other defense allows, less the league average), against the league. Longer toward a team is better for it.</p>
    <div class="wgb-seg eg-seg" role="group" aria-label="Which offense">
      <button type="button" data-s="away" aria-pressed="${EG_FF_SIDE === "away"}">${escapeHtml(a.short || a.abbr)} with the ball</button>
      <button type="button" data-s="home" aria-pressed="${EG_FF_SIDE === "home"}">${escapeHtml(h.short || h.abbr)} with the ball</button>
    </div><div class="eg-ff-body"></div>`;
  el.querySelector(".eg-seg").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    EG_FF_SIDE = b.dataset.s;
    el.querySelectorAll(".eg-seg button").forEach(x => x.setAttribute("aria-pressed", x === b));
    draw();
  });
  draw();
}

// Recent form: the last 10 final margins, as bars above and below zero.
function egForm(el, g, a, h) {
  const [ca, ch] = egPair(g.away, g.home);
  const row = (t, c) => {
    const gs = (t.games || []).filter(e => e.date < g.date).slice(-10);
    if (!gs.length) return "";
    const ms = gs.map(e => e.pts - e.oppPts), mx = Math.max(20, ...ms.map(Math.abs));
    const avg = ms.reduce((s, v) => s + v, 0) / ms.length;
    return `<div class="eg-fr">${egChip(t.abbr, "sm")}<div class="eg-bars" role="img" aria-label="${escapeHtml(t.abbr)} last ${gs.length} games: ${escapeHtml(gs.map(e => e.res).join(", "))}">${gs.map((e, i) => {
      const m = ms[i], ht = Math.max(4, Math.min(100, 100 * Math.abs(m) / mx));
      return `<span title="${escapeHtml(fmtDay(e.date, { month: "short", day: "numeric" }))} ${e.at ? "at" : "vs"} ${escapeHtml(e.opp)}: ${escapeHtml(e.res)}">${m >= 0 ? `<i style="height:${ht}%;background:${c}"></i><i></i>` : `<i></i><i class="dn" style="height:${ht}%"></i>`}</span>`;
    }).join("")}</div><div class="v">${sgn(avg)}<small>avg margin</small></div></div>`;
  };
  el.innerHTML = `<h2 class="wgb-panel-h">Recent form <small>last 10 games, final margin</small></h2>
    <div class="eg-formg">${row(a, ca)}${row(h, ch)}</div>
    <p class="eg-note">Recent form matters most when something real changed, like a player back or out. Otherwise a hot or cold week is mostly noise, and season ratings predict better.</p>`;
}

// Players tonight: the value board's projection against each player's season average.
let EG_PL_SIDE = "home";
// The players with a Matchup grades page tonight (regulars, 18+ projected minutes), by id.
let EG_GRADE_IDS = null;
function egGradeIds() {
  if (!EG_LG.grades) return Promise.resolve(new Set());
  return EG_GRADE_IDS || (EG_GRADE_IDS = fetch(EG_LG.grades, { cache: "no-cache" })
    .then(r => r.ok ? r.json() : { players: [] })
    .then(d => new Set((d.players || []).map(p => String(p.id))))
    .catch(() => new Set()));
}
function egPlayers(el, g, a, h) {
  const b = boardGame(g);
  if (!b || !b.players || !(b.players.away || []).length && !(b.players.home || []).length) { el.hidden = true; return; }
  const MX = { points: 40, rebounds: 14, assists: 12 }, NM = { points: "Points", rebounds: "Rebounds", assists: "Assists" };
  let ids = new Set();
  const name = p => ids.has(String(p.id)) && EG_LG.gradePage
    ? `<a class="eg-pl-link" href="${EG_LG.gradePage(p.id)}" title="Open ${escapeHtml(p.name)}'s matchup grades">${escapeHtml(p.name)} <span aria-hidden="true">›</span></a>`
    : `<b>${escapeHtml(p.name)}</b>`;
  const draw = () => {
    const ps = (b.players[EG_PL_SIDE] || []).slice(0, 8);
    const out = egOutSide(b, EG_PL_SIDE);
    el.querySelector(".eg-pl-body").innerHTML = `<div class="eg-pl">${ps.map(p => `<div class="r"><div class="who">${name(p)}</div><div class="min">${Number(p.minutes).toFixed(0)}<small>min</small></div>
      <div class="st">${["points", "rebounds", "assists"].map(k => {
        const pr = p[k], av = p.avg ? p.avg[k] : null;
        if (pr == null) return "<div></div>";
        const x = v => Math.min(100, 100 * v / MX[k]), dn = av != null && pr < av;
        return `<div><div class="k"><span>${NM[k]}</span><b>${pr.toFixed(1)}</b></div><div class="tr3">${av != null ? `<span class="s${dn ? " dn" : ""}" style="left:${Math.min(x(pr), x(av))}%;width:${Math.abs(x(pr) - x(av))}%"></span>` : ""}<span class="p${dn ? " dn" : ""}" style="left:${x(pr)}%"></span>${av != null ? `<span class="a" style="left:${x(av)}%" title="Season ${av.toFixed(1)}"></span>` : ""}</div></div>`;
      }).join("")}</div></div>`).join("")}</div>
      <p class="eg-note">The value board's projections for tonight, injury report included (${out.length ? `${out.map(escapeHtml).join(", ")} out` : "nobody listed out"}).</p>`;
  };
  el.hidden = false;
  el.innerHTML = `<h2 class="wgb-panel-h">Players tonight <small>projection against season average</small></h2>
    <div class="wgb-seg eg-seg" role="group" aria-label="Team">
      <button type="button" data-s="away" aria-pressed="${EG_PL_SIDE === "away"}">${escapeHtml(a.short || a.abbr)}</button>
      <button type="button" data-s="home" aria-pressed="${EG_PL_SIDE === "home"}">${escapeHtml(h.short || h.abbr)}</button>
    </div>
    <div class="eg-pkey"><span><i></i>Season average</span><span><i class="a"></i>Projection above it</span><span><i class="b"></i>Below it</span></div>
    <div class="eg-pl-body"></div>`;
  el.querySelector(".eg-seg").addEventListener("click", e => {
    const x = e.target.closest("button"); if (!x) return;
    EG_PL_SIDE = x.dataset.s;
    el.querySelectorAll(".eg-seg button").forEach(y => y.setAttribute("aria-pressed", y === x));
    draw();
  });
  draw();
  egGradeIds().then(set => { ids = set; if (set.size) draw(); });
}

// The line three ways: the season ratings, the market, and the value board's model.
function egLine(el, g, a, h) {
  const r = ratingsLine(g), m = marketLine(g), b = boardGame(g), model = egModel(b);
  const lines = [
    { k: "rt", t: "Ratings", v: +r.homeMargin.toFixed(1) },
    { k: "mk", t: "Market", v: m && m.homeMargin != null ? m.homeMargin : null },
    { k: "md", t: "Model", v: model != null ? +Number(model).toFixed(1) : null },
  ];
  const big = Math.max(6, ...lines.filter(l => l.v != null).map(l => Math.ceil(Math.abs(l.v) + 1)));
  const x = v => 50 + 48 * v / big;
  // "Model total" is the board's projection (the market total); the raw model total only where EG_LG allows it
  const total = b ? (b.mkt_total != null && b.projection_total != null ? b.projection_total : EG_LG.rawModelTotal && b.total != null ? Number(b.total).toFixed(1) : null) : null;
  el.innerHTML = `<h2 class="wgb-panel-h">The line, three ways</h2>
    <div class="eg-lkey"><span><i class="rt"></i>Ratings</span><span><i class="mk"></i>Market</span>${model != null ? `<span><i class="md"></i>Model</span>` : ""}</div>
    <div class="eg-ltrack" aria-hidden="true"><span class="z" style="left:50%"></span>
      ${lines.filter(l => l.v != null).map(l => `<span class="m ${l.k}" style="left:${x(l.v)}%"></span>`).join("")}
      <span class="t" style="left:4%">${escapeHtml(g.away)} by ${big}</span><span class="t" style="left:50%">Even</span><span class="t" style="left:96%">${escapeHtml(g.home)} by ${big}</span></div>
    <div class="eg-lnums">${lines.map(l => `<div><span>${l.t}</span><b>${l.v == null ? "–" : escapeHtml(spreadLabel(g, l.v))}</b></div>`).join("")}</div>
    <div class="eg-lnums"><div><span>Ratings total</span><b>${r.total.toFixed(1)}</b></div><div><span>Market total</span><b>${m && m.total != null ? m.total : "–"}</b></div><div><span>Model total</span><b>${total != null ? total : "–"}</b></div></div>
    <p class="eg-note">Closing lines are the best public forecast there is. The model has not beaten them yet, so a gap is a question, not a bet.${b ? ` <a href="${LG.boardGame}${encodeURIComponent(g.id)}">Full model breakdown</a>.` : ""}</p>`;
}

// What moves the model: the value board's build of its line, one bar per piece.
function egBuild(el, g, a, h) {
  const b = boardGame(g), parts = b && b.build && b.build.margin;
  if (!parts || !parts.length) { el.hidden = true; return; }
  const [ca, ch] = egPair(g.away, g.home);
  const mx = Math.max(0.5, ...parts.map(p => Math.abs(p.pts)));
  const sum = parts.reduce((s, p) => s + p.pts, 0);
  const model = egModel(b);
  el.hidden = false;
  el.innerHTML = `<h2 class="wgb-panel-h">What moves the model <small>points on the spread</small></h2>
    <div class="eg-build"><div class="head"><span>${escapeHtml(g.away)}</span><span>${escapeHtml(g.home)}</span></div>
    ${parts.map(p => `<div class="r"><span>${escapeHtml(String(p.label).replace(/ \(.*\)$/, ""))}</span><span class="tr2"><i style="${p.pts >= 0 ? "left:50%" : "right:50%"};width:${(50 * Math.abs(p.pts) / mx).toFixed(1)}%;background:${p.pts >= 0 ? ch : ca}"></i></span><b>${sgn(p.pts)}</b></div>`).join("")}
    <div class="r sum"><span>Model, before leaning on the market</span><span></span><b>${sgn(sum)}</b></div></div>
    <p class="eg-note">Positive numbers favor ${escapeHtml(g.home)}.${model != null ? ` The board then leans on the market for its line of ${escapeHtml(spreadLabel(g, +Number(model).toFixed(1)))}.` : ""}</p>`;
}

// Schedule and injuries, one line per team (the breakdown's schedule spot, shortened).
function egSpot(el, g, a, h) {
  const b = boardGame(g);
  const line = (t, side) => {
    const s = spotFor(t, g, side), bits = [], more = [];
    bits.push(s.rest == null ? "First game" : s.rest === 0 ? "Back-to-back" : `${s.rest} day${s.rest === 1 ? "" : "s"} off`);
    if (s.tripKind === "road" && s.trip >= 2) bits.push(`game ${s.trip} of a road trip`);
    if (s.tripKind === "home" && s.trip >= 2) bits.push(`game ${s.trip} of a home stand`);
    if (s.tripKind === "home" && s.trip === 1 && s.last && s.last.at) bits.push("first game home after a road game");
    if (s.last) {
      const mg = s.last.pts - s.last.oppPts;
      more.push(`Last game: ${mg > 0 ? "beat" : "lost to"} ${escapeHtml(s.last.opp)} by ${Math.abs(mg)}${s.last.ot ? " in overtime" : ""}`);
    }
    if (s.next) {
      const nOpp = s.next.away === t.abbr ? s.next.home : s.next.away, nt = team(nOpp);
      more.push(`next: ${s.next.away === t.abbr ? "at" : "vs"} ${escapeHtml(nt ? nt.short || nt.abbr : nOpp)} ${escapeHtml(fmtDay(s.next.date, { weekday: "short" }))}`);
    }
    if (b) { const o = egOutSide(b, side); more.push(o.length ? `out: ${o.map(escapeHtml).join(", ")}` : "nobody listed out"); }
    return `<div class="r">${egChip(t.abbr, "sm")}<div>${bits.join(", ")}<small>${more.join(" · ")}</small></div></div>`;
  };
  el.innerHTML = `<h2 class="wgb-panel-h">Schedule and injuries</h2>
    <div class="eg-spot">${line(a, "away")}${line(h, "home")}</div>
    <p class="eg-note">Books know the schedule too: lines usually move 1 to 3 points for a back-to-back, so treat rest as context.</p>`;
}
