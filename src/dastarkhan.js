// Dastarkhan · دسترخوان — the shared space for student work and questions.
// Slack-style channels with replies and photos, plus private messages
// between a student and the leaders (Gabriel and Dan).

import { page, esc, html, json, redirect, subjectName, arrow } from "./ui.js";
import { tr, LANGS } from "./i18n.js";
import { uploadScript } from "./learn.js";

const CHANNELS = ["general", "english", "math", "social", "science", "sol", "workkeys", "show"];
const MAX_PHOTO = 10 * 1024 * 1024;
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/heic", "image/heif"];

export async function dastarkhanRoutes(request, env, who, url) {
  const path = url.pathname;
  const post = request.method === "POST";
  let m;

  if (path === "/d") return html(await channelPage(env, who, url.searchParams.get("c")));
  if ((m = path.match(/^\/d\/t\/(\d+)$/))) return threadPage(env, who, Number(m[1]));
  if (path === "/d/post" && post) return postMessage(request, env, who);
  if (path === "/d/hide" && post) return hideMessage(request, env, who);
  if (path === "/api/d/latest") return latest(env, who, url);
  if ((m = path.match(/^\/dfile\/(\d+)$/))) return messagePhoto(env, who, Number(m[1]));

  if (path === "/d/private") {
    if (who.role === "volunteer") return html(page("Private messages", `<h1>Private messages</h1><p>Private messages are only between students and the leaders.</p><p><a href="/d">← Dastarkhan</a></p>`, who), 403);
    if (post) return postPrivate(request, env, who);
    const out = await privatePage(env, who, url.searchParams.get("s"));
    return out instanceof Response ? out : html(out);
  }
  if ((m = path.match(/^\/dpfile\/(\d+)$/))) return privatePhoto(env, who, Number(m[1]));

  return null;
}

// =====================================================================
// Helpers
// =====================================================================

function channelName(c, lang) {
  if (c === "general") return tr(lang, "c_general");
  if (c === "show") return tr(lang, "c_show");
  return subjectName(c, lang);
}

function when(sqlDate, lang) {
  const d = new Date(String(sqlDate).replace(" ", "T") + "Z");
  if (isNaN(d)) return "";
  const loc = (LANGS[lang] || LANGS.en).locale;
  const opts = { timeZone: "America/New_York" };
  try {
    const sameDay = d.toLocaleDateString("en-US", opts) === new Date().toLocaleDateString("en-US", opts);
    const time = d.toLocaleTimeString(loc, { ...opts, hour: "numeric", minute: "2-digit" });
    return sameDay ? time : d.toLocaleDateString(loc, { ...opts, month: "short", day: "numeric" }) + " · " + time;
  } catch {
    return d.toLocaleString("en-US", opts);
  }
}

const COLORS = ["#c9472b", "#3a8a5a", "#1d3a5c", "#b98a1a", "#8c2f1b", "#2d6a45", "#5a6b7d"];
function avatar(name) {
  let h = 0;
  for (const ch of String(name)) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  const first = Array.from(String(name).trim())[0] || "?";
  return `<span class="av" style="background:${COLORS[h % COLORS.length]}">${esc(first.toUpperCase())}</span>`;
}

function badge(role, lang) {
  if (role === "volunteer") return ` <span class="tag" style="background:#e1f0e7;color:#2d6a45">${tr(lang, "d_volunteer")}</span>`;
  if (role === "leader") return ` <span class="tag" style="background:#e6f1fb;color:#1d3a5c">${tr(lang, "d_leader")}</span>`;
  return "";
}

// Students see first names only. Leaders also see the star code.
function authorLine(m, who) {
  const code = who.role === "leader" && m.author_role === "student" && m.author_code
    ? ` <span class="muted small" dir="ltr">${esc(m.author_code)}</span>` : "";
  return `<b dir="auto">${esc(m.author_name)}</b>${code}${badge(m.author_role, who.lang)} <span class="muted small">· ${when(m.created_at, who.lang)}</span>`;
}

async function tooFast(env, who) {
  if (who.role !== "student") return false;
  const row = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM messages WHERE author_code = ? AND created_at > datetime('now', '-10 minutes')"
  ).bind(who.code).first();
  const row2 = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM private_messages WHERE student_code = ? AND from_role = 'student' AND created_at > datetime('now', '-10 minutes')"
  ).bind(who.code).first();
  return row.n + row2.n >= 20;
}

async function readPhoto(form) {
  const file = form.get("photo");
  if (!file || typeof file === "string" || !file.size) return { none: true };
  if (file.size > MAX_PHOTO) return { error: "too_big" };
  const type = (file.type || "").toLowerCase();
  if (!PHOTO_TYPES.includes(type)) return { error: "photo_pdf_only" };
  return { file, type };
}

async function unreadPrivate(env, who) {
  if (who.role === "student") {
    const r = await env.DB.prepare("SELECT COUNT(*) AS n FROM private_messages WHERE student_code = ? AND from_role = 'leader' AND seen_by_student = 0").bind(who.code).first();
    return r.n;
  }
  if (who.role === "leader") {
    const r = await env.DB.prepare("SELECT COUNT(*) AS n FROM private_messages WHERE from_role = 'student' AND seen_by_leader = 0").first();
    return r.n;
  }
  return 0;
}

function chipsRow(who, current, unread) {
  const lang = who.lang;
  const chips = CHANNELS.map((c) =>
    `<a class="chip${c === current ? " on" : ""}" href="/d?c=${c}"># ${esc(channelName(c, lang))}</a>`);
  if (who.role !== "volunteer") {
    chips.push(`<a class="chip private${current === "private" ? " on" : ""}" href="/d/private">✉ ${tr(lang, "d_private")}${unread ? ` <span class="count">${unread}</span>` : ""}</a>`);
  }
  return `<div class="chips dk-chips">${chips.join("")}</div>`;
}

function photoTag(src) {
  return `<a href="${src}" target="_blank"><img class="msg-photo" src="${src}" alt="" loading="lazy"></a>`;
}

function messageHtml(m, who, replies) {
  const lang = who.lang;
  const adult = who.role !== "student";
  const hiddenNote = m.hidden ? `<div class="small waiting">Hidden${m.hidden_by ? " by " + esc(m.hidden_by) : ""}. Students can't see this.</div>` : "";
  const hideBtn = adult && !m.hidden ? `
    <form method="post" action="/d/hide" class="inline" onsubmit="return confirm('Hide this message? Students will not see it anymore.')">
      <input type="hidden" name="id" value="${m.id}"><button class="link" type="submit">Hide</button>
    </form>` : "";
  const replyLink = replies !== undefined
    ? `<a class="small" href="/d/t/${m.id}">${replies === 1 ? tr(lang, "d_reply_one") : replies ? tr(lang, "d_replies", { n: replies }) : tr(lang, "d_reply")} ›</a>` : "";
  return `
    <div class="msg${m.hidden ? " hidden-msg" : ""}" id="m${m.id}">
      ${avatar(m.author_name)}
      <div class="msg-body">
        <div class="msg-top">${authorLine(m, who)}</div>
        ${m.body ? `<div class="msg-text" dir="auto">${esc(m.body).replace(/\n/g, "<br>")}</div>` : ""}
        ${m.file_key ? photoTag(`/dfile/${m.id}`) : ""}
        ${hiddenNote}
        <div class="msg-actions">${replyLink}${hideBtn}</div>
      </div>
    </div>`;
}

function postForm(who, action, hidden, placeholderKey) {
  const lang = who.lang;
  return `
    <form id="dkform" class="dk-form" method="post" action="${action}" enctype="multipart/form-data">
      ${Object.entries(hidden).map(([k, v]) => `<input type="hidden" name="${k}" value="${esc(v)}">`).join("")}
      <textarea name="body" rows="2" maxlength="2000" dir="auto" placeholder="${esc(tr(lang, placeholderKey))}"></textarea>
      <div class="dk-row">
        <label class="photo-btn">📷 ${tr(lang, "d_add_photo")}<input id="dkphoto" name="photo" type="file" accept="image/*"></label>
        <button type="submit">${tr(lang, "d_post")}</button>
      </div>
      <p id="dkmsg" class="small muted" style="margin:6px 0 0"></p>
    </form>
    <script>
      (function () {
        var p = document.getElementById("dkphoto");
        p.addEventListener("change", function () {
          var l = p.parentNode; l.classList.toggle("has", !!(p.files && p.files[0]));
        });
      })();
      ${uploadScript("dkform", "dkphoto", "dkmsg", lang)}
    </script>`;
}

function errorPage(who, key, back) {
  const lang = who.lang;
  return html(page(tr(lang, "try_again"), `
    <h1>${tr(lang, "try_again")}</h1><p class="error">${esc(tr(lang, key))}</p>
    <p><a class="btn" href="${back}">${arrow(lang)} Dastarkhan</a></p>`, who), 400);
}

// =====================================================================
// Channel page
// =====================================================================

async function channelPage(env, who, c) {
  const lang = who.lang;
  const channel = CHANNELS.includes(c) ? c : "general";
  const adult = who.role !== "student";
  const [{ results }, unread] = await Promise.all([
    env.DB.prepare(
      `SELECT * FROM (SELECT * FROM messages WHERE channel = ? AND parent_id IS NULL ${adult ? "" : "AND hidden = 0"} ORDER BY id DESC LIMIT 50) ORDER BY id`
    ).bind(channel).all(),
    unreadPrivate(env, who),
  ]);

  const counts = new Map();
  if (results.length) {
    const ids = results.map((m) => m.id);
    const { results: rc } = await env.DB.prepare(
      `SELECT parent_id, COUNT(*) AS n FROM messages WHERE hidden = 0 AND parent_id IN (${ids.map(() => "?").join(",")}) GROUP BY parent_id`
    ).bind(...ids).all();
    for (const r of rc) counts.set(r.parent_id, r.n);
  }
  const maxId = results.length ? results[results.length - 1].id : 0;

  const feed = results.length
    ? results.map((m) => messageHtml(m, who, counts.get(m.id) || 0)).join("")
    : `<p class="empty">${tr(lang, "d_empty")}</p>`;

  return page("Dastarkhan", `
    <p class="small"><a href="/">${arrow(lang)} ${tr(lang, "home")}</a></p>
    <h1>Dastarkhan · دسترخوان</h1>
    ${chipsRow(who, channel, unread)}
    <p class="small muted">${tr(lang, "d_rules")}</p>
    <a id="dknew" class="dk-new" href="/d?c=${channel}#bottom" hidden>${tr(lang, "d_new")}</a>
    <div class="feed">${feed}</div>
    <div id="bottom"></div>
    ${postForm(who, "/d/post", { channel }, "d_write")}
    <script>
      (function () {
        var max = ${maxId};
        if (location.hash !== "#top") document.getElementById("bottom").scrollIntoView();
        setInterval(function () {
          if (document.hidden) return;
          fetch("/api/d/latest?c=${channel}", { credentials: "same-origin" }).then(function (r) { return r.json(); }).then(function (d) {
            if (d.max > max) document.getElementById("dknew").hidden = false;
          }).catch(function () {});
        }, 15000);
      })();
    </script>`, who);
}

async function latest(env, who, url) {
  const c = url.searchParams.get("c");
  if (!CHANNELS.includes(c)) return json({ max: 0 });
  const row = await env.DB.prepare("SELECT MAX(id) AS max FROM messages WHERE channel = ? AND parent_id IS NULL AND hidden = 0").bind(c).first();
  return json({ max: row.max || 0 });
}

// =====================================================================
// Replies (a thread)
// =====================================================================

async function threadPage(env, who, id) {
  const lang = who.lang;
  const adult = who.role !== "student";
  const top = await env.DB.prepare("SELECT * FROM messages WHERE id = ? AND parent_id IS NULL").bind(id).first();
  if (!top || (top.hidden && !adult)) {
    return html(page(tr(lang, "not_found"), `<h1>${tr(lang, "not_found")}</h1><p>${tr(lang, "not_here")}</p><p><a href="/d">Dastarkhan</a></p>`, who), 404);
  }
  const { results } = await env.DB.prepare(
    `SELECT * FROM messages WHERE parent_id = ? ${adult ? "" : "AND hidden = 0"} ORDER BY id LIMIT 200`
  ).bind(id).all();

  return html(page("Dastarkhan", `
    <p class="small"><a href="/d?c=${esc(top.channel)}">${arrow(lang)} # ${esc(channelName(top.channel, lang))}</a></p>
    <div class="feed">${messageHtml(top, who)}</div>
    <div class="replies">${results.map((m) => messageHtml(m, who)).join("")}</div>
    <div id="bottom"></div>
    ${postForm(who, "/d/post", { channel: top.channel, parent_id: String(top.id) }, "d_write_reply")}`, who));
}

// =====================================================================
// Posting and hiding
// =====================================================================

async function postMessage(request, env, who) {
  const form = await request.formData();
  const channel = CHANNELS.includes(form.get("channel")) ? String(form.get("channel")) : "general";
  let parentId = Number(form.get("parent_id")) || null;
  const back = parentId ? `/d/t/${parentId}` : `/d?c=${channel}`;

  if (parentId) {
    const parent = await env.DB.prepare("SELECT id, channel FROM messages WHERE id = ? AND parent_id IS NULL AND hidden = 0").bind(parentId).first();
    if (!parent) return redirect(`/d?c=${channel}`);
  }
  if (await tooFast(env, who)) return errorPage(who, "d_too_fast", back);

  const body = String(form.get("body") || "").trim().slice(0, 2000);
  const photo = await readPhoto(form);
  if (photo.error) return errorPage(who, photo.error, back);
  if (!body && photo.none) return errorPage(who, "d_empty_msg", back);

  let fileKey = null, fileType = null;
  if (!photo.none) {
    fileKey = `msg/${Date.now()}-${crypto.randomUUID()}`;
    fileType = photo.type;
    await env.FILES.put(fileKey, await photo.file.arrayBuffer(), { metadata: { type: fileType } });
  }

  await env.DB.prepare(
    "INSERT INTO messages (channel, parent_id, author_role, author_code, author_name, body, file_key, file_type) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  ).bind(channel, parentId, who.role, who.role === "student" ? who.code : null, who.name, body || null, fileKey, fileType).run();

  return redirect(back + "#bottom");
}

async function hideMessage(request, env, who) {
  if (who.role === "student") return redirect("/d");
  const form = await request.formData();
  const id = Number(form.get("id"));
  const m = await env.DB.prepare("SELECT channel, parent_id FROM messages WHERE id = ?").bind(id).first();
  if (!m) return redirect("/d");
  await env.DB.prepare("UPDATE messages SET hidden = 1, hidden_by = ? WHERE id = ?").bind(who.name, id).run();
  return redirect(m.parent_id ? `/d/t/${m.parent_id}` : `/d?c=${m.channel}`);
}

async function messagePhoto(env, who, id) {
  const m = await env.DB.prepare("SELECT file_key, file_type, hidden FROM messages WHERE id = ?").bind(id).first();
  if (!m || !m.file_key || (m.hidden && who.role === "student")) return new Response("Not found", { status: 404 });
  const body = await env.FILES.get(m.file_key, { type: "stream" });
  if (!body) return new Response("Not found", { status: 404 });
  return new Response(body, { headers: { "Content-Type": m.file_type, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}

// =====================================================================
// Private messages: a student and the leaders only
// =====================================================================

async function privatePage(env, who, studentCode) {
  const lang = who.lang;
  const unread = await unreadPrivate(env, who);

  // Leaders with no student picked see the inbox.
  if (who.role === "leader" && !studentCode) {
    const { results } = await env.DB.prepare(
      `SELECT p.student_code, p.student_name, MAX(p.id) AS last_id,
              SUM(CASE WHEN p.from_role = 'student' AND p.seen_by_leader = 0 THEN 1 ELSE 0 END) AS unread
       FROM private_messages p GROUP BY p.student_code ORDER BY last_id DESC LIMIT 100`
    ).all();
    const lastBodies = new Map();
    if (results.length) {
      const { results: lb } = await env.DB.prepare(
        `SELECT id, body FROM private_messages WHERE id IN (${results.map(() => "?").join(",")})`
      ).bind(...results.map((r) => r.last_id)).all();
      for (const r of lb) lastBodies.set(r.id, r.body);
    }
    const rows = results.map((r) => `
      <a class="item" href="/d/private?s=${encodeURIComponent(r.student_code)}">
        <span><span class="item-title">${esc(r.student_name)}</span> <span class="muted small">${esc(r.student_code)}</span><br>
        <span class="small muted" dir="auto">${esc(String(lastBodies.get(r.last_id) || "📷").slice(0, 70))}</span></span>
        ${r.unread ? `<span class="count">${r.unread}</span>` : ""}
      </a>`).join("");
    return page("Private messages", `
      <p class="small"><a href="/">← Home</a></p>
      <h1>Dastarkhan · دسترخوان</h1>
      ${chipsRow(who, "private", unread)}
      <h2 class="section">Private messages from students</h2>
      ${rows ? `<div class="list-box">${rows}</div>` : `<p class="empty">No private messages yet.</p>`}
      <p class="small muted">To start a conversation, a student has to write first.</p>`, who);
  }

  let code = who.role === "student" ? who.code : String(studentCode);
  let name = who.role === "student" ? who.name : null;
  if (who.role === "leader") {
    const st = await env.DB.prepare("SELECT first_name FROM students WHERE code = ?").bind(code).first();
    if (!st) return html(page("Not found", `<h1>Not found</h1><p><a href="/d/private">Back</a></p>`, who), 404);
    name = st.first_name;
  }

  const { results } = await env.DB.prepare(
    "SELECT * FROM (SELECT * FROM private_messages WHERE student_code = ? ORDER BY id DESC LIMIT 100) ORDER BY id"
  ).bind(code).all();

  // Mark as seen.
  if (who.role === "student") {
    await env.DB.prepare("UPDATE private_messages SET seen_by_student = 1 WHERE student_code = ? AND from_role = 'leader' AND seen_by_student = 0").bind(code).run();
  } else {
    await env.DB.prepare("UPDATE private_messages SET seen_by_leader = 1 WHERE student_code = ? AND from_role = 'student' AND seen_by_leader = 0").bind(code).run();
  }

  const msgs = results.map((m) => {
    const mine = (who.role === "student") === (m.from_role === "student");
    return `
      <div class="pm${mine ? " mine" : ""}">
        <div class="small muted"><b>${esc(m.from_name)}</b>${m.from_role === "leader" ? badge("leader", lang) : ""} · ${when(m.created_at, lang)}</div>
        ${m.body ? `<div dir="auto">${esc(m.body).replace(/\n/g, "<br>")}</div>` : ""}
        ${m.file_key ? photoTag(`/dpfile/${m.id}`) : ""}
      </div>`;
  }).join("");

  const title = who.role === "student" ? tr(lang, "d_private") : `Private: ${name}`;
  return page(title, `
    <p class="small"><a href="${who.role === "student" ? "/d" : "/d/private"}">${arrow(lang)} ${who.role === "student" ? "Dastarkhan" : "All private messages"}</a></p>
    <h1>✉ ${esc(title)}</h1>
    ${who.role === "student" ? chipsRow(who, "private", 0) : `<p class="muted small">${esc(code)}</p>`}
    <p class="small muted">${who.role === "student" ? tr(lang, "d_private_help") : "Only leaders and this student can see this conversation."}</p>
    <div class="pms">${msgs || `<p class="empty">${tr(lang, "d_empty")}</p>`}</div>
    <div id="bottom"></div>
    ${postForm(who, "/d/private", who.role === "leader" ? { s: code } : {}, "d_write")}
    <script>document.getElementById("bottom").scrollIntoView();</script>`, who);
}

async function postPrivate(request, env, who) {
  const form = await request.formData();
  let code, name;
  if (who.role === "student") {
    code = who.code; name = who.name;
  } else {
    code = String(form.get("s") || "");
    const st = await env.DB.prepare("SELECT first_name FROM students WHERE code = ?").bind(code).first();
    if (!st) return redirect("/d/private");
    name = st.first_name;
  }
  const back = who.role === "student" ? "/d/private" : `/d/private?s=${encodeURIComponent(code)}`;
  if (await tooFast(env, who)) return errorPage(who, "d_too_fast", back);

  const body = String(form.get("body") || "").trim().slice(0, 2000);
  const photo = await readPhoto(form);
  if (photo.error) return errorPage(who, photo.error, back);
  if (!body && photo.none) return errorPage(who, "d_empty_msg", back);

  let fileKey = null, fileType = null;
  if (!photo.none) {
    fileKey = `pm/${Date.now()}-${crypto.randomUUID()}`;
    fileType = photo.type;
    await env.FILES.put(fileKey, await photo.file.arrayBuffer(), { metadata: { type: fileType } });
  }
  await env.DB.prepare(
    `INSERT INTO private_messages (student_code, student_name, from_role, from_name, body, file_key, file_type, seen_by_student, seen_by_leader)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(code, name, who.role, who.name, body || null, fileKey, fileType, who.role === "student" ? 1 : 0, who.role === "leader" ? 1 : 0).run();
  return redirect(back + "#bottom");
}

async function privatePhoto(env, who, id) {
  const m = await env.DB.prepare("SELECT student_code, file_key, file_type FROM private_messages WHERE id = ?").bind(id).first();
  if (!m || !m.file_key) return new Response("Not found", { status: 404 });
  const allowed = who.role === "leader" || (who.role === "student" && who.code === m.student_code);
  if (!allowed) return new Response("Not found", { status: 404 });
  const body = await env.FILES.get(m.file_key, { type: "stream" });
  if (!body) return new Response("Not found", { status: 404 });
  return new Response(body, { headers: { "Content-Type": m.file_type, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
