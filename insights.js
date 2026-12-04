// Game Breakdown: the beginner's read of one matchup, built from data.json in the browser.
// The same file runs on the NBA and college sites; only LG below differs between them.
// Sections: the game in plain English, ratings line vs the market, where the game is decided
// (Four Factors), luck and regression, recent form, schedule spot, season series, injuries.
const LG = {
  name: "NBA",
  minutes: 48,
  marginSD: 13,        // spread of final margins around the closing line (site backtest: MAE 10.5)
  pyExp: 14,           // Pythagorean exponent for basketball (Morey 13.91)
  close: 5,            // a "close game": decided by this many points or fewer, or overtime
  luckWins: 2,         // flag a record this many wins off its scoring margin
  feed: "/bb-value-board/docs/feed/nba.json",
  boardGame: "/bb-value-board/docs/nba/game.html?game=",
  college: false,
  // the model's raw total is not shown (bb-value-board decision 0.4, Dec 3, 2026): "Model total" is
  // the board's projection, which is the market total, and is blank when no total is posted
  rawModelTotal: false,
};

/* ---------------- small helpers ---------------- */

function normCdf(z) {
  // Abramowitz-Stegun 7.1.26
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z / 2);
  return z >= 0 ? (1 + y) / 2 : (1 - y) / 2;
}
const winProb = homeMargin => normCdf(homeMargin / LG.marginSD);
const pct0 = p => Math.round(p * 100) + "%";
function daysBetween(a, b) { return Math.round((Date.parse(b) - Date.parse(a)) / 86400000); }
function mean(v) { return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; }
function sd(v) { const m = mean(v); return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, v.length - 1)) || 1; }
function lgMean(get) { return mean(DATA.teamList.map(get).filter(x => typeof x === "number")); }
function lgSd(get) { return sd(DATA.teamList.map(get).filter(x => typeof x === "number")); }
function tcName(t) { return `<b class="tc" style="${teamVars(t.abbr)}">${escapeHtml(t.short || t.abbr)}</b>`; }
function tcAbbr(t) { return `<b class="tc" style="${teamVars(t.abbr)}">${escapeHtml(t.abbr)}</b>`; }
function ptsWord(v) { const a = Math.abs(v); return `${a.toFixed(1)} point${a.toFixed(1) === "1.0" ? "" : "s"}`; }
function hca(g) { return g.neutral ? 0 : DATA.league.homeCourt; }
// Games that count for the ratings (college: Division I opponents only).
function ratedGames(t) { return (t.games || []).filter(e => e.d1 !== 0); }

/* ---------------- the numbers ---------------- */

// Ratings line: each offense against the other defense at the game's expected pace.
function ratingsLine(g) {
  const a = team(g.away), h = team(g.home);
  const lg = DATA.league;
  const pace = a.pace * h.pace / lg.pace;
  const site = hca(g);
  const awayPts = pace * (a.offense.adjOrtg + h.defense.adjDrtg - lg.ortg) / 100 - site / 2;
  const homePts = pace * (h.offense.adjOrtg + a.defense.adjDrtg - lg.ortg) / 100 + site / 2;
  return { pace, awayPts, homePts, homeMargin: homePts - awayPts, total: awayPts + homePts, neutralMargin: homePts - awayPts - site };
}
// Market line from the page's current spread: points the home team is favored by.
function marketLine(g) {
  const ln = lineFor(g);
  if (!ln) return null;
  const homeMargin = ln.pick ? 0 : ln.fav === "home" ? ln.spread : ln.fav === "away" ? -ln.spread : null;
  return { homeMargin, total: ln.total };
}

// Pythagorean record, close games and three-point luck.
const _luck = {}, _form = {};
function luckFor(t) { return _luck[t.abbr] || (_luck[t.abbr] = luckCalc(t)); }
function formFor(t) { return _form[t.abbr] || (_form[t.abbr] = formCalc(t)); }
function luckCalc(t) {
  const gs = ratedGames(t);
  const all = t.games || [];
  const pf = gs.reduce((s, e) => s + e.pts, 0), pa = gs.reduce((s, e) => s + e.oppPts, 0);
  const n = gs.length;
  const py = n && pf + pa ? pf ** LG.pyExp / (pf ** LG.pyExp + pa ** LG.pyExp) : null;
  const w = gs.filter(e => e.pts > e.oppPts).length;
  const expW = py != null ? py * n : null;
  const close = all.filter(e => e.ot || Math.abs(e.pts - e.oppPts) <= LG.close);
  const cw = close.filter(e => e.pts > e.oppPts).length;
  const lg3 = lgMean(x => x.offense.threePct);
  return {
    n, w, expW, diff: expW != null ? w - expW : null,
    closeW: cw, closeL: close.length - cw,
    own3: t.offense.threePct - lg3, opp3: t.defense.threePct - lg3, lg3,
  };
}

// Game rating: the margin adjusted for the opponent's strength and the site.
function gameRatings(t) {
  return ratedGames(t).map(e => {
    const opp = DATA.teams[e.opp];
    if (!opp) return null;
    const site = e.n ? 0 : e.at ? DATA.league.homeCourt : -DATA.league.homeCourt;
    return { date: e.date, opp: e.opp, at: e.at, n: e.n, margin: e.pts - e.oppPts, rating: e.pts - e.oppPts + opp.record.srs + site };
  }).filter(Boolean);
}
function formCalc(t) {
  const gr = gameRatings(t);
  const last = k => gr.length >= k ? mean(gr.slice(-k).map(x => x.rating)) : null;
  return { all: mean(gr.map(x => x.rating)), l5: last(5), l10: last(10), list: gr.slice(-10), n: gr.length };
}

// Schedule: games in the last few days, the road trip or home stand, last result, next game.
function spotFor(t, g, side) {
  const before = (t.games || []).filter(e => e.date < g.date);
  const inLast = d => before.filter(e => daysBetween(e.date, g.date) <= d).length;
  const awayNow = side === "away" && !g.neutral;
  let trip = 0;
  if (awayNow || (side === "home" && !g.neutral)) {
    const want = awayNow ? 1 : 0;
    for (let i = before.length - 1; i >= 0 && before[i].at === want && !before[i].n; i--) trip++;
    trip += 1;
  }
  const last = before[before.length - 1] || null;
  const next = (DATA.games || []).filter(x => x.date > g.date && (x.away === t.abbr || x.home === t.abbr))
    .sort((a, b) => a.date.localeCompare(b.date))[0] || null;
  return {
    rest: g[side + "Rest"], g4: inLast(3) + 1, g7: g[side + "G7"],
    tripKind: g.neutral ? null : awayNow ? "road" : "home", trip,
    last, next,
  };
}

function seasonSeries(a, h) {
  return (a.games || []).filter(e => e.opp === h.abbr);
}

/* ---------------- render ---------------- */

let BOARD = null;   // the value board's feed for this league, when it loads

async function loadBoard() {
  try {
    const res = await fetch(LG.feed, { cache: "no-store" });
    if (!res.ok) return null;
    BOARD = await res.json();
  } catch (e) { BOARD = null; }
  return BOARD;
}
function boardGame(g) { return BOARD && (BOARD.games || []).find(x => String(x.id) === String(g.id)) || null; }

function renderBreakdown(g) {
  const a = team(g.away), h = team(g.home);
  if (!a || !h) return "";
  const r = ratingsLine(g), m = marketLine(g);
  return `
  <h3 class="section-title">Game breakdown</h3>
  <p class="bk-intro">Everything below is worked out from the season's numbers. New to this? <a href="how-to-read.html">How to Read Matchups</a> explains each piece and what research says matters.</p>
  <div class="bk-grid">
    ${quickRead(g, a, h, r, m)}
    ${linePanel(g, a, h, r, m)}
  </div>
  ${factorsPanel(a, h)}
  <div class="bk-grid">
    ${luckPanel(a, h)}
    ${formPanel(a, h)}
  </div>
  <div class="bk-grid">
    ${spotPanel(g, a, h)}
    ${seriesPanel(g, a, h)}
  </div>
  <div id="bkBoard"></div>`;
}

function quickRead(g, a, h, r, m) {
  const bits = [];
  const better = r.neutralMargin >= 0 ? h : a, worse = better === h ? a : h;
  bits.push(`On a neutral floor the season ratings make ${tcName(better)} about <b>${ptsWord(r.neutralMargin)}</b> better than ${tcName(worse)}${g.neutral ? "" : `; with home court (${dispNum(DATA.league.homeCourt)}) the ratings line is <b>${escapeHtml(spreadLabel(g, +r.homeMargin.toFixed(1)))}</b>`}.`);
  if (m && m.homeMargin != null) {
    const gap = r.homeMargin - m.homeMargin;
    const fav = m.homeMargin >= 0 ? h : a;
    if (Math.abs(gap) < 2) bits.push(`The market (${escapeHtml(spreadText(g))}) agrees with the ratings within ${ptsWord(Math.abs(gap))}. ${tcName(fav)} win about <b>${pct0(fav === h ? winProb(m.homeMargin) : 1 - winProb(m.homeMargin))}</b> of the time at this spread.`);
    else {
      const likes = gap > 0 ? h : a;
      bits.push(`The ratings like ${tcName(likes)} <b>${ptsWord(gap)}</b> more than the market (${escapeHtml(spreadText(g))}) does. A gap that size usually means the market knows something the season averages don't: injuries, rest, or a team that has changed. Find the reason before treating it as value.`);
    }
  }
  const lgPace = DATA.league.pace;
  const paceWord = r.pace > lgPace + 1.5 ? "faster than" : r.pace < lgPace - 1.5 ? "slower than" : "about";
  bits.push(`Expect about <b>${r.pace.toFixed(0)} possessions</b> each, ${paceWord} the league average (${lgPace}). The ratings total is <b>${r.total.toFixed(1)}</b>${m && m.total != null ? ` against a market total of ${m.total}` : ""}.`);
  // biggest Four Factors edges, one per offense
  for (const [o, d] of [[a, h], [h, a]]) {
    const top = factorRows(o, d).sort((x, y) => Math.abs(y.edge) - Math.abs(x.edge))[0];
    if (top && Math.abs(top.edge) >= 0.6) {
      const who = top.edge > 0 ? `the ${tcName(o)} offense` : `the ${tcName(d)} defense`;
      bits.push(`Biggest edge when ${tcName(o)} has the ball: <b>${escapeHtml(top.plain)}</b>, which favors ${who} (expected ${top.exp.toFixed(1)} vs league ${top.lg.toFixed(1)}).`);
    }
  }
  // rest
  const ra = g.awayRest, rh = g.homeRest;
  if (ra === 0 || rh === 0) {
    const b2b = [ra === 0 ? a : null, rh === 0 ? h : null].filter(Boolean);
    bits.push(`${b2b.map(tcName).join(" and ")} ${b2b.length > 1 ? "are both" : "is"} on the second night of a back-to-back. Tired teams tend to fade late, and the market prices most of this in, usually 1 to 3 points.`);
  } else if (ra != null && rh != null && Math.abs(ra - rh) >= 2) {
    bits.push(`${tcName(ra > rh ? a : h)} come in with more rest (${ra > rh ? ra : rh} days off vs ${ra > rh ? rh : ra}).`);
  }
  // luck
  for (const t of [a, h]) {
    const L = luckFor(t);
    if (L.diff != null && Math.abs(L.diff) >= LG.luckWins) {
      bits.push(`The ${tcName(t)} record is about <b>${Math.abs(L.diff).toFixed(1)} wins ${L.diff > 0 ? "better" : "worse"}</b> than its scoring margin suggests (${L.closeW}-${L.closeL} in close games). Records like that tend to drift back toward the margin, so the team may be ${L.diff > 0 ? "a bit overrated" : "a bit underrated"} by its record.`);
    }
    if (L.opp3 <= -2.0) bits.push(`Opponents have shot only ${t.defense.threePct.toFixed(1)}% from three against ${tcName(t)} (league ${L.lg3.toFixed(1)}%). Research finds defenses control little of that number, so the ${tcName(t)} defense may be a little worse than it looks.`);
    else if (L.opp3 >= 2.0) bits.push(`Opponents have shot ${t.defense.threePct.toFixed(1)}% from three against ${tcName(t)} (league ${L.lg3.toFixed(1)}%). Much of that is likely bad luck, so the ${tcName(t)} defense may be a little better than it looks.`);
  }
  // form
  for (const t of [a, h]) {
    const f = formFor(t);
    if (f.l5 != null && f.all != null && Math.abs(f.l5 - f.all) >= (LG.college ? 7 : 5)) {
      bits.push(`${tcName(t)} have played <b>${ptsWord(f.l5 - f.all)} ${f.l5 > f.all ? "better" : "worse"}</b> over their last 5 games than their season average, adjusted for opponents. Five games is a small sample, but check for a lineup change.`);
    }
  }
  const few = Math.min(ratedGames(a).length, ratedGames(h).length);
  if (few < 10) bits.push(`Early season: ${few < 6 ? "one team has" : "these teams have"} only ${few} games against rated opponents, so every number here can still move a lot.`);
  return `<div class="bk-panel bk-quick">
    <h4>The game in plain English</h4>
    <ul>${bits.map(b => `<li>${b}</li>`).join("")}</ul>
  </div>`;
}

function linePanel(g, a, h, r, m) {
  const row = (label, away, home, note) => `<tr><td class="lbl">${label}</td><td class="num">${away}</td><td class="num">${home}</td>${note != null ? `<td class="bk-note">${note}</td>` : "<td></td>"}</tr>`;
  const it = impliedTotals(g);
  const rWin = winProb(r.homeMargin);
  const mWin = m && m.homeMargin != null ? winProb(m.homeMargin) : null;
  const ml = p => p >= 0.5 ? dispNum(-Math.round(100 * p / (1 - p))) : "+" + Math.round(100 * (1 - p) / p);
  return `<div class="bk-panel">
    <h4>Ratings line vs the market</h4>
    <div class="pace-scroll"><table class="bk-table">
      <thead><tr><th></th><th class="num">${escapeHtml(a.abbr)}</th><th class="num">${escapeHtml(h.abbr)}</th><th></th></tr></thead>
      <tbody>
        ${row("Ratings score", r.awayPts.toFixed(1), r.homePts.toFixed(1), `${r.pace.toFixed(1)} possessions`)}
        ${it ? row("Market implied score", it.away, it.home, `total ${m.total}`) : ""}
        ${row("Win chance, ratings", pct0(1 - rWin), pct0(rWin), "")}
        ${mWin != null ? row("Win chance, market spread", pct0(1 - mWin), pct0(mWin), `fair moneyline ${escapeHtml(h.abbr)} ${ml(mWin)}`) : ""}
      </tbody>
    </table></div>
    <p class="bet-note">The ratings score plays each offense against the other defense (adjusted points per 100 possessions) at the pace both teams usually play, then adds home court. Win chance turns a spread into a probability: final margins land within about ${LG.marginSD} points of the closing spread two times in three. Closing lines are the best public forecast there is; this site's own model has not beaten them yet, so treat a gap as a question, not a bet.</p>
  </div>`;
}

const FACTORS = [
  // label, plain words, offense getter, defense getter (what the defense allows), lower-is-better for the offense?, Oliver weight
  ["Shooting <span class=\"th-note\">eFG%</span>", "shooting", t => t.offense.efg, t => t.defense.efg, false, 0.40],
  ["Turnovers <span class=\"th-note\">TOV%</span>", "turnovers", t => t.offense.tovPct, t => t.defense.tovPct, true, 0.25],
  ["Off. rebounds <span class=\"th-note\">ORB%</span>", "offensive rebounding", t => t.offense.orbPct, t => 100 - t.defense.drbPct, false, 0.20],
  ["Free throws <span class=\"th-note\">FT rate</span>", "getting to the line", t => t.offense.ftr, t => t.defense.ftr, false, 0.15],
  ["Three-point rate", "volume of threes", t => t.offense.threeRate, t => t.defense.threeRate, null, 0],
];
// Expected number when this offense meets this defense: offense + defense − league.
function factorRows(o, d) {
  return FACTORS.filter(f => f[5] > 0).map(([label, plain, og, dg, low, w]) => {
    const lg = lgMean(og);
    const exp = og(o) + dg(d) - lg;
    const s = lgSd(og);
    const edge = (low ? -1 : 1) * (exp - lg) / s;   // in league standard deviations, + favors the offense
    return { label, plain, exp, lg, edge, w, offV: og(o), defV: dg(d) };
  });
}
function factorsPanel(a, h) {
  const side = (o, d) => {
    const rows = factorRows(o, d);
    const score = rows.reduce((s, x) => s + x.edge * x.w, 0);
    const three = FACTORS[4];
    const tr = three[2](o) + three[3](d) - lgMean(three[2]);
    return `<div class="bk-sub">
      <h5>${tcName(o)} offense vs ${tcName(d)} defense</h5>
      <table class="bk-table bk-factors">
        <thead><tr><th>Factor <span class="th-note">weight</span></th><th class="num">${escapeHtml(o.abbr)}</th><th class="num">${escapeHtml(d.abbr)} allows</th><th class="num">Expected</th><th class="num">Lg avg</th><th>Edge</th></tr></thead>
        <tbody>${rows.map(x => {
          const fav = Math.abs(x.edge) < 0.25 ? `<span class="even">Even</span>` : x.edge > 0 ? tcAbbr(o) : tcAbbr(d);
          const strong = Math.abs(x.edge) >= 1 ? " bk-strong" : "";
          return `<tr><td>${x.label} <span class="bk-w">${Math.round(x.w * 100)}%</span></td><td class="num">${x.offV.toFixed(1)}</td><td class="num">${x.defV.toFixed(1)}</td><td class="num${strong}"><b>${x.exp.toFixed(1)}</b></td><td class="num">${x.lg.toFixed(1)}</td><td>${fav}</td></tr>`;
        }).join("")}
        <tr class="bk-sumrow"><td>Weighted edge</td><td colspan="4" class="num"><b>${sgn(score, 2)}</b> <span class="th-note">in league SDs; plus favors the offense</span></td><td>${Math.abs(score) < 0.1 ? `<span class="even">Even</span>` : score > 0 ? tcAbbr(o) : tcAbbr(d)}</td></tr>
        </tbody>
      </table>
      <p class="bet-note">Share of shots that are threes in this matchup: about ${tr.toFixed(1)}% (league ${lgMean(three[2]).toFixed(1)}%). More threes means a wider range of outcomes, which helps the underdog.</p>
    </div>`;
  };
  return `<div class="bk-panel bk-wide">
    <h4>Where the game is decided: the Four Factors</h4>
    <p class="bk-lead">Dean Oliver showed that nearly every possession is won or lost on four things: making shots, not turning it over, grabbing offensive rebounds, and getting to the free-throw line, in about that order of importance (40%, 25%, 20%, 15%). "Expected" is what to expect when this offense meets this defense: the offense's number plus what the defense allows, minus the league average.</p>
    <div class="bk-two">${side(a, h)}${side(h, a)}</div>
  </div>`;
}

function luckPanel(a, h) {
  const row = t => {
    const L = luckFor(t);
    const recFlag = L.diff == null ? "" : L.diff >= LG.luckWins ? `<span class="bk-flag neg">lucky</span>` : L.diff <= -LG.luckWins ? `<span class="bk-flag pos">unlucky</span>` : "";
    const d3 = L.opp3 <= -2 ? `<span class="bk-flag neg">likely to rise</span>` : L.opp3 >= 2 ? `<span class="bk-flag pos">likely to fall</span>` : "";
    const o3 = L.own3 >= 2.5 ? `<span class="bk-flag neg">hot</span>` : L.own3 <= -2.5 ? `<span class="bk-flag pos">cold</span>` : "";
    return `<tr>
      <td><span class="pace-team">${slabHtml(t.abbr, t.abbr)}</span></td>
      <td class="num">${L.w}-${L.n - L.w}</td>
      <td class="num">${L.expW != null ? `${L.expW.toFixed(1)}-${(L.n - L.expW).toFixed(1)}` : "—"} ${recFlag}</td>
      <td class="num">${L.closeW}-${L.closeL}</td>
      <td class="num">${t.offense.threePct.toFixed(1)} ${o3}</td>
      <td class="num">${t.defense.threePct.toFixed(1)} ${d3}</td>
    </tr>`;
  };
  return `<div class="bk-panel">
    <h4>Luck check</h4>
    <div class="pace-scroll"><table class="bk-table">
      <thead><tr><th>Team</th><th class="num">W-L${LG.college ? " (D-I)" : ""}</th><th class="num">Expected W-L</th><th class="num">Close games</th><th class="num">3P%</th><th class="num">Opp 3P%</th></tr></thead>
      <tbody>${row(a)}${row(h)}</tbody>
    </table></div>
    <p class="bet-note"><b>Expected W-L</b> is the record a team "should" have from its points scored and allowed (the Pythagorean formula, exponent ${LG.pyExp}). Teams that win more close games (${LG.close} points or fewer, or overtime) than their margin suggests usually stop doing so: in one study, NBA teams with 8+ wins and a 60%+ record in games decided by 3 points or fewer went under the next season's win total 66% of the time. <b>Opponent 3P%</b> is mostly luck: KenPom found the best three-point defenses hold opponents only about 3 points of percentage below average, far less than the gap on two-pointers. League 3P% is ${lgMean(x => x.offense.threePct).toFixed(1)}%.</p>
  </div>`;
}

function formPanel(a, h) {
  const spark = (t, f) => {
    if (!f.list.length) return "";
    const W = 200, H = 46, mid = H / 2, max = Math.max(25, ...f.list.map(x => Math.abs(x.rating)));
    const bw = W / 10;
    return `<svg class="bk-spark" viewBox="0 0 ${W} ${H}" role="img" aria-label="Last ${f.list.length} game ratings for ${escapeHtml(t.team)}">
      <line x1="0" y1="${mid}" x2="${W}" y2="${mid}" class="bk-axis"/>
      ${f.list.map((x, i) => {
        const hgt = Math.max(1, Math.abs(x.rating) / max * (mid - 2));
        const y = x.rating >= 0 ? mid - hgt : mid;
        return `<rect x="${i * bw + 2}" y="${y.toFixed(1)}" width="${bw - 4}" height="${hgt.toFixed(1)}" class="${x.rating >= 0 ? "bk-up" : "bk-dn"}"><title>${escapeHtml(fmtDay(x.date, { month: "short", day: "numeric" }))} ${x.n ? "vs" : x.at ? "@" : "vs"} ${escapeHtml(x.opp)}: margin ${sgn(x.margin, 0)}, game rating ${sgn(x.rating)}</title></rect>`;
      }).join("")}
    </svg>`;
  };
  const row = t => {
    const f = formFor(t);
    const cls = v => v == null || f.all == null ? "" : v - f.all >= 3 ? "pos" : v - f.all <= -3 ? "neg" : "";
    return `<tr>
      <td><span class="pace-team">${slabHtml(t.abbr, t.abbr)}</span></td>
      <td class="num"><b>${sgn(f.all)}</b></td>
      <td class="num ${cls(f.l10)}">${f.l10 == null ? "—" : sgn(f.l10)}</td>
      <td class="num ${cls(f.l5)}">${f.l5 == null ? "—" : sgn(f.l5)}</td>
      <td>${spark(t, f)}</td>
    </tr>`;
  };
  return `<div class="bk-panel">
    <h4>Recent form, adjusted for opponents</h4>
    <div class="pace-scroll"><table class="bk-table">
      <thead><tr><th>Team</th><th class="num">Season</th><th class="num">Last 10</th><th class="num">Last 5</th><th>Last 10 games, oldest to newest</th></tr></thead>
      <tbody>${row(a)}${row(h)}</tbody>
    </table></div>
    <p class="bet-note">A <b>game rating</b> is the final margin plus the opponent's rating (SRS), with home court taken out, so beating a good team on the road counts for more than beating a bad one at home. Each bar is one game; hover for the details. Recent form matters most when something real changed (a player back or out, a new starter). Otherwise a hot or cold week is mostly noise, and season ratings predict better.</p>
  </div>`;
}

function spotPanel(g, a, h) {
  const line = (t, side) => {
    const s = spotFor(t, g, side);
    const bits = [];
    bits.push(s.rest == null ? "First game" : s.rest === 0 ? `<span class="bk-flag neg">Back-to-back</span>` : `${s.rest} day${s.rest === 1 ? "" : "s"} off`);
    if (s.g4 >= 3) bits.push(`<span class="bk-flag neg">${s.g4} games in 4 nights</span>`);
    if (s.g7 != null) bits.push(`${s.g7} game${s.g7 === 1 ? "" : "s"} in the last 7 days`);
    if (s.tripKind === "road" && s.trip >= 2) bits.push(`<span class="${s.trip >= 4 ? "bk-flag neg" : ""}">game ${s.trip} of a road trip</span>`);
    if (s.tripKind === "home" && s.trip >= 2) bits.push(`game ${s.trip} of a home stand`);
    if (s.tripKind === "home" && s.trip === 1 && s.last && s.last.at) bits.push(`first game home after a road game`);
    if (s.last) {
      const mg = s.last.pts - s.last.oppPts;
      const opp = s.last.oppName || s.last.opp;
      bits.push(`last game: ${mg > 0 ? "beat" : "lost to"} ${escapeHtml(opp)} by ${Math.abs(mg)}${s.last.ot ? " in overtime" : ""}`);
    }
    if (s.next) {
      const nOpp = s.next.away === t.abbr ? s.next.home : s.next.away;
      const nt = team(nOpp);
      const where = s.next.away === t.abbr ? "at" : "vs";
      const big = nt && nt.adjNet >= lgMean(x => x.adjNet) + lgSd(x => x.adjNet) ? ` <span class="bk-flag">big game next</span>` : "";
      bits.push(`next: ${where} ${escapeHtml(nt ? nt.short || nt.abbr : nOpp)} ${escapeHtml(fmtDay(s.next.date, { weekday: "short" }))}${big}`);
    }
    return `<li><span class="pace-team">${slabHtml(t.abbr, t.abbr)}</span> ${bits.join(" · ")}</li>`;
  };
  const alt = g.altitude ? `<li>Played at about ${g.altitude.toLocaleString()} feet. Thin air tires visitors, which shows most late in games and on the second night of a road trip.</li>` : "";
  return `<div class="bk-panel">
    <h4>Schedule spot</h4>
    <ul class="bk-spot">${line(a, "away")}${line(h, "home")}${alt}</ul>
    <p class="bet-note">Fatigue is real: ESPN found teams in tough schedule spots lost about 63% of the time over ten seasons. But books know it too, and lines usually move 1 to 3 points for a back-to-back. ${LG.college ? "In college, this site tested letdown, lookahead, long road trips and road back-to-backs against the betting line; none added anything the line didn't already have, so treat them as context." : "This site's tests found travel, time zones, altitude and 3-in-4 nights add nothing the line doesn't already have, so treat them as context."}</p>
  </div>`;
}

function seriesPanel(g, a, h) {
  const prev = seasonSeries(a, h).filter(e => e.date < g.date);
  const body = prev.length
    ? `<ul class="bk-spot">${prev.map(e => {
        const w = e.pts > e.oppPts ? a : h;
        return `<li>${escapeHtml(fmtDay(e.date, { month: "short", day: "numeric" }))}: ${tcName(w)} won ${Math.max(e.pts, e.oppPts)}-${Math.min(e.pts, e.oppPts)}${e.ot ? " (OT)" : ""}, ${e.n ? "neutral site" : e.at ? `at ${escapeHtml(h.short || h.abbr)}` : `at ${escapeHtml(a.short || a.abbr)}`}</li>`;
      }).join("")}</ul>`
    : `<p class="bk-none">They haven't played each other yet this season.</p>`;
  return `<div class="bk-panel">
    <h4>Season series</h4>
    ${body}
    <p class="bet-note">One or two earlier meetings say less than the full season of ratings. "Revenge" angles have not held up in testing, but a lopsided earlier game can show a style problem worth checking in the Four Factors above.</p>
  </div>`;
}

// The value board's model and injury news for this game, when its feed loads (same site).
function boardPanel(g) {
  const b = boardGame(g);
  if (!b) return "";
  const a = team(g.away), h = team(g.home);
  const proj = b.projection != null ? b.projection : b.margin;
  const out = (b.players && b.players.out) || {};
  const miss = b.missing || {};
  const names = side => {
    const list = (out[side] && out[side].length ? out[side] : (Array.isArray(miss[side]) ? miss[side] : miss[side + "_names"])) || [];
    return list.length ? list.map(escapeHtml).join(", ") : "nobody listed";
  };
  const spots = (b.spots || []).map(s => `<li>${escapeHtml(s)}</li>`).join("");
  return `<div class="bk-panel bk-wide">
    <h4>Model and injuries <span class="th-note">from the value board</span></h4>
    <div class="bk-chips">
      <div><span class="lbl">Model line</span><b>${escapeHtml(spreadLabel(g, +Number(proj).toFixed(1)) || "—")}</b></div>
      <div><span class="lbl">Model total</span><b>${b.mkt_total != null && b.projection_total != null ? b.projection_total : LG.rawModelTotal && b.total != null ? Number(b.total).toFixed(1) : "—"}</b></div>
      <div><span class="lbl">${escapeHtml(h.abbr)} win chance</span><b>${b.win_prob != null ? pct0(b.win_prob) : "—"}</b></div>
      <div><span class="lbl">${escapeHtml(a.abbr)} out</span><b class="bk-small">${names("away")}</b></div>
      <div><span class="lbl">${escapeHtml(h.abbr)} out</span><b class="bk-small">${names("home")}</b></div>
    </div>
    ${spots ? `<ul class="bk-spot">${spots}</ul>` : ""}
    <p class="bet-note">The model adds injuries, rest and player ratings to the team ratings, then leans on the market. It still does not beat the closing line, so it is a second opinion, not a pick. <a href="${LG.boardGame}${encodeURIComponent(g.id)}">Full model breakdown</a>.</p>
  </div>`;
}
// Draws the breakdown, again only when the line it is built on changes (live.js reloads lines).
let BK_KEY = null;
function drawBreakdown(g) {
  const el = document.getElementById("breakdown");
  const key = spreadText(g) + "|" + heroTotalText(g);
  if (!el || key === BK_KEY) return;
  BK_KEY = key;
  el.innerHTML = renderBreakdown(g);
  const b = document.getElementById("bkBoard");
  if (b) b.innerHTML = boardPanel(g);
}
async function fillBoard(g) {
  await loadBoard();
  const el = document.getElementById("bkBoard");
  if (el) el.innerHTML = boardPanel(g);
}
