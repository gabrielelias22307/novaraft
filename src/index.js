// NOVA RAFT student site — the "front door".
// Every page goes through here first. It checks the password,
// knows who is visiting (star code or name), and then shows the page.
//
// The three passwords are saved in Cloudflare (Settings > Variables and Secrets):
//   STUDENT_PASSWORD, VOLUNTEER_PASSWORD, LEADER_PASSWORD

import { page, esc, html, json, redirect } from "./ui.js";
import { LANGS, tr, langFromRequest } from "./i18n.js";
import { learnRoutes } from "./learn.js";
import { starsRoutes } from "./stars.js";
import { deskRoutes } from "./desk.js";
import { dastarkhanRoutes } from "./dastarkhan.js";

const COOKIE = "nr_session";
const ONE_YEAR = 60 * 60 * 24 * 365;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    // The logo shows on the password page, so it is open to everyone.
    if (path.startsWith("/brand/")) return env.ASSETS.fetch(request);

    if (path === "/robots.txt") {
      return new Response("User-agent: *\nDisallow: /\n", { headers: { "Content-Type": "text/plain" } });
    }

    // Language buttons (English, Dari, Pashto, Spanish). Remembered on this phone.
    if (path === "/lang") {
      const to = LANGS[url.searchParams.get("to")] ? url.searchParams.get("to") : "en";
      let back = url.searchParams.get("back") || "/";
      if (!back.startsWith("/") || back.startsWith("//")) back = "/";
      return redirect(back, `nr_lang=${to}; Path=/; Max-Age=${ONE_YEAR}; Secure; SameSite=Lax`);
    }

    const lang = langFromRequest(request);
    const visitor = { lang, path: path + url.search };

    if (!passwordsReady(env)) {
      return html(page("Almost ready", `
        <h1>Almost ready</h1>
        <p>The site's passwords have not been set up yet. A leader needs to add them in Cloudflare.</p>`, visitor), 503);
    }

    const session = await readSession(request, env);

    // ---------- Password page ----------
    if (path === "/login") {
      if (request.method === "POST") return handleLogin(request, env, visitor);
      return html(loginPage(visitor));
    }

    if (path === "/logout") {
      return redirect("/login", clearCookie());
    }

    // Everything below needs a password first.
    if (!session) return redirect("/login");

    // ---------- Who are you? (star code or name) ----------
    if (path === "/me") {
      if (request.method === "POST") return handleMe(request, env, session, visitor);
      return html(mePage(session.r, visitor));
    }

    // Students need a working star code. Adults need a name.
    const who = await checkIdentity(env, session);
    if (!who) return redirect("/me");
    who.lang = lang;
    who.path = visitor.path;

    if (path === "/api/me") {
      return json({ role: who.role, name: who.name, code: who.role === "student" ? who.code : null });
    }

    // ---------- Leader pages ----------
    if (path === "/desk/codes") {
      if (who.role !== "leader") return html(page("Leaders only", `<h1>Leaders only</h1><p>This page is for Gabriel and Dan.</p><p><a href="/">Go home</a></p>`, who), 403);
      if (request.method === "POST") return handleCodes(request, env);
      return html(await codesPage(env, url.searchParams.get("made"), who));
    }

    // ---------- Each part of the site ----------
    for (const routes of [learnRoutes, starsRoutes, deskRoutes, dastarkhanRoutes]) {
      const res = await routes(request, env, who, url);
      if (res) return res;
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

async function handleLogin(request, env, visitor) {
  const form = await request.formData();
  const typed = String(form.get("password") || "").trim();
  let role = null;
  if (await same(typed, env.LEADER_PASSWORD)) role = "leader";
  else if (await same(typed, env.VOLUNTEER_PASSWORD)) role = "volunteer";
  else if (await same(typed, env.STUDENT_PASSWORD)) role = "student";

  if (!role) return html(loginPage(visitor, tr(visitor.lang, "bad_password")), 401);

  const cookie = await makeCookie(env, { r: role });
  return redirect("/me", cookie);
}

async function handleMe(request, env, session, visitor) {
  const form = await request.formData();

  if (session.r === "student") {
    const typed = String(form.get("code") || "");
    const key = codeKey(typed);
    const row = key
      ? await env.DB.prepare("SELECT code, first_name FROM students WHERE code_lower = ? AND active = 1").bind(key).first()
      : null;
    if (!row) return html(mePage("student", visitor, tr(visitor.lang, "code_not_found")), 400);
    const cookie = await makeCookie(env, { r: "student", c: row.code, n: row.first_name });
    return redirect("/", cookie);
  }

  const name = String(form.get("name") || "").replace(/\s+/g, " ").trim().slice(0, 40);
  if (!name) return html(mePage(session.r, visitor, "Please type your name."), 400);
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

function loginPage(visitor, error = "") {
  const t = (k, v) => tr(visitor.lang, k, v);
  return page(t("welcome"), `
    <div class="center">
      <img class="logo" src="/brand/logo.jpg" alt="Fresh Start Refugee · NoVA RAFT" width="320" height="223">
      <h1>${t("welcome")}</h1>
      <p class="muted">${t("type_password")}</p>
      ${error ? `<p class="error">${esc(error)}</p>` : ""}
      <form method="post" action="/login">
        <label for="password">${t("password")}</label>
        <input id="password" name="password" type="password" autocomplete="current-password" dir="ltr" required autofocus>
        <button type="submit">${t("come_in")}</button>
      </form>
    </div>`, visitor);
}

function mePage(role, visitor, error = "") {
  const t = (k, v) => tr(visitor.lang, k, v);
  if (role === "student") {
    return page(t("your_star_code"), `
      <div class="center">
        <img class="logo" src="/brand/logo.jpg" alt="Fresh Start Refugee · NoVA RAFT" width="320" height="223">
        <h1>${t("your_star_code")}</h1>
        <p class="muted">${t("type_code", { example: '<b class="nowrap" dir="ltr">Ahmad-27</b>' })}</p>
        ${error ? `<p class="error">${esc(error)}</p>` : ""}
        <form method="post" action="/me">
          <label for="code">${t("star_code")}</label>
          <input id="code" name="code" autocomplete="off" autocapitalize="words" spellcheck="false" dir="ltr" required autofocus>
          <button type="submit">${t("start")}</button>
        </form>
        <p class="small"><a href="/logout">${t("wrong_password_back")}</a></p>
      </div>`, visitor);
  }
  const label = role === "leader" ? "Leader" : "Volunteer";
  return page("Your name", `
    <div class="center">
      <img class="logo" src="/brand/logo.jpg" alt="Fresh Start Refugee · NoVA RAFT" width="320" height="223">
      <h1>Welcome, ${label}</h1>
      <p class="muted">Type your name the way students should see it, like <b>Ms. Laura</b>.</p>
      ${error ? `<p class="error">${esc(error)}</p>` : ""}
      <form method="post" action="/me">
        <label for="name">Your name</label>
        <input id="name" name="name" maxlength="40" autocomplete="name" required autofocus>
        <button type="submit">Start</button>
      </form>
      <p class="small"><a href="/logout">Wrong password? Go back</a></p>
    </div>`, visitor);
}

async function codesPage(env, madeParam, who) {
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
      <div class="card-top">Fresh Start Refugee · NoVA RAFT<br>Star code</div>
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

    <div class="cards print-only">${cards}</div>`, who);
}
