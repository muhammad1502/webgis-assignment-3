// Runs before first paint so the page never flashes the wrong theme.
(function () {
  var mode = null;
  try { mode = localStorage.getItem('theme-mode'); } catch (e) { /* storage blocked */ }
  if (mode !== 'light' && mode !== 'dark') {
    mode = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  var root = document.documentElement;
  root.setAttribute('data-theme', mode);
  root.style.background = mode === 'dark' ? '#000000' : '#ffffff';
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', mode === 'dark' ? '#161617' : '#fafafc');
})();
