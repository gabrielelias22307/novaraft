// Turn in button for NOVA RAFT activities.
// The site adds this to every activity automatically, so activity files
// do not need any changes.
//
// What gets sent:
//   - every answer box, choice and drop-down on the page, with its question
//   - and, if the activity has a function called novaraftAnswers(),
//     whatever that function returns (useful for drag-and-drops and games)
(function () {
  // The activity number comes from /m/12 or from ?m=12 (files opened from their own folder).
  var match = location.pathname.match(/^\/m\/(\d+)/) || location.search.match(/[?&]m=(\d+)/);
  if (!match) return;
  var materialId = Number(match[1]);
  var info = null;
  // Words in the student's language come from the site; English until they arrive.
  var words = {
    k_back: "Back", k_turnin: "Turn in", k_done: "Turned in ✓ · Send again", sending: "Sending…",
    k_great: "Great work! +{stars}", k_have: "You have ★ {n} stars.", k_again: "Sent again ✓",
    k_saved_new: "Your new answers are saved.", k_turned: "Turned in ✓", k_saved: "Your answers are saved.",
    k_fail: "Could not send. Check your internet and try again."
  };
  function W(key, vars) {
    var s = words[key] || key;
    for (var k in vars || {}) s = s.split("{" + k + "}").join(vars[k]);
    return s;
  }

  var css = document.createElement("style");
  css.textContent =
    "#nr-bar{position:fixed;left:0;right:0;bottom:0;z-index:2147483000;display:flex;gap:10px;align-items:center;" +
    "padding:10px 12px calc(10px + env(safe-area-inset-bottom));background:#1d3a5c;box-shadow:0 -2px 8px rgba(0,0,0,.2);" +
    "font:600 16px system-ui,-apple-system,'Segoe UI',Roboto,sans-serif}" +
    "#nr-bar a{color:#fff;text-decoration:none;padding:10px 8px;white-space:nowrap}" +
    "#nr-bar button{flex:1;border:0;border-radius:10px;padding:13px;background:#3a8a5a;color:#fff;font:inherit;font-size:17px;cursor:pointer}" +
    "#nr-bar button:disabled{opacity:.6}" +
    "#nr-msg{position:fixed;left:12px;right:12px;bottom:84px;z-index:2147483001;background:#fff;color:#1d3557;border-radius:12px;" +
    "padding:14px 16px;box-shadow:0 4px 18px rgba(0,0,0,.25);font:16px/1.4 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;display:none}" +
    "#nr-msg b{font-size:18px}" +
    "html.nr-pad body{padding-bottom:84px !important}" +
    // Game mode: for full-screen games the bar hides behind a round ★ button students can drag anywhere.
    "#nr-fab{position:fixed;z-index:2147483000;width:48px;height:48px;border-radius:50%;border:3px solid #fff;background:#3a8a5a;color:#fff;" +
    "font:700 22px/1 system-ui,sans-serif;box-shadow:0 2px 10px rgba(0,0,0,.45);display:none;touch-action:none;cursor:grab;padding:0}" +
    "html.nr-game #nr-fab{display:block}" +
    "html.nr-game #nr-bar{display:none}" +
    "html.nr-game.nr-open #nr-bar{display:flex}" +
    "html.nr-game.nr-open #nr-fab{display:none}" +
    "#nr-close{display:none;flex:none !important;background:transparent !important;font-size:22px !important;padding:8px 10px !important}" +
    "html.nr-game #nr-close{display:block}" +
    "html.nr-game:not(.nr-open) #nr-msg{bottom:auto;top:12px}";
  document.documentElement.classList.add("nr-pad");
  document.head.appendChild(css);

  var bar = document.createElement("div");
  bar.id = "nr-bar";
  bar.innerHTML = '<a id="nr-back" href="/"></a><button id="nr-turnin" type="button"></button><button id="nr-close" type="button" aria-label="Close">✕</button>';
  document.body.appendChild(bar);

  var msg = document.createElement("div");
  msg.id = "nr-msg";
  msg.setAttribute("dir", "auto");
  document.body.appendChild(msg);

  var btn = document.getElementById("nr-turnin");

  function stars(n) { return n > 0 ? new Array(n + 1).join("★") : ""; }

  var game = false;

  function label() {
    var rtl = document.documentElement.dir === "rtl" || /^(fa|ps)/.test(info && info.lang || "");
    var back = document.getElementById("nr-back");
    back.textContent = (rtl ? "→ " : "← ") + W("k_back");
    if (info && info.done) btn.textContent = W("k_done");
    else btn.textContent = W("k_turnin") + (info && info.stars ? " " + stars(info.stars) : "");
    fab.textContent = info && info.done ? "✓" : "★";
    fab.setAttribute("aria-label", W("k_turnin"));
  }

  // ---- Keep the bar from covering game buttons ----
  var fab = document.createElement("button");
  fab.id = "nr-fab";
  fab.type = "button";
  document.body.appendChild(fab);

  function hits(a, b) { return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top; }
  function isFixed(el) {
    for (; el && el !== document.body; el = el.parentElement) {
      var p = getComputedStyle(el).position;
      if (p === "fixed" || p === "sticky") return true;
    }
    return false;
  }
  function controls() {
    var els = document.querySelectorAll("button,a[href],input,select,textarea,[onclick],[role=button]");
    var out = [];
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (bar.contains(el) || msg.contains(el) || el === fab || !el.getClientRects().length) continue;
      var cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none" || cs.pointerEvents === "none") continue;
      out.push(el);
    }
    return out;
  }
  // Is something the student can tap stuck under the bar (scrolling will not uncover it)?
  function stuckUnderBar() {
    var r = bar.getBoundingClientRect();
    var atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
    return controls().some(function (el) { return hits(el.getBoundingClientRect(), r) && (atBottom || isFixed(el)); });
  }
  function placeFab(x, y) {
    x = Math.max(4, Math.min(window.innerWidth - 52, x));
    y = Math.max(4, Math.min(window.innerHeight - 52, y));
    fab.style.left = x + "px"; fab.style.top = y + "px";
  }
  // Look along all four edges for a spot with nothing to tap under it.
  function bestSpot() {
    var w = window.innerWidth, h = window.innerHeight, m = 6, step = 24, spots = [];
    for (var y = h - 52 - m; y >= m; y -= step) spots.push([w - 48 - m, y]);
    for (var y2 = h - 52 - m; y2 >= m; y2 -= step) spots.push([m, y2]);
    for (var x = w - 48 - m; x >= m; x -= step) { spots.push([x, m]); spots.push([x, h - 48 - m]); }
    var rects = controls().map(function (el) { return el.getBoundingClientRect(); });
    var best = null;
    for (var i = 0; i < spots.length; i++) {
      var r = { left: spots[i][0] - 4, top: spots[i][1] - 4, right: spots[i][0] + 52, bottom: spots[i][1] + 52 };
      var n = 0;
      for (var j = 0; j < rects.length; j++) if (hits(rects[j], r)) n++;
      if (!best || n < best.n) best = { n: n, x: spots[i][0], y: spots[i][1] };
      if (n === 0) break;
    }
    return best;
  }
  function savedPos() {
    try { return JSON.parse(localStorage.getItem("nr-kit-pos") || "null"); } catch (e) { return null; }
  }
  function goGame() {
    game = true;
    var root = document.documentElement;
    root.classList.remove("nr-pad");
    root.classList.add("nr-game");
    var pos = savedPos();
    if (pos) placeFab(pos.x * window.innerWidth, pos.y * window.innerHeight);
    else { var b = bestSpot(); placeFab(b.x, b.y); }
  }
  function check() { if (!game && stuckUnderBar()) goGame(); }
  setTimeout(check, 800);
  var checker = setInterval(function () { if (game) clearInterval(checker); else check(); }, 1200);
  window.addEventListener("resize", function () {
    if (game) placeFab(parseFloat(fab.style.left) || 0, parseFloat(fab.style.top) || 0);
  });

  // Tap the ★ to open the bar. Drag it to move it. Its place is remembered on this phone.
  var drag = null;
  fab.addEventListener("pointerdown", function (e) {
    drag = { sx: e.clientX, sy: e.clientY, x: fab.offsetLeft, y: fab.offsetTop, moved: false };
    fab.setPointerCapture(e.pointerId);
  });
  fab.addEventListener("pointermove", function (e) {
    if (!drag) return;
    var dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (Math.abs(dx) + Math.abs(dy) > 6) drag.moved = true;
    if (drag.moved) placeFab(drag.x + dx, drag.y + dy);
  });
  fab.addEventListener("pointerup", function () {
    if (!drag) return;
    var moved = drag.moved;
    drag = null;
    if (moved) {
      try { localStorage.setItem("nr-kit-pos", JSON.stringify({ x: fab.offsetLeft / window.innerWidth, y: fab.offsetTop / window.innerHeight })); } catch (e) {}
    } else {
      document.documentElement.classList.add("nr-open");
    }
  });
  document.getElementById("nr-close").addEventListener("click", function () {
    document.documentElement.classList.remove("nr-open");
  });
  label();

  fetch("/api/material/" + materialId, { credentials: "same-origin" })
    .then(function (r) { return r.json(); })
    .then(function (d) {
      if (d.error) return;
      info = d;
      if (d.words) for (var k in d.words) words[k] = d.words[k];
      document.getElementById("nr-back").href = d.lessonId ? "/l/" + d.lessonId : "/";
      label();
    })
    .catch(function () {});

  function questionFor(el, n) {
    if (el.getAttribute("aria-label")) return el.getAttribute("aria-label");
    if (el.id) {
      var lab = document.querySelector('label[for="' + CSS.escape(el.id) + '"]');
      if (lab && lab.textContent.trim()) return lab.textContent.trim();
    }
    var wrap = el.closest("label");
    if (wrap && wrap.textContent.trim()) return wrap.textContent.trim();
    if (el.placeholder) return el.placeholder;
    if (el.name) return el.name;
    return "Question " + n;
  }

  function collect() {
    var fields = [];
    var seenGroups = {};
    var n = 0;
    var els = document.querySelectorAll("input, textarea, select");
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (bar.contains(el)) continue;
      var t = (el.type || "").toLowerCase();
      if (["hidden", "password", "file", "button", "submit", "reset", "image"].indexOf(t) >= 0) continue;
      n++;
      if (t === "radio") {
        var group = el.name || ("r" + i);
        if (seenGroups[group]) continue;
        seenGroups[group] = true;
        var picked = document.querySelector('input[type=radio][name="' + CSS.escape(group) + '"]:checked');
        var q = el.closest("fieldset") && el.closest("fieldset").querySelector("legend");
        fields.push({ q: q ? q.textContent.trim() : group, a: picked ? questionFor(picked, n) : "" });
        continue;
      }
      if (t === "checkbox") {
        if (el.checked) fields.push({ q: questionFor(el, n), a: "✓ checked" });
        continue;
      }
      var a = el.tagName === "SELECT" && el.selectedIndex >= 0 ? el.options[el.selectedIndex].text : el.value;
      fields.push({ q: questionFor(el, n), a: String(a || "").slice(0, 5000) });
    }
    var custom = null;
    if (typeof window.novaraftAnswers === "function") {
      try { custom = window.novaraftAnswers(); } catch (e) { custom = "(could not read activity results)"; }
    }
    return { title: document.title, fields: fields.slice(0, 80), custom: custom };
  }

  function show(html, ms) {
    msg.innerHTML = html;
    msg.style.display = "block";
    clearTimeout(show.t);
    show.t = setTimeout(function () { msg.style.display = "none"; }, ms || 6000);
  }

  btn.addEventListener("click", function () {
    btn.disabled = true;
    btn.textContent = W("sending");
    fetch("/api/turnin", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ material_id: materialId, answers: collect() }),
    })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        btn.disabled = false;
        if (!d.ok) { show(d.message || W("k_fail")); label(); return; }
        if (d.practice) { show(d.message); label(); return; }
        if (info) info.done = true;
        label();
        if (game) setTimeout(function () { document.documentElement.classList.remove("nr-open"); }, 2500);
        if (d.again) show("<b>" + W("k_again") + "</b><br>" + W("k_saved_new") + " " + W("k_have", { n: d.total }));
        else if (d.earned) show("<b>" + W("k_great", { stars: stars(d.earned) }) + "</b><br>" + W("k_have", { n: d.total }), 8000);
        else show("<b>" + W("k_turned") + "</b><br>" + W("k_saved"));
      })
      .catch(function () {
        btn.disabled = false;
        label();
        show(W("k_fail"));
      });
  });
})();
