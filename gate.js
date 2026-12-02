// ================= GORLAS VR-ONLY GATE =================
(function () {
  var SECRET = 'GRLS4';            // <-- your developer code (change it any time)
  var KEY = 'gorlas-dev';

  // Optional: visit the game with ?dev=off at the end to lock this device again.
  try {
    var params = new URLSearchParams(location.search);
    if (params.get('dev') === 'off') localStorage.removeItem(KEY);
  } catch (e) {}

  var isDev = false;
  try { isDev = localStorage.getItem(KEY) === '1'; } catch (e) {}
  window.GORLAS_DEV = isDev;
  if (isDev) return;

  function show() {
    var d = document.createElement('div');
    d.style.cssText = 'position:fixed;inset:0;z-index:999999;background:#12301f;color:#fff;' +
      'display:flex;flex-direction:column;align-items:center;justify-content:center;' +
      'font-family:Arial,sans-serif;text-align:center;padding:20px';
    d.innerHTML =
      '<h1 style="font-size:48px;margin:0 0 16px">Gorlas</h1>' +
      '<p style="font-size:22px;max-width:480px">Gorlas is a VR-only game.<br>' +
      'Open this page in the Meta Quest browser to play!</p>' +
      '<button id="devOpen" style="margin-top:40px;background:none;border:1px solid #3b6b4f;' +
      'color:#6fa588;padding:6px 14px;border-radius:6px;font-size:14px;cursor:pointer">' +
      'Developer access</button>' +
      '<div id="devBox" style="display:none;margin-top:40px">' +
      '<input id="devInput" type="password" placeholder="Developer code" autocomplete="off" ' +
      'style="padding:10px;font-size:18px;border-radius:6px;border:none;width:200px"> ' +
      '<button id="devGo" style="padding:10px 16px;font-size:18px;border-radius:6px;border:none;' +
      'background:#2fb36b;color:#fff;cursor:pointer">Enter</button>' +
      '<p id="devMsg" style="color:#ff9f9f;height:20px;margin-top:10px"></p></div>';
    document.body.appendChild(d);

    var openBtn = document.getElementById('devOpen');
    var box = document.getElementById('devBox');
    var input = document.getElementById('devInput');
    var msg = document.getElementById('devMsg');

    openBtn.addEventListener('click', function () {
      openBtn.style.display = 'none';
      box.style.display = 'block';
      input.focus();
    });

    function submit() {
      if (input.value === SECRET) {
        try { localStorage.setItem(KEY, '1'); } catch (e) {}
        location.reload();
      } else {
        msg.textContent = 'Wrong code';
        input.value = '';
      }
    }
    document.getElementById('devGo').addEventListener('click', submit);
    input.addEventListener('keydown', function (e) {
      e.stopPropagation();
      if (e.key === 'Enter') submit();
    });
  }

  function block() {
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
