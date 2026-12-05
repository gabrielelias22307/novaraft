// NOVA RAFT student site — the "front door".
// Every page goes through here first. It checks the password,
// knows who is visiting (star code or name), and then shows the page.
//
// The three passwords are saved in Cloudflare (Settings > Variables and Secrets):
//   STUDENT_PASSWORD, VOLUNTEER_PASSWORD, LEADER_PASSWORD

const COOKIE = "nr_session";
const ONE_YEAR = 60 * 60 * 24 * 365;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (!passwordsReady(env)) {
      return html(page("Almost ready", `
        <h1>Almost ready</h1>
        <p>The site's passwords have not been set up yet. A leader needs to add them in Cloudflare.</p>`), 503);
    }

    const session = await readSession(request, env);

    // ---------- Password page ----------
    if (path === "/login") {
      if (request.method === "POST") return handleLogin(request, env);
      return html(loginPage());
    }

    if (path === "/logout") {
      return redirect("/login", clearCookie());
    }

    // Everything below needs a password first.
    if (!session) return redirect("/login");

    // ---------- Who are you? (star code or name) ----------
    if (path === "/me") {
      if (request.method === "POST") return handleMe(request, env, session);
      return html(mePage(session.r));
    }

    // Students need a working star code. Adults need a name.
    const who = await checkIdentity(env, session);
    if (!who) return redirect("/me");

    if (path === "/api/me") {
      return json({ role: who.role, name: who.name, code: who.role === "student" ? who.code : null });
    }

    // ---------- Leader pages ----------
    if (path === "/desk/codes") {
      if (who.role !== "leader") return html(page("Leaders only", `<h1>Leaders only</h1><p>This page is for Gabriel and Dan.</p><p><a href="/">Go home</a></p>`), 403);
      if (request.method === "POST") return handleCodes(request, env);
      return html(await codesPage(env, url.searchParams.get("made")));
    }

    // ---------- Everything else: the regular site files ----------
    const res = await env.ASSETS.fetch(request);
    const out = new Response(res.body, res);
    out.headers.set("Cache-Control", "private, no-store");
    return out;
  },
};

// =====================================================================
// Passwords and the "remember me" cookie
// =====================================================================

function passwordsReady(env) {
  return Boolean(env.STUDENT_PASSWORD && env.VOLUNTEER_PASSWORD && env.LEADER_PASSWORD);
}

async function handleLogin(request, env) {
  const form = await request.formData();
  const typed = String(form.get("password") || "").trim();
  let role = null;
  if (await same(typed, env.LEADER_PASSWORD)) role = "leader";
  else if (await same(typed, env.VOLUNTEER_PASSWORD)) role = "volunteer";
  else if (await same(typed, env.STUDENT_PASSWORD)) role = "student";

  if (!role) return html(loginPage("That password didn't work. Try again."), 401);

  const cookie = await makeCookie(env, { r: role });
  return redirect("/me", cookie);
}

async function handleMe(request, env, session) {
  const form = await request.formData();

  if (session.r === "student") {
    const typed = String(form.get("code") || "");
    const key = codeKey(typed);
    const row = key
      ? await env.DB.prepare("SELECT code, first_name FROM students WHERE code_lower = ? AND active = 1").bind(key).first()
      : null;
    if (!row) return html(mePage("student", "We couldn't find that star code. Check it and try again."), 400);
    const cookie = await makeCookie(env, { r: "student", c: row.code, n: row.first_name });
    return redirect("/", cookie);
  }

  const name = String(form.get("name") || "").replace(/\s+/g, " ").trim().slice(0, 40);
  if (!name) return html(mePage(session.r, "Please type your name."), 400);
  const cookie = await makeCookie(env, { r: session.r, n: name });
  return redirect("/", cookie);
}

async function checkIdentity(env, session) {
  if (session.r === "student") {
    if (!session.c) return null;
    const row = await env.DB.prepare("SELECT code, first_name FROM students WHERE code = ? AND active = 1").bind(session.c).first();
    if (!row) return null;
    return { role: "student", code: row.code, name: row.first_name };
  }
  if (!session.n) return null;
  return { role: session.r, name: session.n };
}

// The cookie is signed so nobody can change "student" to "leader" by hand.
// The signing key comes from the three passwords, so changing any password
// signs everyone out.
async function signingKey(env) {
  const secret = [env.STUDENT_PASSWORD, env.VOLUNTEER_PASSWORD, env.LEADER_PASSWORD, env.SESSION_SECRET || ""].join("|");
  return crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

async function makeCookie(env, data) {
  const body = b64url(new TextEncoder().encode(JSON.stringify({ ...data, t: Date.now() })));
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", await signingKey(env), new TextEncoder().encode(body)));
  const value = `${body}.${b64url(sig)}`;
  return `${COOKIE}=${value}; Path=/; Max-Age=${ONE_YEAR}; HttpOnly; Secure; SameSite=Lax`;
}

function clearCookie() {
  return `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;
}

async function readSession(request, env) {
  const raw = (request.headers.get("Cookie") || "")
    .split(";").map((s) => s.trim()).find((s) => s.startsWith(COOKIE + "="));
  if (!raw) return null;
  const [body, sig] = raw.slice(COOKIE.length + 1).split(".");
  if (!body || !sig) return null;
  try {
    const ok = await crypto.subtle.verify("HMAC", await signingKey(env), fromB64url(sig), new TextEncoder().encode(body));
    if (!ok) return null;
    const data = JSON.parse(new TextDecoder().decode(fromB64url(body)));
    return ["student", "volunteer", "leader"].includes(data.r) ? data : null;
  } catch {
    return null;
  }
}

async function same(a, b) {
  if (!a || !b) return false;
  const [x, y] = await Promise.all([a, b].map((s) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))));
  return crypto.subtle.timingSafeEqual(x, y);
}

function b64url(bytes) {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64url(str) {
  const s = atob(str.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

// =====================================================================
// Star codes (made by leaders)
// =====================================================================

// "Ahmad-27", "ahmad 27" and "AHMAD27" all count as the same code.
function codeKey(text) {
  return String(text).toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

async function handleCodes(request, env) {
  const form = await request.formData();
  const action = form.get("action");

  if (action === "remove") {
    const code = String(form.get("code") || "");
    await env.DB.prepare("UPDATE students SET active = 0 WHERE code = ?").bind(code).run();
    return redirect("/desk/codes");
  }

  // Add: one first name per line.
  const names = String(form.get("names") || "")
    .split(/\r?\n/).map((s) => s.replace(/\s+/g, " ").trim()).filter(Boolean).slice(0, 100);
  const made = [];
  for (const full of names) {
    const first = full.split(" ")[0].replace(/[^\p{L}'-]/gu, "");
    if (!first) continue;
    const nice = first.charAt(0).toUpperCase() + first.slice(1);
    const code = await freeCode(env, nice);
    await env.DB.prepare("INSERT INTO students (code, code_lower, first_name) VALUES (?, ?, ?)")
      .bind(code, codeKey(code), nice).run();
    made.push(code);
  }
  return redirect("/desk/codes?made=" + encodeURIComponent(made.join(",")));
}

async function freeCode(env, name) {
  for (let i = 0; i < 60; i++) {
    const n = i < 40 ? 10 + Math.floor(Math.random() * 90) : 100 + Math.floor(Math.random() * 900);
    const code = `${name}-${n}`;
    const taken = await env.DB.prepare("SELECT 1 FROM students WHERE code_lower = ?").bind(codeKey(code)).first();
    if (!taken) return code;
  }
  throw new Error("Could not make a new code");
}

// =====================================================================
// Pages
// =====================================================================

function loginPage(error = "") {
  return page("Welcome", `
    <div class="center">
      ${star(56)}
      <h1>Welcome</h1>
      <p class="muted">Type the password your teacher gave you.</p>
      ${error ? `<p class="error">${esc(error)}</p>` : ""}
      <form method="post" action="/login">
        <label for="password">Password</label>
        <input id="password" name="password" type="password" autocomplete="current-password" required autofocus>
        <button type="submit">Come in</button>
      </form>
    </div>`);
}

function mePage(role, error = "") {
  if (role === "student") {
    return page("Your star code", `
      <div class="center">
        ${star(56)}
        <h1>Your star code</h1>
        <p class="muted">Type your star code. It looks like <b class="nowrap">Ahmad-27</b>. Your phone will remember it.</p>
        ${error ? `<p class="error">${esc(error)}</p>` : ""}
        <form method="post" action="/me">
          <label for="code">Star code</label>
          <input id="code" name="code" autocomplete="off" autocapitalize="words" spellcheck="false" required autofocus>
          <button type="submit">Start</button>
        </form>
        <p class="small"><a href="/logout">Wrong password? Go back</a></p>
      </div>`);
  }
  const label = role === "leader" ? "Leader" : "Volunteer";
  return page("Your name", `
    <div class="center">
      ${star(56)}
      <h1>Welcome, ${label}</h1>
      <p class="muted">Type your name the way students should see it, like <b>Ms. Laura</b>.</p>
      ${error ? `<p class="error">${esc(error)}</p>` : ""}
      <form method="post" action="/me">
        <label for="name">Your name</label>
        <input id="name" name="name" maxlength="40" autocomplete="name" required autofocus>
        <button type="submit">Start</button>
      </form>
      <p class="small"><a href="/logout">Wrong password? Go back</a></p>
    </div>`);
}

async function codesPage(env, madeParam) {
  const { results } = await env.DB.prepare(
    "SELECT code, first_name, created_at FROM students WHERE active = 1 ORDER BY first_name COLLATE NOCASE, code"
  ).all();
  const made = madeParam ? madeParam.split(",").filter(Boolean) : [];

  const rows = results.map((s) => `
    <li class="row">
      <span class="code">${esc(s.code)}</span>
      <form method="post" action="/desk/codes" onsubmit="return confirm('Remove ${esc(s.code)}? This student will need a new code.')">
        <input type="hidden" name="action" value="remove">
        <input type="hidden" name="code" value="${esc(s.code)}">
        <button class="link" type="submit">Remove</button>
      </form>
    </li>`).join("");

  const cards = results.map((s) => `
    <div class="card">
      <div class="card-top">NoVA RAFT · Star code</div>
      <div class="card-name">${esc(s.first_name)}</div>
      <div class="card-code">${esc(s.code)}</div>
    </div>`).join("");

  return page("Star codes", `
    <p class="small no-print"><a href="/">← Home</a></p>
    <h1 class="no-print">Star codes</h1>
    ${made.length ? `<p class="ok no-print">Made ${made.length} new code${made.length > 1 ? "s" : ""}: <b>${made.map(esc).join(", ")}</b></p>` : ""}

    <section class="box no-print">
      <h2>Add students</h2>
      <p class="muted">Type first names, one on each line. Each student gets a code like <b class="nowrap">Ahmad-27</b>.</p>
      <form method="post" action="/desk/codes">
        <input type="hidden" name="action" value="add">
        <textarea name="names" rows="5" placeholder="Ahmad&#10;Maryam&#10;Zahra" required></textarea>
        <button type="submit">Make codes</button>
      </form>
    </section>

    <section class="box no-print">
      <h2>All students (${results.length})</h2>
      ${results.length ? `<ul class="list">${rows}</ul>
      <button type="button" onclick="window.print()">Print code cards</button>` : `<p class="muted">No students yet.</p>`}
    </section>

    <div class="cards print-only">${cards}</div>`);
}

function page(title, body) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(title)} · NoVA RAFT</title>
<style>
  :root { --navy:#1d3a5c; --sky:#a8cfe0; --red:#c9472b; --green:#3a8a5a; --cream:#f7f3ea; --line:#d8cdb5; --ink:#1d3557; --muted:#5a6b7d; }
  * { box-sizing: border-box; }
  body { margin:0; background:var(--cream); color:var(--ink); font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans Arabic",sans-serif; font-size:17px; line-height:1.5; }
  header { background:var(--navy); color:#fff; padding:14px 16px; font-weight:600; font-size:18px; }
  .stripes { display:flex; height:6px; } .stripes span { flex:1; }
  main { max-width:520px; margin:0 auto; padding:24px 16px 48px; }
  h1 { font-size:26px; margin:8px 0; } h2 { font-size:19px; margin:0 0 6px; }
  .center { text-align:center; }
  .center form { text-align:left; }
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
<header>NoVA RAFT</header>
<div class="stripes"><span style="background:#111"></span><span style="background:var(--red)"></span><span style="background:var(--green)"></span></div>
<main>${body}</main>
</body>
</html>`;
}

// An eight-point star, a shape found in Afghan tilework.
function star(size) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true">
    <g fill="#c9472b"><rect x="22" y="22" width="56" height="56"/><rect x="22" y="22" width="56" height="56" transform="rotate(45 50 50)"/></g>
    <circle cx="50" cy="50" r="16" fill="#f7f3ea"/><circle cx="50" cy="50" r="8" fill="#3a8a5a"/>
  </svg>`;
}

// =====================================================================
// Small helpers
// =====================================================================

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function html(body, status = 200) {
  return new Response(body, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}

function json(data) {
  return new Response(JSON.stringify(data), { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
}

function redirect(to, cookie) {
  const headers = { Location: to, "Cache-Control": "no-store" };
  if (cookie) headers["Set-Cookie"] = cookie;
  return new Response(null, { status: 303, headers });
}
