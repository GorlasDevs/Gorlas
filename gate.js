// ================= GORLAS VR-ONLY GATE =================
(function () {
  var SECRET = 'grls4';
  var KEY = 'gorlas-dev';

  // Visit the game with ?dev=YOURWORD once to unlock this device.
  // Visit with ?dev=off to lock it again.
  var params = new URLSearchParams(location.search);
  try {
    if (params.get('dev') === SECRET) localStorage.setItem(KEY, '1');
    if (params.get('dev') === 'off') localStorage.removeItem(KEY);
  } catch (e) {}

  var isDev = false;
  try { isDev = localStorage.getItem(KEY) === '1'; } catch (e) {}
  window.GORLAS_DEV = isDev;
  if (isDev) return;

  function block() {
    function show() {
      var d = document.createElement('div');
      d.style.cssText = 'position:fixed;inset:0;z-index:999999;background:#12301f;color:#fff;' +
        'display:flex;flex-direction:column;align-items:center;justify-content:center;' +
        'font-family:Arial,sans-serif;text-align:center;padding:20px';
      d.innerHTML = '<h1 style="font-size:48px;margin:0 0 16px">Gorlas</h1>' +
        '<p style="font-size:22px;max-width:480px">Gorlas is a VR-only game.<br>' +
        'Open this page in the Meta Quest browser to play!</p>';
      document.body.appendChild(d);
    }
    if (document.body) show(); else document.addEventListener('DOMContentLoaded', show);
  }

  // Only headsets that support immersive VR are allowed in
  if (navigator.xr && navigator.xr.isSessionSupported) {
    navigator.xr.isSessionSupported('immersive-vr').then(function (ok) {
      if (!ok) block();
    }).catch(block);
  } else {
    block();
  }
})();
