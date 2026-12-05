// Shared look and small helpers used by every page.

import { LANGS, tr } from "./i18n.js";

// Subject names are in i18n.js (s_english, s_math, ...).
export const SUBJECTS = {
  english:  { name: "English",        color: "var(--navy)" },
  math:     { name: "Math",           color: "var(--navy)" },
  social:   { name: "Social Studies", color: "var(--navy)" },
  science:  { name: "Science",        color: "var(--navy)" },
  sol:      { name: "SOL test prep",  color: "var(--green)", byTopic: true },
  workkeys: { name: "WorkKeys",       color: "var(--red)",   byTopic: true },
};

export function subjectName(slug, lang = "en") {
  return SUBJECTS[slug] ? tr(lang, "s_" + slug) : "";
}

export function levelName(level, lang = "en") {
  return tr(lang, "l_" + (LEVELS[level] ? level : "all"));
}

// Back arrows point the other way in Dari and Pashto.
export function arrow(lang = "en") {
  return (LANGS[lang] || LANGS.en).dir === "rtl" ? "→" : "←";
}

export const LEVELS = {
  newcomer:     { name: "Newcomer",     bg: "#efe7d4", fg: "#6b5320" },
  beginner:     { name: "Beginner",     bg: "#e1f0e7", fg: "#2d6a45" },
  intermediate: { name: "Intermediate", bg: "#e6f1fb", fg: "#1d3a5c" },
  advanced:     { name: "Advanced",     bg: "#fbe9e4", fg: "#8c2f1b" },
  all:          { name: "All levels",   bg: "#eeeeee", fg: "#444444" },
};
export const LEVEL_ORDER = ["newcomer", "beginner", "intermediate", "advanced", "all"];

export function levelTag(level, lang = "en") {
  const l = LEVELS[level] || LEVELS.all;
  return `<span class="tag" style="background:${l.bg};color:${l.fg}">${levelName(level, lang)}</span>`;
}

function locale(lang) {
  return (LANGS[lang] || LANGS.en).locale;
}

export function shortDate(sqlDate, lang = "en") {
  const d = new Date(String(sqlDate).replace(" ", "T") + "Z");
  if (isNaN(d)) return "";
  try {
    return d.toLocaleDateString(locale(lang), { month: "short", day: "numeric", timeZone: "America/New_York" });
  } catch {
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" });
  }
}

export function starText(n) {
  return n > 0 ? "★".repeat(n) : "";
}

// One row in a list of activities. `done` = this student already turned it in.
export function materialRow(m, showSubject, done = false, lang = "en") {
  const subject = subjectName(m.subject, lang);
  const kindWord = m.kind === "main" ? tr(lang, "must_do") : m.kind === "extra" ? tr(lang, "extra") : "";
  const extra = [kindWord, showSubject ? subject : "", m.topic || ""].filter(Boolean).map(esc).join(" · ");
  const stars = m.stars > 0 ? `<span class="stars${done ? " got" : ""}">${done ? "✓ " : ""}${starText(m.stars)}</span>` : (done ? `<span class="stars got">✓</span>` : "");
  return `<a class="item" href="/m/${m.id}">
      <span><span class="item-title" dir="auto">${esc(m.title)}</span>${extra ? `<br><span class="small muted">${extra}</span>` : ""}</span>
      <span class="item-right">${levelTag(m.level, lang)}${stars}</span>
    </a>`;
}

// "2026-12-12" -> "Dec 12"
export function dayText(ymd, lang = "en") {
  if (!ymd) return "";
  const d = new Date(ymd + "T12:00:00Z");
  if (isNaN(d)) return "";
  try {
    return d.toLocaleDateString(locale(lang), { month: "short", day: "numeric", timeZone: "UTC" });
  } catch {
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  }
}

// A repeating eight-point star (khatam) pattern, like Afghan tilework.
const PATTERN = (color, opacity) => "url(\"data:image/svg+xml," + encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='40' height='40' viewBox='0 0 40 40'>` +
  `<g fill='none' stroke='${color}' stroke-opacity='${opacity}' stroke-width='1.2'>` +
  `<rect x='11' y='11' width='18' height='18'/><rect x='11' y='11' width='18' height='18' transform='rotate(45 20 20)'/>` +
  `<circle cx='20' cy='20' r='4'/><path d='M0 0L5 5M40 0L35 5M0 40L5 35M40 40L35 35'/></g></svg>`) + "\")";


// `who` is the visitor (or just { lang, path } on the password pages).
export function page(title, body, who) {
  const lang = (who && who.lang) || "en";
  const L = LANGS[lang] || LANGS.en;
  const here = (who && who.path) || "/";
  const langBar = Object.entries(LANGS).map(([code, x]) =>
    code === lang
      ? `<b lang="${x.html}">${x.label}</b>`
      : `<a lang="${x.html}" href="/lang?to=${code}&back=${encodeURIComponent(here)}">${x.label}</a>`).join("");
  return `<!doctype html>
<html lang="${L.html}" dir="${L.dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(title)} · Fresh Start Refugee · NoVA RAFT</title>
<style>
  :root { --navy:#1d3a5c; --sky:#a8cfe0; --red:#c9472b; --green:#3a8a5a; --cream:#f7f3ea; --line:#d8cdb5; --ink:#1d3557; --muted:#5a6b7d; }
  * { box-sizing: border-box; }
  body { margin:0; background:var(--cream); color:var(--ink); font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans Arabic",sans-serif; font-size:17px; line-height:1.5; }
  header { background:var(--navy) ${PATTERN("#ffffff", 0.08)} repeat; color:#fff; padding:10px 16px; font-weight:600; font-size:18px; display:flex; justify-content:space-between; align-items:center; }
  .langs { display:flex; justify-content:center; flex-wrap:wrap; gap:4px 14px; padding:6px 12px; background:#efe7d4; font-size:15px; }
  .langs a { color:var(--navy); text-decoration:none; padding:2px 4px; }
  .langs b { color:var(--red); padding:2px 4px; border-bottom:2px solid var(--red); }
  .pattern-band { height:22px; background:${PATTERN("#c9472b", 0.35)} repeat-x center; margin:28px 0 8px; }
  .brand { display:flex; align-items:center; gap:10px; }
  .brand-name { display:flex; flex-direction:column; line-height:1.15; }
  .brand-name small { font-size:12px; font-weight:500; color:var(--sky); }
  .brand img { background:#fff; border-radius:6px; padding:2px 4px; height:32px; width:auto; }
  .logo { display:block; margin:0 auto 4px; width:min(320px, 85%); height:auto; border-radius:12px; }
  .stripes { display:flex; height:6px; } .stripes span { flex:1; }
  main { max-width:520px; margin:0 auto; padding:24px 16px 48px; }
  h1 { font-size:26px; margin:8px 0; } h2 { font-size:19px; margin:0 0 6px; }
  .center { text-align:center; }
  .center form { text-align:start; }
  .muted { color:var(--muted); } .small { font-size:14px; } .nowrap { white-space:nowrap; }
  label { display:block; font-weight:600; margin:16px 0 6px; }
  input, textarea { width:100%; font-size:18px; padding:12px; border:1px solid var(--line); border-radius:10px; background:#fff; color:var(--ink); }
  textarea { font-family:inherit; }
  button { display:block; width:100%; margin-top:14px; padding:14px; font-size:18px; font-weight:600; border:0; border-radius:10px; background:var(--green); color:#fff; cursor:pointer; }
  button.link { display:inline; width:auto; margin:0; padding:4px 8px; background:none; color:var(--red); font-size:14px; font-weight:500; }
  a { color:var(--navy); }
  .error { background:#fbe9e4; color:#8c2f1b; border-radius:10px; padding:10px 12px; }
  .ok { background:#e1f0e7; color:#2d6a45; border-radius:10px; padding:10px 12px; }
  .box { background:#fff; border:1px solid var(--line); border-radius:12px; padding:16px; margin:16px 0; }
  .list { list-style:none; padding:0; margin:0 0 8px; }
  .row { display:flex; justify-content:space-between; align-items:center; padding:8px 0; border-bottom:1px solid #eee3cc; }
  .code { font-weight:600; font-size:18px; }
  header a { color:#fff; text-decoration:none; }
  .who { font-weight:400; font-size:14px; color:var(--sky); }
  h2.section { font-size:15px; text-transform:uppercase; letter-spacing:.04em; color:var(--red); margin:24px 0 8px; }
  .announce { background:#fff; border:1px solid var(--line); border-inline-start:5px solid var(--red); padding:12px 14px; margin:12px 0; }
  .announce-top { font-size:13px; font-weight:600; color:var(--red); margin-bottom:2px; }
  .list-box { background:#fff; border:1px solid var(--line); border-radius:12px; overflow:hidden; }
  .item { display:flex; justify-content:space-between; align-items:center; gap:10px; padding:12px 14px; border-bottom:1px solid #eee3cc; color:var(--ink); text-decoration:none; }
  .item:last-child { border-bottom:0; }
  .item-title { font-weight:600; }
  .tag { flex:none; font-size:12px; font-weight:600; border-radius:12px; padding:3px 10px; white-space:nowrap; }
  .tiles { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
  .tile { display:flex; align-items:center; justify-content:center; min-height:84px; padding:12px; border-radius:12px; color:#fff; font-weight:600; font-size:18px; text-align:center; text-decoration:none; }
  .tile.wide { grid-column:span 2; min-height:64px; }
  .soon { margin:20px 0; padding:14px; border:2px dashed var(--red); border-radius:12px; text-align:center; background:#fff; }
  .soon-title { font-weight:600; font-size:17px; }
  .btn { display:block; text-align:center; padding:14px; border-radius:10px; background:var(--green); color:#fff; font-weight:600; text-decoration:none; }
  .chips { display:flex; flex-wrap:wrap; gap:8px; margin:8px 0 4px; }
  .chip { padding:6px 14px; border-radius:16px; border:1px solid var(--line); background:#fff; color:var(--ink); text-decoration:none; font-size:15px; }
  .chip.on { background:var(--navy); border-color:var(--navy); color:#fff; }
  .empty { background:#fff; border:1px dashed var(--line); border-radius:12px; padding:16px; color:var(--muted); text-align:center; }
  .item-right { display:flex; flex-direction:column; align-items:flex-end; gap:4px; flex:none; }
  .stars { color:#b98a1a; font-size:14px; letter-spacing:1px; white-space:nowrap; }
  .stars.got { color:var(--green); font-weight:600; }
  .lesson-card { display:block; background:var(--navy) ${PATTERN("#ffffff", 0.07)} repeat; color:#fff; border-radius:12px; padding:14px 16px; margin:12px 0; text-decoration:none; }
  .lesson-card .eyebrow { font-size:12px; font-weight:600; letter-spacing:.04em; text-transform:uppercase; color:var(--sky); }
  .lesson-card .title { font-size:19px; font-weight:600; margin:2px 0; }
  .lesson-card .meta { font-size:14px; color:#dbe7f0; }
  .bar { height:8px; background:#2e4f75; border-radius:4px; overflow:hidden; margin-top:8px; }
  .bar span { display:block; height:100%; background:#f2c14e; }
  .note { background:#fff8e6; border:1px solid #f0dca8; border-radius:10px; padding:10px 12px; margin:10px 0; }
  select { width:100%; font-size:17px; padding:12px; border:1px solid var(--line); border-radius:10px; background:#fff; color:var(--ink); }
  input[type=file] { padding:10px; font-size:15px; }
  .sub { background:#fff; border:1px solid var(--line); border-radius:12px; padding:12px 14px; margin:10px 0; }
  .sub-top { display:flex; justify-content:space-between; gap:8px; font-size:14px; }
  .sub img { display:block; max-width:100%; border-radius:8px; margin-top:8px; border:1px solid var(--line); }
  .qa { margin:8px 0 0; padding:0; list-style:none; font-size:15px; }
  .qa li { padding:6px 0; border-top:1px solid #eee3cc; }
  .qa b { display:block; font-size:13px; color:var(--muted); font-weight:600; }
  .starbtns { display:flex; flex-wrap:wrap; gap:6px; margin-top:10px; }
  .starbtns button { width:auto; flex:1; margin:0; padding:10px 8px; font-size:15px; background:#fff; color:var(--ink); border:1px solid var(--line); }
  .starbtns button.suggest { border:2px solid var(--green); }
  .waiting { color:#8a6d1a; font-weight:600; }
  .tabs { display:flex; gap:8px; margin:8px 0; }
  .star-pill { display:inline-block; margin:2px 0 6px; padding:6px 14px; border-radius:18px; background:#fff8e6; border:1px solid #f0dca8; color:#8a6d1a; font-weight:600; text-decoration:none; }
  .dk-card { display:block; margin:20px 0; padding:14px; border:2px dashed var(--red); border-radius:12px; text-align:center; background:#fff; color:var(--ink); text-decoration:none; }
  .dk-last { margin-top:6px; font-size:14px; color:var(--ink); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .star-total { background:var(--navy) ${PATTERN("#ffffff", 0.07)} repeat; color:#fff; border-radius:12px; padding:18px; text-align:center; }
  .star-total .big { font-size:42px; font-weight:700; color:#f2c14e; line-height:1.1; }
  .badges { display:grid; grid-template-columns:repeat(auto-fill, minmax(96px, 1fr)); gap:10px; }
  .badge { background:#fff; border:1px solid var(--line); border-radius:12px; padding:10px 6px; text-align:center; }
  .badge.off { opacity:.75; }
  .badge-name { font-weight:600; font-size:14px; line-height:1.25; margin-top:4px; }
  .rank { display:inline-block; min-width:24px; font-weight:700; color:var(--red); }
  .item.me { background:#fff8e6; }
  details.series { margin:10px 0; }
  details.series > summary { list-style:none; cursor:pointer; display:flex; justify-content:space-between; align-items:center; gap:10px;
    background:#fff; border:1px solid var(--line); border-inline-start:5px solid var(--green); border-radius:0 12px 12px 0; padding:12px 14px; }
  [dir=rtl] details.series > summary { border-radius:12px 0 0 12px; }
  details.series > summary::-webkit-details-marker { display:none; }
  details.series > summary::after { content:"▾"; color:var(--green); font-size:18px; }
  details.series[open] > summary::after { content:"▴"; }
  details.series[open] > summary { margin-bottom:6px; }
  .chips.jump { flex-wrap:nowrap; overflow-x:auto; padding-bottom:6px; }
  .chips.jump .chip { flex:none; font-size:14px; }
  .dk-chips { flex-wrap:nowrap; overflow-x:auto; padding-bottom:6px; -webkit-overflow-scrolling:touch; }
  .dk-chips .chip { flex:none; }
  .chip.private { border-color:var(--red); color:var(--red); }
  .chip.private.on { background:var(--red); color:#fff; }
  .count { display:inline-block; min-width:20px; padding:0 6px; border-radius:10px; background:var(--red); color:#fff; font-size:12px; font-weight:700; text-align:center; }
  .chip.on .count { background:#fff; color:var(--red); }
  .feed, .replies { display:flex; flex-direction:column; gap:2px; }
  .replies { margin-inline-start:22px; border-inline-start:3px solid #eee3cc; padding-inline-start:8px; }
  .msg { display:flex; gap:10px; padding:10px 4px; border-bottom:1px solid #eee3cc; }
  .msg.hidden-msg { opacity:.55; }
  .av { flex:none; width:36px; height:36px; border-radius:10px; color:#fff; display:flex; align-items:center; justify-content:center; font-weight:700; }
  .msg-body { flex:1; min-width:0; }
  .msg-top { font-size:15px; }
  .msg-text { margin-top:2px; overflow-wrap:anywhere; }
  .msg-photo { display:block; max-width:min(260px, 100%); max-height:320px; border-radius:10px; border:1px solid var(--line); margin-top:6px; }
  .msg-actions { display:flex; gap:12px; align-items:center; margin-top:4px; }
  form.inline { display:inline; }
  .dk-new { display:block; text-align:center; background:var(--green); color:#fff; border-radius:10px; padding:8px; margin:8px 0; text-decoration:none; font-weight:600; }
  .dk-new[hidden] { display:none; }
  .dk-form { position:sticky; bottom:0; background:var(--cream); padding:10px 0 12px; border-top:1px solid var(--line); margin-top:10px; }
  .dk-form textarea { font-size:16px; }
  .dk-row { display:flex; gap:10px; align-items:center; margin-top:8px; }
  .dk-row button { margin:0; width:auto; flex:1; }
  .photo-btn { margin:0; flex:none; font-weight:600; font-size:15px; padding:12px; border:1px solid var(--line); border-radius:10px; background:#fff; cursor:pointer; }
  .photo-btn.has { border-color:var(--green); background:#e1f0e7; }
  .photo-btn input { display:none; }
  .pms { display:flex; flex-direction:column; gap:8px; }
  .pm { max-width:85%; background:#fff; border:1px solid var(--line); border-radius:12px; padding:8px 12px; align-self:flex-start; }
  .pm.mine { align-self:flex-end; background:#e6f1fb; border-color:#c9dcef; }
  .print-only { display:none; }
  @media print {
    header, .stripes, .no-print { display:none !important; }
    .print-only { display:grid; }
    main { max-width:none; padding:0; }
    .cards { grid-template-columns:repeat(3, 1fr); gap:10px; }
    .card { border:2px dashed #888; border-radius:10px; padding:14px; text-align:center; break-inside:avoid; }
    .card-top { font-size:11px; color:#555; } .card-name { font-size:16px; margin-top:6px; } .card-code { font-size:24px; font-weight:700; }
  }
</style>
</head>
<body>
<header><a class="brand" href="/"><img src="/brand/mark.jpg" alt="" width="61" height="32"><span class="brand-name" dir="ltr"><small>Fresh Start Refugee</small>NoVA RAFT</span></a>${who && who.name ? `<span class="who">${esc(who.name)}</span>` : ""}</header>
<div class="stripes"><span style="background:#111"></span><span style="background:var(--red)"></span><span style="background:var(--green)"></span></div>
<nav class="langs no-print" aria-label="Language">${langBar}</nav>
<main>${body}</main>
</body>
</html>`;
}

// An eight-point star, a shape found in Afghan tilework.
export function star(size) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true">
    <g fill="#c9472b"><rect x="22" y="22" width="56" height="56"/><rect x="22" y="22" width="56" height="56" transform="rotate(45 50 50)"/></g>
    <circle cx="50" cy="50" r="16" fill="#f7f3ea"/><circle cx="50" cy="50" r="8" fill="#3a8a5a"/>
  </svg>`;
}

// =====================================================================
// Small helpers
// =====================================================================

export function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export function html(body, status = 200) {
  return new Response(body, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}

export function json(data) {
  return new Response(JSON.stringify(data), { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
}

export function redirect(to, cookie) {
  const headers = { Location: to, "Cache-Control": "no-store" };
  if (cookie) headers["Set-Cookie"] = cookie;
  return new Response(null, { status: 303, headers });
}
