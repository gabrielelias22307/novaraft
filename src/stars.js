// Stars page: my total, badges, my latest stars, and the class board.

import { page, esc, html, starText, shortDate, arrow } from "./ui.js";
import { tr } from "./i18n.js";
import { myStarTotal } from "./learn.js";

// Badges unlock at these star totals. Names are in i18n.js.
const BADGES = [
  { key: "b_first", need: 1, color: "#c9472b" },
  { key: "b_rising", need: 10, color: "#3a8a5a" },
  { key: "b_bright", need: 25, color: "#d9a21b" },
  { key: "b_shining", need: 50, color: "#1d3a5c" },
  { key: "b_super", need: 100, color: "#8c2f1b" },
  { key: "b_raft", need: 200, color: "#2d6a45" },
];
const EXTRA_MILE = 5; // extras finished for the Extra Mile badge

export async function starsRoutes(request, env, who, url) {
  if (url.pathname === "/stars") return html(await starsPage(env, who));
  return null;
}

// An eight-point star medal, like Afghan tilework. Grey when not earned yet.
function medal(color, on) {
  const fill = on ? color : "#d9d2c2";
  return `<svg width="56" height="56" viewBox="0 0 100 100" aria-hidden="true">
    <g fill="${fill}"><rect x="20" y="20" width="60" height="60" rx="4"/><rect x="20" y="20" width="60" height="60" rx="4" transform="rotate(45 50 50)"/></g>
    <circle cx="50" cy="50" r="22" fill="${on ? "#fff8e6" : "#efe9dc"}"/>
    <text x="50" y="59" text-anchor="middle" font-size="26" fill="${on ? "#d9a21b" : "#b9b1a0"}">★</text>
  </svg>`;
}

async function classBoard(env, who) {
  const { results } = await env.DB.prepare(
    `SELECT s.student_code AS code, st.first_name AS name, SUM(s.stars) AS total
     FROM submissions s JOIN students st ON st.code = s.student_code AND st.active = 1
     GROUP BY s.student_code HAVING total > 0
     ORDER BY total DESC, name COLLATE NOCASE LIMIT 10`
  ).all();
  if (!results.length) return `<p class="empty">${tr(who.lang, "board_empty")}</p>`;
  const rows = results.map((r, i) => {
    const me = who.role === "student" && r.code === who.code;
    // Students see first names only. Leaders also see the code.
    const extra = who.role === "leader" ? ` <span class="muted small" dir="ltr">${esc(r.code)}</span>` : "";
    return `<div class="item${me ? " me" : ""}">
      <span><span class="rank">${i + 1}</span> <span class="item-title" dir="auto">${esc(r.name)}</span>${extra}${me ? ` <span class="small muted">(${tr(who.lang, "you")})</span>` : ""}</span>
      <span class="stars got">★ ${r.total}</span>
    </div>`;
  }).join("");
  return `<div class="list-box">${rows}</div>`;
}

async function starsPage(env, who) {
  const lang = who.lang;
  const t = (k, v) => tr(lang, k, v);
  const board = await classBoard(env, who);

  if (who.role !== "student") {
    return page(t("class_board"), `
      <p class="small"><a href="/">${arrow(lang)} ${t("home")}</a></p>
      <h1>${t("class_board")}</h1>
      <p class="muted small">Students see first names only.</p>
      ${board}`, who);
  }

  const [total, latest, extras] = await Promise.all([
    myStarTotal(env, who),
    env.DB.prepare(
      `SELECT s.stars, s.kind, s.created_at, s.updated_at, m.title
       FROM submissions s LEFT JOIN materials m ON m.id = s.material_id
       WHERE s.student_code = ? AND s.stars > 0 ORDER BY s.updated_at DESC LIMIT 8`
    ).bind(who.code).all(),
    env.DB.prepare(
      `SELECT COUNT(DISTINCT s.material_id) AS n FROM submissions s JOIN materials m ON m.id = s.material_id
       WHERE s.student_code = ? AND m.kind = 'extra' AND s.status != 'waiting'`
    ).bind(who.code).first(),
  ]);

  const next = BADGES.find((b) => total < b.need);
  const prev = [...BADGES].reverse().find((b) => total >= b.need);
  const from = prev ? prev.need : 0;
  const pct = next ? Math.round(((total - from) / (next.need - from)) * 100) : 100;

  const badgeGrid = BADGES.map((b) => {
    const on = total >= b.need;
    return `<div class="badge${on ? "" : " off"}">${medal(b.color, on)}<div class="badge-name">${t(b.key)}</div><div class="small muted">${b.need === 1 ? t("n_stars_one") : t("n_stars_short", { n: b.need })}</div></div>`;
  }).concat(`<div class="badge${extras.n >= EXTRA_MILE ? "" : " off"}">${medal("#c9472b", extras.n >= EXTRA_MILE)}<div class="badge-name">${t("b_extra")}</div><div class="small muted">${t("b_extra_how")}</div></div>`).join("");

  const latestList = latest.results.length ? `
    <h2 class="section">${t("latest_stars")}</h2>
    <div class="list-box">${latest.results.map((s) => `
      <div class="item">
        <span><span class="item-title" dir="auto">${esc(s.title || (s.kind === "upload" ? t("paper_work") : t("activity")))}</span><br><span class="small muted">${shortDate(s.updated_at || s.created_at, lang)}</span></span>
        <span class="stars got">+${starText(s.stars)}</span>
      </div>`).join("")}</div>` : "";

  return page(t("my_stars"), `
    <p class="small"><a href="/">${arrow(lang)} ${t("home")}</a></p>
    <h1>${t("my_stars")}</h1>
    <div class="star-total">
      <div class="big">★ ${total}</div>
      <div class="small">${next ? t("to_next", { n: next.need - total }) : t("all_badges")}</div>
      <div class="bar"><span style="width:${pct}%"></span></div>
    </div>

    <h2 class="section">${t("badges")}</h2>
    <div class="badges">${badgeGrid}</div>

    ${latestList}

    <h2 class="section">${t("class_board")}</h2>
    ${board}

    <h2 class="section">${t("how_earn")}</h2>
    <div class="box small">
      <p style="margin:0 0 6px">${t("earn_main")}: <span class="stars">★★</span></p>
      <p style="margin:0 0 6px">${t("earn_extra")}: <span class="stars">★★★ / ★★★★</span></p>
      <p style="margin:0">${t("earn_paper")}</p>
    </div>`, who);
}
