// Posting desk (leaders only): announcements, weekly lessons, activities.
// Activity files uploaded here are saved in the FILES storage.

import { SUBJECTS, LEVELS, LEVEL_ORDER, page, esc, html, redirect, shortDate, dayText, starText } from "./ui.js";

const MAX_FILE = 10 * 1024 * 1024;
const FILE_TYPES = {
  "text/html": "text/html; charset=utf-8",
  "application/pdf": "application/pdf",
  "image/jpeg": "image/jpeg",
  "image/png": "image/png",
  "image/webp": "image/webp",
  "image/gif": "image/gif",
};
const KINDS = {
  resource: { name: "Regular activity (subject page)", stars: 1 },
  fromclass: { name: "From class (lesson page, reread material)", stars: 0 },
  main: { name: "Must-do follow-up", stars: 2 },
  extra: { name: "Extra follow-up", stars: 3 },
};
const TOPICS = {
  sol: ["Reading", "Writing", "Algebra I", "Geometry", "Algebra II", "Biology", "Earth Science", "Chemistry",
    "World History I", "World History II", "World Geography", "Virginia & US History", "Civics & Economics"],
  workkeys: ["Applied Math", "Workplace Documents", "Graphic Literacy"],
};

export async function deskRoutes(request, env, who, url) {
  if (url.pathname !== "/desk") return null;
  if (who.role !== "leader") {
    return html(page("Leaders only", `<h1>Leaders only</h1><p>The posting desk is for Gabriel and Dan.</p><p><a href="/">Go home</a></p>`, who), 403);
  }
  if (request.method === "POST") return handlePost(request, env, who);
  return html(await deskPage(env, who, url.searchParams.get("done")));
}

async function handlePost(request, env, who) {
  const f = await request.formData();
  const action = String(f.get("action") || "");
  const text = (k, max = 200) => String(f.get(k) || "").replace(/\s+$/, "").trim().slice(0, max);

  if (action === "announce") {
    const body = String(f.get("body") || "").trim().slice(0, 1000);
    if (body) await env.DB.prepare("INSERT INTO announcements (body, created_by) VALUES (?, ?)").bind(body, who.name).run();
    return redirect("/desk?done=announce#announce");
  }
  if (action === "ann_remove") {
    await env.DB.prepare("UPDATE announcements SET active = 0 WHERE id = ?").bind(Number(f.get("id"))).run();
    return redirect("/desk#announce");
  }

  if (action === "lesson_add") {
    const title = text("title", 150);
    const subject = SUBJECTS[f.get("subject")] ? String(f.get("subject")) : "english";
    const day = (k) => (/^\d{4}-\d{2}-\d{2}$/.test(String(f.get(k) || "")) ? String(f.get(k)) : null);
    if (title) {
      await env.DB.prepare("INSERT INTO lessons (title, subject, class_date, due_date, note, created_by) VALUES (?, ?, ?, ?, ?, ?)")
        .bind(title, subject, day("class_date"), day("due_date"), String(f.get("note") || "").trim().slice(0, 1000) || null, who.name).run();
    }
    return redirect("/desk?done=lesson#lessons");
  }
  if (action === "lesson_hide") {
    await env.DB.prepare("UPDATE lessons SET active = 0 WHERE id = ?").bind(Number(f.get("id"))).run();
    return redirect("/desk#lessons");
  }

  if (action === "mat_add") {
    const title = text("title", 150);
    const subject = SUBJECTS[f.get("subject")] ? String(f.get("subject")) : "english";
    const level = LEVELS[f.get("level")] ? String(f.get("level")) : "all";
    const kindKey = KINDS[f.get("kind")] ? String(f.get("kind")) : "resource";
    const kind = kindKey === "fromclass" ? "resource" : kindKey;
    let lessonId = Number(f.get("lesson_id")) || null;
    if (kindKey !== "resource" && !lessonId) return problem(who, "Follow-ups and from-class material need a weekly lesson. Pick one, or make the lesson first.");
    if (kindKey === "resource") lessonId = null;
    const stars = Math.max(0, Math.min(4, Number(f.get("stars")) || 0));
    const topic = text("topic", 60) || null;
    const series = text("series", 80) || null;
    if (!title) return problem(who, "Please give the activity a name.");

    let src = "";
    const link = text("link", 500);
    const file = f.get("file");
    if (file && typeof file !== "string" && file.size) {
      if (file.size > MAX_FILE) return problem(who, "That file is bigger than 10 MB.");
      let type = (file.type || "").toLowerCase();
      if (!type && /\.html?$/i.test(file.name || "")) type = "text/html";
      if (!FILE_TYPES[type]) return problem(who, "Please upload an HTML file, a PDF, or a picture.");
      const key = `mat/${Date.now()}-${crypto.randomUUID()}`;
      await env.FILES.put(key, await file.arrayBuffer(), { metadata: { type: FILE_TYPES[type], name: String(file.name || "").slice(0, 120) } });
      src = "kv:" + key;
    } else if (/^https:\/\/\S+$/i.test(link)) {
      src = link;
    } else {
      return problem(who, "Please choose a file, or paste a link that starts with https://");
    }

    await env.DB.prepare(
      "INSERT INTO materials (title, subject, level, topic, kind, lesson_id, stars, src, created_by, series) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    ).bind(title, subject, level, topic, kind, lessonId, stars, src, who.name, series).run();
    return redirect("/desk?done=material#materials");
  }
  if (action === "mat_hide") {
    await env.DB.prepare("UPDATE materials SET active = 0 WHERE id = ?").bind(Number(f.get("id"))).run();
    return redirect("/desk#materials");
  }

  return redirect("/desk");
}

function problem(who, msg) {
  return html(page("Posting desk", `
    <h1>Posting desk</h1><p class="error">${esc(msg)}</p>
    <p><a class="btn" href="javascript:history.back()">Go back and fix it</a></p>`, who), 400);
}

function hideButton(action, id, what) {
  return `<form method="post" action="/desk" onsubmit="return confirm('Hide this ${what}? Students will not see it anymore.')">
    <input type="hidden" name="action" value="${action}"><input type="hidden" name="id" value="${id}">
    <button class="link" type="submit">Hide</button></form>`;
}

async function deskPage(env, who, done) {
  const [ann, lessons, mats] = await Promise.all([
    env.DB.prepare("SELECT id, body, created_by, created_at FROM announcements WHERE active = 1 ORDER BY created_at DESC LIMIT 10").all(),
    env.DB.prepare("SELECT id, title, subject, class_date, due_date FROM lessons WHERE active = 1 ORDER BY COALESCE(class_date, created_at) DESC LIMIT 20").all(),
    env.DB.prepare(
      `SELECT m.id, m.title, m.subject, m.level, m.kind, m.stars, m.topic, m.series, m.created_at, l.title AS lesson
       FROM materials m LEFT JOIN lessons l ON l.id = m.lesson_id
       WHERE m.active = 1 ORDER BY m.created_at DESC LIMIT 40`
    ).all(),
  ]);

  const subjectOptions = Object.entries(SUBJECTS).map(([k, s]) => `<option value="${k}">${s.name}</option>`).join("");
  const levelOptions = LEVEL_ORDER.map((l) => `<option value="${l}"${l === "intermediate" ? " selected" : ""}>${LEVELS[l].name}</option>`).join("");
  const kindOptions = Object.entries(KINDS).map(([k, v]) => `<option value="${k}" data-stars="${v.stars}">${v.name}</option>`).join("");
  const lessonOptions = `<option value="">No lesson (regular activity)</option>` +
    lessons.results.map((l) => `<option value="${l.id}">${esc(l.title)}${l.class_date ? " · " + dayText(l.class_date) : ""}</option>`).join("");
  const { results: seriesRows } = await env.DB.prepare("SELECT DISTINCT series FROM materials WHERE active = 1 AND series IS NOT NULL ORDER BY series").all();
  const seriesList = seriesRows.map((r) => `<option value="${esc(r.series)}">`).join("");
  const topicList = [...TOPICS.sol, ...TOPICS.workkeys].map((t) => `<option value="${esc(t)}">`).join("");

  const doneMsg = { announce: "Announcement posted.", lesson: "Lesson added.", material: "Activity added." }[done];

  const annList = ann.results.map((a) => `
    <li class="row"><span dir="auto">${esc(a.body).slice(0, 140)}<br><span class="small muted">${shortDate(a.created_at)} · ${esc(a.created_by || "")}</span></span>
    ${hideButton("ann_remove", a.id, "announcement")}</li>`).join("");

  const lessonList = lessons.results.map((l) => `
    <li class="row"><span><a href="/l/${l.id}">${esc(l.title)}</a><br><span class="small muted">${SUBJECTS[l.subject] ? SUBJECTS[l.subject].name : ""}${l.class_date ? " · class " + dayText(l.class_date) : ""}${l.due_date ? " · due " + dayText(l.due_date) : ""}</span></span>
    ${hideButton("lesson_hide", l.id, "lesson")}</li>`).join("");

  const kindName = { resource: "Activity", main: "Must do", extra: "Extra" };
  const matList = mats.results.map((m) => `
    <li class="row"><span><a href="/m/${m.id}">${esc(m.title)}</a><br><span class="small muted">${SUBJECTS[m.subject] ? SUBJECTS[m.subject].name : ""} · ${LEVELS[m.level] ? LEVELS[m.level].name : ""} · ${m.lesson && m.kind === "resource" ? "From class" : kindName[m.kind] || ""}${m.topic ? " · " + esc(m.topic) : ""}${m.series ? " · " + esc(m.series) : ""}${m.lesson ? " · " + esc(m.lesson) : ""}${m.stars ? " · " + starText(m.stars) : ""}</span></span>
    ${hideButton("mat_hide", m.id, "activity")}</li>`).join("");

  return page("Posting desk", `
    <p class="small"><a href="/">← Home</a></p>
    <h1>Posting desk</h1>
    ${doneMsg ? `<p class="ok">${doneMsg}</p>` : ""}
    <div class="chips"><a class="chip" href="#announce">Announcement</a><a class="chip" href="#lessons">Weekly lesson</a><a class="chip" href="#materials">Activity</a><a class="chip" href="/desk/work">Turned-in work</a><a class="chip" href="/desk/codes">Star codes</a></div>

    <section class="box" id="announce">
      <h2>Post an announcement</h2>
      <form method="post" action="/desk">
        <input type="hidden" name="action" value="announce">
        <textarea name="body" rows="3" maxlength="1000" dir="auto" placeholder="Class is Saturday at 10 this week." required></textarea>
        <button type="submit">Post announcement</button>
      </form>
      ${annList ? `<h2 class="section">Showing now (newest 3 on the home page)</h2><ul class="list">${annList}</ul>` : ""}
    </section>

    <section class="box" id="lessons">
      <h2>Add a weekly lesson</h2>
      <p class="muted small">The packet is done in class. The lesson page holds the follow-ups students do at home.</p>
      <form method="post" action="/desk">
        <input type="hidden" name="action" value="lesson_add">
        <label for="lt">Lesson name</label>
        <input id="lt" name="title" maxlength="150" placeholder="Mullah Nasruddin: Two Clever Tales" required>
        <label for="ls">Subject</label>
        <select id="ls" name="subject">${subjectOptions}</select>
        <label for="lc">Class date</label>
        <input id="lc" name="class_date" type="date">
        <label for="ld">Turn in by</label>
        <input id="ld" name="due_date" type="date">
        <label for="ln">Note for students (optional)</label>
        <textarea id="ln" name="note" rows="2" maxlength="1000" dir="auto" placeholder="You finished the packet in class. Now practice the key words!"></textarea>
        <button type="submit">Add lesson</button>
      </form>
      ${lessonList ? `<h2 class="section">Lessons</h2><ul class="list">${lessonList}</ul>` : ""}
    </section>

    <section class="box" id="materials">
      <h2>Add an activity</h2>
      <p class="muted small">Upload your HTML activity (or a PDF or picture), or paste a link. The Turn in button is added to HTML activities automatically.</p>
      <form method="post" action="/desk" enctype="multipart/form-data" id="matform">
        <input type="hidden" name="action" value="mat_add">
        <label for="mt">Activity name</label>
        <input id="mt" name="title" maxlength="150" placeholder="Key word drag-and-drop" required>
        <label for="mk">What kind?</label>
        <select id="mk" name="kind">${kindOptions}</select>
        <label for="ml">Weekly lesson</label>
        <select id="ml" name="lesson_id">${lessonOptions}</select>
        <label for="ms">Subject</label>
        <select id="ms" name="subject">${subjectOptions}</select>
        <label for="mv">Level</label>
        <select id="mv" name="level">${levelOptions}</select>
        <label for="mp">Test topic (for SOL and WorkKeys)</label>
        <input id="mp" name="topic" list="topics" maxlength="60" placeholder="Biology, Reading, Applied Math…">
        <datalist id="topics">${topicList}</datalist>
        <label for="mser">Series (optional)</label>
        <input id="mser" name="series" maxlength="80" list="serieslist" placeholder="Worldwalker episodes">
        <datalist id="serieslist">${seriesList}</datalist>
        <p class="small muted" style="margin:4px 0 0">Activities with the same series name are folded together on the subject page.</p>
        <label for="mstar">Stars for finishing it</label>
        <select id="mstar" name="stars">${[0, 1, 2, 3, 4].map((n) => `<option value="${n}"${n === 1 ? " selected" : ""}>${n ? starText(n) : "No stars"}</option>`).join("")}</select>
        <label for="mf">File (HTML, PDF or picture, under 10 MB)</label>
        <input id="mf" name="file" type="file" accept=".html,.htm,text/html,application/pdf,image/*">
        <label for="mlink">…or a link instead</label>
        <input id="mlink" name="link" type="url" placeholder="https://">
        <button type="submit">Add activity</button>
      </form>
      ${matList ? `<h2 class="section">Newest activities</h2><ul class="list">${matList}</ul>` : ""}
    </section>
    <script>
      (function () {
        var kind = document.getElementById("mk"), stars = document.getElementById("mstar"), lesson = document.getElementById("ml");
        kind.addEventListener("change", function () {
          var opt = kind.options[kind.selectedIndex];
          stars.value = opt.getAttribute("data-stars");
          if (kind.value === "resource") lesson.value = "";
          else if (!lesson.value && lesson.options.length > 1) lesson.selectedIndex = 1;
        });
      })();
    </script>`, who);
}
