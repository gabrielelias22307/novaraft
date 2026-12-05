// Turn in button for NOVA RAFT activities.
// The site adds this to every activity automatically, so activity files
// do not need any changes.
//
// What gets sent:
//   - every answer box, choice and drop-down on the page, with its question
//   - and, if the activity has a function called novaraftAnswers(),
//     whatever that function returns (useful for drag-and-drops and games)
(function () {
  var match = location.pathname.match(/^\/m\/(\d+)/);
  if (!match) return;
  var materialId = Number(match[1]);
  var info = null;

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
    "body{padding-bottom:84px !important}";
  document.head.appendChild(css);

  var bar = document.createElement("div");
  bar.id = "nr-bar";
  bar.innerHTML = '<a id="nr-back" href="/">← Back</a><button id="nr-turnin" type="button">Turn in</button>';
  document.body.appendChild(bar);

  var msg = document.createElement("div");
  msg.id = "nr-msg";
  document.body.appendChild(msg);

  var btn = document.getElementById("nr-turnin");

  function stars(n) { return n > 0 ? new Array(n + 1).join("★") : ""; }

  function label() {
    if (!info) return;
    if (info.done) btn.textContent = "Turned in ✓ · Send again";
    else btn.textContent = "Turn in" + (info.stars ? " " + stars(info.stars) : "");
  }

  fetch("/api/material/" + materialId, { credentials: "same-origin" })
    .then(function (r) { return r.json(); })
    .then(function (d) {
      if (d.error) return;
      info = d;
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
    btn.textContent = "Sending…";
    fetch("/api/turnin", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ material_id: materialId, answers: collect() }),
    })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        btn.disabled = false;
        if (!d.ok) { show(d.message || "Something went wrong. Try again."); label(); return; }
        if (d.practice) { show(d.message); label(); return; }
        if (info) info.done = true;
        label();
        if (d.again) show("<b>Sent again ✓</b><br>Your new answers are saved. You have ★ " + d.total + " stars.");
        else if (d.earned) show("<b>Great work! +" + stars(d.earned) + "</b><br>You have ★ " + d.total + " stars.", 8000);
        else show("<b>Turned in ✓</b><br>Your answers are saved.");
      })
      .catch(function () {
        btn.disabled = false;
        label();
        show("Could not send. Check your internet and try again.");
      });
  });
})();
