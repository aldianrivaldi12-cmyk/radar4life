/* Picks the theme before the first paint. Light is the default; dark is a choice the visitor makes (button in the header). */
(function () {
  // Marks that scripts run, so the plain-text copy for search engines stays hidden. It lives here because the page policy blocks inline scripts.
  document.documentElement.classList.add("js");
  var d = false;
  try { d = localStorage.getItem("r4l-theme") === "dark"; } catch (e) {}
  document.documentElement.setAttribute("data-theme", d ? "dark" : "light");
  var m = document.querySelector('meta[name="theme-color"]');
  if (m) m.setAttribute("content", d ? "#060d18" : "#edf0f5");
  if (d) {
    var l = document.createElement("link");
    l.rel = "stylesheet"; l.id = "darkcss"; l.href = "/dark.css?v=7";
    document.head.appendChild(l);
  }
})();

// During an update a page can ask for a file that has just been replaced, and would stay empty. It then loads itself again, up to three times, a little later each time.
(function () {
  function again() {
    var n = 0;
    try { n = Number(sessionStorage.getItem("r4l_again") || 0); } catch (e) { return; }
    if (n >= 3) return;
    try { sessionStorage.setItem("r4l_again", String(n + 1)); } catch (e) { return; }
    setTimeout(function () { location.reload(); }, 700 + n * 2500);
  }
  window.addEventListener("error", function (e) {
    var t = e.target, u = t && (t.src || t.href);
    if (u && /\/assets\/(main|client)-/.test(u)) again();
  }, true);
  // A missing style sheet can fail before this script listens, and the server may answer it with a page: look for it once everything has settled.
  window.addEventListener("load", function () {
    var l = document.querySelectorAll('link[rel="stylesheet"][href*="/assets/"]');
    for (var i = 0; i < l.length; i++) { var ok = false; try { ok = !!l[i].sheet && l[i].sheet.cssRules.length > 0; } catch (e) { ok = !!l[i].sheet; } if (!ok) { again(); return; } }
    setTimeout(function () { var r = document.getElementById("root"); if (r && r.childElementCount) { try { sessionStorage.removeItem("r4l_again"); } catch (e) { /* storage off */ } } }, 4000);
  });
})();
