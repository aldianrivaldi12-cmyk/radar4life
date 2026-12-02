/* Picks the theme before the first paint. Light is the default; dark is a choice the visitor makes (button in the header). */
(function () {
  var d = false;
  try { d = localStorage.getItem("r4l-theme") === "dark"; } catch (e) {}
  document.documentElement.setAttribute("data-theme", d ? "dark" : "light");
  var m = document.querySelector('meta[name="theme-color"]');
  if (m) m.setAttribute("content", d ? "#060d18" : "#edf0f5");
  if (d) {
    var l = document.createElement("link");
    l.rel = "stylesheet"; l.id = "darkcss"; l.href = "/dark.css?v=6";
    document.head.appendChild(l);
  }
})();
