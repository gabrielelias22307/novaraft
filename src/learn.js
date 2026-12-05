// Learning pages: home, subjects, weekly lessons, opening activities,
// turning in work, uploads, and the page where adults check work and give stars.

import {
  SUBJECTS, LEVELS, LEVEL_ORDER, levelTag, shortDate, dayText, materialRow, starText,
  page, esc, html, json, redirect,
} from "./ui.js";

const MAX_UPLOAD = 10 * 1024 * 1024; // 10 MB
const UPLOAD_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/heic", "image/heif", "application/pdf"];

export async function learnRoutes(request, env, who, url) {
  const path = url.pathname;
  const post = request.method === "POST";
  let m;

  if (path === "/") return html(await homePage(env, who));

  if ((m = path.match(/^\/s\/([a-z]+)$/)) && SUBJECTS[m[1]]) {
    return html(await subjectPage(env, who, m[1], url.searchParams.get("level")));
  }

  if ((m = path.match(/^\/l\/(\d+)$/))) return lessonPage(env, who, Number(m[1]), url.searchParams.get("sent"));
  if ((m = path.match(/^\/m\/(\d+)$/))) return openMaterial(env, request, who, Number(m[1]));
  if ((m = path.match(/^\/api\/material\/(\d+)$/))) return materialStatus(env, who, Number(m[1]));
  if (path === "/api/turnin" && post) return turnIn(request, env, who);
  if (path === "/upload" && post) return upload(request, env, who);
  if ((m = path.match(/^\/file\/(\d+)$/))) return serveUpload(env, who, Number(m[1]));

  if (path === "/desk/work") {
    if (who.role === "student") return html(page("Adults only", `<h1>Adults only</h1><p><a href="/">Go home</a></p>`, who), 403);
    if (post) return giveStars(request, env, who, url);
    return html(await workPage(env, who, url));
  }

  return null;
}

// =====================================================================
// Small helpers
// =====================================================================

async function myStarTotal(env, who) {
  if (who.role !== "student") return 0;
  const row = await env.DB.prepare("SELECT COALESCE(SUM(stars), 0) AS total FROM submissions WHERE student_code = ?").bind(who.code).first();
  return row.total;
}

// Which activities has this student already turned in? Returns a Set of material ids.
async function doneSet(env, who) {
  if (who.role !== "student") return new Set();
  const { results } = await env.DB.prepare(
    "SELECT DISTINCT material_id FROM submissions WHERE student_code = ? AND material_id IS NOT NULL AND status != 'waiting'"
  ).bind(who.code).all();
  return new Set(results.map((r) => r.material_id));
}

function notFound(who, what = "That page") {
  return html(page("Not found", `<h1>Not found</h1><p>${what} is not here anymore.</p><p><a href="/">Go home</a></p>`, who), 404);
}

// =====================================================================
// Home page
// =====================================================================

async function homePage(env, who) {
  const [ann, fresh, lessons, done, total, waiting] = await Promise.all([
    env.DB.prepare("SELECT body, created_by, created_at FROM announcements WHERE active = 1 ORDER BY created_at DESC LIMIT 3").all(),
    env.DB.prepare(
      "SELECT id, title, subject, level, topic, kind, stars FROM materials WHERE active = 1 AND NOT (kind = 'resource' AND lesson_id IS NOT NULL) ORDER BY created_at DESC LIMIT 8"
    ).all(),
    env.DB.prepare(
      `SELECT l.id, l.title, l.subject, l.class_date, l.due_date,
              (SELECT COUNT(*) FROM materials f WHERE f.lesson_id = l.id AND f.active = 1 AND f.kind IN ('main','extra')) AS followups
       FROM lessons l WHERE l.active = 1 ORDER BY COALESCE(l.class_date, l.created_at) DESC LIMIT 2`
    ).all(),
    doneSet(env, who),
    myStarTotal(env, who),
    who.role === "student" ? null : env.DB.prepare("SELECT COUNT(*) AS n FROM submissions WHERE status = 'waiting'").first(),
  ]);

  const announcements = ann.results.map((a) => `
      <div class="announce">
        <div class="announce-top">Announcement · ${shortDate(a.created_at)}${a.created_by ? ` · ${esc(a.created_by)}` : ""}</div>
        <div>${esc(a.body).replace(/\n/g, "<br>")}</div>
      </div>`).join("");

  // For each lesson, count how many of its follow-ups this student finished.
  const lessonCards = [];
  for (const l of lessons.results) {
    let progress = "";
    if (who.role === "student" && l.followups > 0) {
      const { results } = await env.DB.prepare("SELECT id FROM materials WHERE lesson_id = ? AND active = 1 AND kind IN ('main','extra')").bind(l.id).all();
      const finished = results.filter((r) => done.has(r.id)).length;
      progress = `<div class="meta">${finished} of ${l.followups} follow-ups done</div>
        <div class="bar"><span style="width:${Math.round((finished / l.followups) * 100)}%"></span></div>`;
    } else if (l.followups > 0) {
      progress = `<div class="meta">${l.followups} follow-up${l.followups > 1 ? "s" : ""}</div>`;
    }
    const dates = [l.class_date ? `Class ${dayText(l.class_date)}` : "", l.due_date ? `Turn in by ${dayText(l.due_date)}` : ""].filter(Boolean).join(" · ");
    lessonCards.push(`
      <a class="lesson-card" href="/l/${l.id}">
        <div class="eyebrow">This week · ${esc(SUBJECTS[l.subject] ? SUBJECTS[l.subject].name : "")}</div>
        <div class="title">${esc(l.title)}</div>
        ${dates ? `<div class="meta">${dates}</div>` : ""}
        ${progress}
      </a>`);
  }

  const whatsNew = fresh.results.length
    ? `<div class="list-box">${fresh.results.map((m) => materialRow(m, true, done.has(m.id))).join("")}</div>`
    : `<p class="empty">Nothing new yet. Check back soon.</p>`;

  const buttons = Object.entries(SUBJECTS).map(([slug, s]) =>
    `<a class="tile${s.byTopic ? " wide" : ""}" style="background:${s.color}" href="/s/${slug}">${s.name}</a>`).join("");

  const starLine = who.role === "student"
    ? `<p class="stars got" style="font-size:18px;margin:4px 0 0">★ ${total} star${total === 1 ? "" : "s"}</p>` : "";

  const adultBox = who.role === "student" ? "" : `
    <section class="box">
      <h2>${who.role === "leader" ? "Leader" : "Volunteer"} tools</h2>
      <a class="btn" href="/desk/work">Check turned-in work${waiting && waiting.n ? ` (${waiting.n} waiting)` : ""}</a>
      ${who.role === "leader" ? `<a class="btn" style="margin-top:10px;background:var(--navy)" href="/desk/codes">Make star codes</a>` : ""}
    </section>`;

  return page("Home", `
    <h1>Salaam, ${esc(who.name)}!</h1>
    ${starLine}
    ${announcements}
    ${lessonCards.join("")}
    <h2 class="section">What's new</h2>
    ${whatsNew}
    <h2 class="section">Find your work</h2>
    <div class="tiles">${buttons}</div>
    <div class="soon">
      <div class="soon-title">Dastarkhan · دسترخوان</div>
      <div class="small muted">Student work and questions · coming soon</div>
    </div>
    ${adultBox}
    <p class="small"><a href="/logout">Not you? Switch person</a></p>`, who);
}

// =====================================================================
// Subject pages
// =====================================================================

async function subjectPage(env, who, slug, levelFilter) {
  const subject = SUBJECTS[slug];
  const level = LEVELS[levelFilter] ? levelFilter : null;

  const base = "SELECT id, title, subject, level, topic, kind, stars, created_at FROM materials WHERE active = 1 AND subject = ? AND NOT (kind = 'resource' AND lesson_id IS NOT NULL)";
  const stmt = level
    ? env.DB.prepare(base + " AND level IN (?, 'all') ORDER BY created_at DESC").bind(slug, level)
    : env.DB.prepare(base + " ORDER BY created_at DESC").bind(slug);
  const [{ results }, lessons, done] = await Promise.all([
    stmt.all(),
    env.DB.prepare("SELECT id, title, class_date, due_date FROM lessons WHERE active = 1 AND subject = ? ORDER BY COALESCE(class_date, created_at) DESC LIMIT 6").bind(slug).all(),
    doneSet(env, who),
  ]);

  const chips = [`<a class="chip${level ? "" : " on"}" href="/s/${slug}">All</a>`]
    .concat(LEVEL_ORDER.filter((l) => l !== "all").map((l) =>
      `<a class="chip${level === l ? " on" : ""}" href="/s/${slug}?level=${l}">${LEVELS[l].name}</a>`)).join("");

  const lessonList = lessons.results.length ? `
    <h2 class="section">Weekly lessons</h2>
    <div class="list-box">${lessons.results.map((l) => `
      <a class="item" href="/l/${l.id}">
        <span><span class="item-title">${esc(l.title)}</span><br><span class="small muted">${[l.class_date ? `Class ${dayText(l.class_date)}` : "", l.due_date ? `Turn in by ${dayText(l.due_date)}` : ""].filter(Boolean).join(" · ")}</span></span>
        <span class="small">Open ›</span>
      </a>`).join("")}</div>` : "";

  // SOL and WorkKeys are grouped by test topic. The other subjects are grouped by level.
  const groups = new Map();
  for (const m of results) {
    const key = subject.byTopic ? (m.topic || "Other") : (m.level || "all");
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(m);
  }
  const keys = subject.byTopic
    ? [...groups.keys()].sort((a, b) => a.localeCompare(b))
    : LEVEL_ORDER.filter((l) => groups.has(l));

  const body = results.length
    ? keys.map((k) => `
        <h2 class="section">${esc(subject.byTopic ? k : LEVELS[k].name)}</h2>
        <div class="list-box">${groups.get(k).map((m) => materialRow(m, false, done.has(m.id))).join("")}</div>`).join("")
    : (lessons.results.length ? "" : `<p class="empty">Nothing here yet. Check back soon.</p>`);

  return page(subject.name, `
    <p class="small"><a href="/">← Home</a></p>
    <h1>${esc(subject.name)}</h1>
    ${lessonList}
    ${results.length || !lessons.results.length ? `<div class="chips" style="margin-top:16px">${chips}</div>` : ""}
    ${body}`, who);
}

// =====================================================================
// Weekly lesson page
// =====================================================================

async function lessonPage(env, who, id, sent) {
  const lesson = await env.DB.prepare("SELECT * FROM lessons WHERE id = ? AND active = 1").bind(id).first();
  if (!lesson) return notFound(who, "That lesson");

  const [{ results: items }, done, mine] = await Promise.all([
    env.DB.prepare("SELECT id, title, subject, level, topic, kind, stars FROM materials WHERE lesson_id = ? AND active = 1 ORDER BY created_at").bind(id).all(),
    doneSet(env, who),
    who.role === "student"
      ? env.DB.prepare(
          `SELECT s.id, s.kind, s.stars, s.status, s.created_at, s.file_name, m.title AS what
           FROM submissions s LEFT JOIN materials m ON m.id = s.material_id
           WHERE s.student_code = ? AND (s.lesson_id = ? OR s.material_id IN (SELECT id FROM materials WHERE lesson_id = ?))
           ORDER BY s.created_at DESC`
        ).bind(who.code, id, id).all()
      : { results: [] },
  ]);

  const fromClass = items.filter((i) => i.kind === "resource");
  const mustDo = items.filter((i) => i.kind === "main");
  const extras = items.filter((i) => i.kind === "extra");
  const followups = mustDo.concat(extras);

  const list = (arr) => `<div class="list-box">${arr.map((m) => materialRow(m, false, done.has(m.id))).join("")}</div>`;
  const subjectName = SUBJECTS[lesson.subject] ? SUBJECTS[lesson.subject].name : "Home";
  const dates = [lesson.class_date ? `Class ${dayText(lesson.class_date)}` : "", lesson.due_date ? `Turn in by ${dayText(lesson.due_date)}` : ""].filter(Boolean).join(" · ");

  const options = [`<option value="">Paper work for this lesson</option>`]
    .concat(followups.map((f) => `<option value="${f.id}">${esc(f.title)}</option>`)).join("");

  const uploadBox = who.role === "student" ? `
    <section class="box">
      <h2>Turn in paper work</h2>
      <p class="muted small">Take a photo of your paper, or choose a PDF. A teacher will check it and give stars.</p>
      ${sent ? `<p class="ok">Sent! A teacher will check it soon.</p>` : ""}
      <form id="upload" method="post" action="/upload" enctype="multipart/form-data">
        <input type="hidden" name="lesson_id" value="${id}">
        <label for="for">What is this for?</label>
        <select id="for" name="material_id">${options}</select>
        <label for="file">Photo or PDF</label>
        <input id="file" name="file" type="file" accept="image/*,application/pdf" required>
        <label for="unote">Note for your teacher (you can leave this empty)</label>
        <input id="unote" name="note" maxlength="300">
        <button type="submit">Send</button>
        <p id="upmsg" class="small muted"></p>
      </form>
    </section>
    <script>${uploadScript()}</script>` : `
    <section class="box">
      <h2>Students turn in work here</h2>
      <p class="muted small">Students see a box to send a photo or PDF of paper work.</p>
      <a class="btn" href="/desk/work?lesson=${id}">See this lesson's turned-in work</a>
    </section>`;

  const myWork = mine.results.length ? `
    <h2 class="section">What I turned in</h2>
    <div class="list-box">${mine.results.map((s) => `
      <div class="item">
        <span><span class="item-title">${esc(s.what || (s.kind === "upload" ? "Paper work" : "Activity"))}</span><br>
        <span class="small muted">${s.kind === "upload" ? "Photo/PDF" : "Turned in"} · ${shortDate(s.created_at)}</span></span>
        ${s.status === "waiting" ? `<span class="small waiting">Waiting for a teacher</span>` : `<span class="stars got">${s.stars > 0 ? "+" + starText(s.stars) : "✓"}</span>`}
      </div>`).join("")}</div>` : "";

  return html(page(lesson.title, `
    <p class="small"><a href="/s/${esc(lesson.subject)}">← ${esc(subjectName)}</a></p>
    <h1>${esc(lesson.title)}</h1>
    ${dates ? `<p class="muted" style="margin-top:0">${dates}</p>` : ""}
    ${lesson.note ? `<div class="note">${esc(lesson.note).replace(/\n/g, "<br>")}</div>` : ""}

    ${fromClass.length ? `<h2 class="section">From class</h2>${list(fromClass)}` : ""}
    ${mustDo.length ? `<h2 class="section">Must do</h2>${list(mustDo)}` : ""}
    ${extras.length ? `<h2 class="section">Extra · do more, earn more stars</h2>${list(extras)}` : ""}
    ${!items.length ? `<p class="empty">Follow-ups for this lesson are coming soon.</p>` : ""}

    ${myWork}
    ${uploadBox}`, who));
}

// Shrinks big phone photos before sending, so uploads are fast and small.
function uploadScript() {
  return `
  (function () {
    var form = document.getElementById("upload");
    if (!form) return;
    form.addEventListener("submit", function (e) {
      var input = document.getElementById("file");
      var file = input.files && input.files[0];
      var msg = document.getElementById("upmsg");
      if (!file) return;
      if (file.size > ${MAX_UPLOAD} && !/^image\\//.test(file.type)) {
        e.preventDefault(); msg.textContent = "That file is too big. Please choose one under 10 MB."; return;
      }
      if (!/^image\\//.test(file.type)) { msg.textContent = "Sending…"; return; }
      e.preventDefault();
      msg.textContent = "Getting your photo ready…";
      var img = new Image();
      img.onload = function () {
        var max = 1600, w = img.naturalWidth, h = img.naturalHeight;
        var scale = Math.min(1, max / Math.max(w, h));
        var c = document.createElement("canvas");
        c.width = Math.round(w * scale); c.height = Math.round(h * scale);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        c.toBlob(function (blob) {
          var data = new FormData(form);
          data.set("file", blob, (file.name || "photo").replace(/\\.[^.]+$/, "") + ".jpg");
          send(data);
        }, "image/jpeg", 0.82);
      };
      img.onerror = function () { send(new FormData(form)); };
      img.src = URL.createObjectURL(file);
      function send(data) {
        msg.textContent = "Sending…";
        fetch(form.action, { method: "POST", body: data }).then(function (r) {
          if (r.redirected) { location.href = r.url; return; }
          return r.text().then(function (t) { document.open(); document.write(t); document.close(); });
        }).catch(function () { msg.textContent = "Something went wrong. Check your internet and try again."; });
      }
    });
  })();`;
}

// =====================================================================
// Opening an activity — adds the Turn in button automatically
// =====================================================================

async function openMaterial(env, request, who, id) {
  const m = await env.DB.prepare("SELECT src FROM materials WHERE id = ? AND active = 1").bind(id).first();
  if (!m) return notFound(who, "That activity");

  let res;
  if (m.src.startsWith("/")) {
    // A file kept with the site, in the public folder.
    res = await env.ASSETS.fetch(new Request(new URL(m.src, request.url)));
  } else if (m.src.startsWith("kv:")) {
    // A file added from the posting desk.
    const got = await env.FILES.getWithMetadata(m.src.slice(3), { type: "stream" });
    if (!got.value) return notFound(who, "That activity");
    res = new Response(got.value, { headers: { "Content-Type": (got.metadata && got.metadata.type) || "text/html; charset=utf-8" } });
  } else {
    return notFound(who, "That activity");
  }
  if (!res.ok) return notFound(who, "That activity");

  const type = res.headers.get("Content-Type") || "";
  const headers = { "Content-Type": type, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
  if (!type.includes("text/html")) return new Response(res.body, { headers });

  const withButton = new HTMLRewriter()
    .on("body", { element(el) { el.append('<script src="/kit/turnin.js" defer></script>', { html: true }); } })
    .transform(new Response(res.body, { headers }));
  return withButton;
}

async function materialStatus(env, who, id) {
  const m = await env.DB.prepare("SELECT id, title, kind, stars, lesson_id FROM materials WHERE id = ? AND active = 1").bind(id).first();
  if (!m) return json({ error: "not found" });
  let done = false;
  if (who.role === "student") {
    const row = await env.DB.prepare("SELECT 1 FROM submissions WHERE student_code = ? AND material_id = ? AND kind = 'answers'").bind(who.code, id).first();
    done = Boolean(row);
  }
  return json({ id: m.id, title: m.title, kind: m.kind, stars: m.stars, lessonId: m.lesson_id, done, role: who.role });
}

// =====================================================================
// Turn in button (answers from an activity)
// =====================================================================

async function turnIn(request, env, who) {
  const text = await request.text();
  if (text.length > 200000) return json({ ok: false, message: "That is too much to send at once." });
  let body;
  try { body = JSON.parse(text); } catch { return json({ ok: false, message: "Something went wrong. Try again." }); }

  const id = Number(body.material_id);
  const m = await env.DB.prepare("SELECT id, stars FROM materials WHERE id = ? AND active = 1").bind(id).first();
  if (!m) return json({ ok: false, message: "This activity is not on the site anymore." });

  if (who.role !== "student") {
    return json({ ok: true, practice: true, message: "Practice only: adults' answers are not saved and get no stars." });
  }

  const answers = JSON.stringify(body.answers || {});
  const before = await env.DB.prepare("SELECT id FROM submissions WHERE student_code = ? AND material_id = ? AND kind = 'answers'").bind(who.code, id).first();

  let earned = 0;
  if (before) {
    // Turning in again updates the answers. Stars only come the first time.
    await env.DB.prepare("UPDATE submissions SET answers = ?, updated_at = datetime('now') WHERE id = ?").bind(answers, before.id).run();
  } else {
    earned = m.stars;
    await env.DB.prepare(
      "INSERT INTO submissions (student_code, student_name, material_id, kind, answers, stars, status) VALUES (?, ?, ?, 'answers', ?, ?, 'done')"
    ).bind(who.code, who.name, id, answers, earned).run();
  }
  const total = await myStarTotal(env, who);
  return json({ ok: true, earned, again: Boolean(before), total });
}

// =====================================================================
// Upload box (photo or PDF of paper work)
// =====================================================================

async function upload(request, env, who) {
  if (who.role !== "student") return redirect("/");
  const form = await request.formData();
  const lessonId = Number(form.get("lesson_id"));
  const lesson = await env.DB.prepare("SELECT id FROM lessons WHERE id = ? AND active = 1").bind(lessonId).first();
  if (!lesson) return notFound(who, "That lesson");

  const back = (msg) => html(page("Try again", `
    <h1>Try again</h1><p class="error">${esc(msg)}</p><p><a class="btn" href="/l/${lessonId}">Back to the lesson</a></p>`, who), 400);

  const file = form.get("file");
  if (!file || typeof file === "string" || !file.size) return back("Please choose a photo or PDF.");
  if (file.size > MAX_UPLOAD) return back("That file is too big. Please choose one under 10 MB.");
  const type = (file.type || "").toLowerCase();
  if (!UPLOAD_TYPES.includes(type)) return back("Please send a photo or a PDF.");

  let materialId = Number(form.get("material_id")) || null;
  if (materialId) {
    const ok = await env.DB.prepare("SELECT 1 FROM materials WHERE id = ? AND lesson_id = ?").bind(materialId, lessonId).first();
    if (!ok) materialId = null;
  }

  const key = `up/${Date.now()}-${crypto.randomUUID()}`;
  const name = String(file.name || "upload").slice(0, 120);
  await env.FILES.put(key, await file.arrayBuffer(), { metadata: { type, name } });
  await env.DB.prepare(
    "INSERT INTO submissions (student_code, student_name, material_id, lesson_id, kind, file_key, file_name, file_type, note, status) VALUES (?, ?, ?, ?, 'upload', ?, ?, ?, ?, 'waiting')"
  ).bind(who.code, who.name, materialId, lessonId, key, name, type, String(form.get("note") || "").slice(0, 300)).run();

  return redirect(`/l/${lessonId}?sent=1`);
}

async function serveUpload(env, who, id) {
  const s = await env.DB.prepare("SELECT student_code, file_key, file_name, file_type FROM submissions WHERE id = ? AND kind = 'upload'").bind(id).first();
  if (!s) return notFound(who, "That file");
  if (who.role === "student" && s.student_code !== who.code) return notFound(who, "That file");
  const body = await env.FILES.get(s.file_key, { type: "stream" });
  if (!body) return notFound(who, "That file");
  return new Response(body, {
    headers: {
      "Content-Type": s.file_type,
      "Content-Disposition": `inline; filename="${s.file_name.replace(/[^\w.\- ]/g, "_")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

// =====================================================================
// Check turned-in work (volunteers and leaders)
// =====================================================================

async function workPage(env, who, url) {
  const show = url.searchParams.get("show") === "all" ? "all" : "waiting";
  const lessonId = Number(url.searchParams.get("lesson")) || null;
  const where = [];
  const binds = [];
  if (show === "waiting") where.push("s.status = 'waiting'");
  if (lessonId) { where.push("(s.lesson_id = ? OR m.lesson_id = ?)"); binds.push(lessonId, lessonId); }

  const { results } = await env.DB.prepare(
    `SELECT s.*, m.title AS what, m.stars AS suggested, l.title AS lesson_title
     FROM submissions s
     LEFT JOIN materials m ON m.id = s.material_id
     LEFT JOIN lessons l ON l.id = COALESCE(s.lesson_id, m.lesson_id)
     ${where.length ? "WHERE " + where.join(" AND ") : ""}
     ORDER BY s.created_at DESC LIMIT 100`
  ).bind(...binds).all();

  const keep = (extra) => {
    const q = new URLSearchParams();
    if (lessonId) q.set("lesson", lessonId);
    for (const [k, v] of Object.entries(extra)) if (v) q.set(k, v);
    const s = q.toString();
    return "/desk/work" + (s ? "?" + s : "");
  };

  const cards = results.map((s) => {
    const what = s.what || (s.kind === "upload" ? "Paper work" : "Activity");
    let content = "";
    if (s.kind === "answers") content = answersList(s.answers);
    if (s.kind === "upload") {
      content = s.file_type.startsWith("image/")
        ? `<a href="/file/${s.id}" target="_blank"><img src="/file/${s.id}" alt="Student work photo" loading="lazy"></a>`
        : `<p><a href="/file/${s.id}" target="_blank">Open the PDF: ${esc(s.file_name)}</a></p>`;
      if (s.note) content += `<div class="note small">Student's note: ${esc(s.note)}</div>`;
    }
    const suggested = s.suggested || 2;
    const stars = s.status === "waiting"
      ? `<form method="post" action="${keep({ show })}">
           <input type="hidden" name="id" value="${s.id}">
           <div class="starbtns">
             ${[1, 2, 3, 4].map((n) => `<button name="stars" value="${n}" class="${n === suggested ? "suggest" : ""}">${starText(n)}</button>`).join("")}
             <button name="stars" value="0">Not counted</button>
           </div>
         </form>`
      : `<p class="small" style="margin:8px 0 0"><span class="stars got">${s.stars > 0 ? "+" + starText(s.stars) : "No stars"}</span>${s.checked_by ? ` · checked by ${esc(s.checked_by)}` : s.kind === "answers" ? " · automatic" : ""}</p>`;
    return `
      <div class="sub">
        <div class="sub-top"><b>${esc(s.student_name)} <span class="muted" style="font-weight:400">${esc(s.student_code)}</span></b><span class="muted">${shortDate(s.created_at)}</span></div>
        <div class="small">${esc(what)}${s.lesson_title ? ` · ${esc(s.lesson_title)}` : ""}${s.kind === "upload" ? " · Photo/PDF" : ""}</div>
        ${content}
        ${stars}
      </div>`;
  }).join("");

  return page("Turned-in work", `
    <p class="small"><a href="/">← Home</a></p>
    <h1>Turned-in work</h1>
    <div class="tabs">
      <a class="chip${show === "waiting" ? " on" : ""}" href="${keep({})}">Waiting for stars</a>
      <a class="chip${show === "all" ? " on" : ""}" href="${keep({ show: "all" })}">Everything</a>
    </div>
    ${lessonId ? `<p class="small">Showing one lesson only · <a href="/desk/work${show === "all" ? "?show=all" : ""}">Show all lessons</a></p>` : ""}
    ${cards || `<p class="empty">${show === "waiting" ? "Nothing is waiting. Nice!" : "Nothing turned in yet."}</p>`}`, who);
}

function answersList(raw) {
  let data;
  try { data = JSON.parse(raw || "{}"); } catch { return ""; }
  const rows = [];
  for (const f of Array.isArray(data.fields) ? data.fields.slice(0, 60) : []) {
    rows.push(`<li><b>${esc(String(f.q || "").slice(0, 200))}</b>${esc(String(f.a || "").slice(0, 3000)).replace(/\n/g, "<br>") || "<span class='muted'>(empty)</span>"}</li>`);
  }
  if (data.custom !== undefined && data.custom !== null) {
    const text = typeof data.custom === "string" ? data.custom : JSON.stringify(data.custom, null, 1);
    rows.push(`<li><b>Activity results</b>${esc(text.slice(0, 5000)).replace(/\n/g, "<br>")}</li>`);
  }
  return rows.length ? `<ul class="qa">${rows.join("")}</ul>` : `<p class="small muted">Finished the activity.</p>`;
}

async function giveStars(request, env, who, url) {
  const form = await request.formData();
  const id = Number(form.get("id"));
  const stars = Math.max(0, Math.min(4, Number(form.get("stars")) || 0));
  await env.DB.prepare(
    "UPDATE submissions SET stars = ?, status = 'checked', checked_by = ?, updated_at = datetime('now') WHERE id = ? AND kind = 'upload'"
  ).bind(stars, who.name, id).run();
  return redirect(url.pathname + url.search);
}
