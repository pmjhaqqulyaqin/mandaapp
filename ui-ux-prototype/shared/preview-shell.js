(function (global) {
  'use strict';

  function initPreviewShell(config) {
    var params = new URLSearchParams(window.location.search);
    var isEmbed = params.get('embed') === '1';
    var startScreen = params.get('screen');
    if (startScreen && typeof config.onScreenParam === 'function') {
      config.onScreenParam(startScreen);
    }

    if (isEmbed || window.innerWidth < 860) {
      return { isEmbed: isEmbed };
    }

    var bar = document.createElement('div');
    bar.id = 'manda-preview-bar';
    bar.style.cssText = 'position:sticky;top:0;z-index:9000;background:#090D16;color:#E2E8F0;border-bottom:1px solid #1E293B;padding:8px 16px;display:flex;align-items:center;justify-content:space-between;gap:12px;font-family:Inter,system-ui,sans-serif;font-size:12px;flex-wrap:wrap;';

    bar.innerHTML = [
      '<div style="display:flex;align-items:center;gap:10px;min-width:0;">',
      '  <a href="../index.html" style="display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border-radius:8px;background:#1E293B;color:#F8FAFC;text-decoration:none;font-weight:600;white-space:nowrap;">' + MANDA_UI.icon('arrowLeft', 14) + ' Pusat Perbandingan</a>',
      '  <span style="font-weight:700;color:#fff;white-space:nowrap;">' + config.title + '</span>',
      '  <span style="color:#94A3B8;display:none;" class="vp-hint-desktop">• ' + config.subtitle + '</span>',
      '</div>',
      '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">',
      '  <span style="color:#94A3B8;font-size:11px;margin-right:4px;">Uji Layar:</span>',
      '  <button data-vp="desktop" class="vp-btn vp-active" style="display:inline-flex;align-items:center;gap:5px;padding:6px 10px;border-radius:8px;border:1px solid #334155;background:#2563EB;color:#fff;font-weight:600;cursor:pointer;font-size:12px;">' + MANDA_UI.icon('monitor', 14) + ' Desktop</button>',
      '  <button data-vp="768" class="vp-btn" style="display:inline-flex;align-items:center;gap:5px;padding:6px 10px;border-radius:8px;border:1px solid #334155;background:#1E293B;color:#CBD5E1;font-weight:600;cursor:pointer;font-size:12px;">' + MANDA_UI.icon('tablet', 14) + ' Tablet 768px</button>',
      '  <button data-vp="375" class="vp-btn" style="display:inline-flex;align-items:center;gap:5px;padding:6px 10px;border-radius:8px;border:1px solid #334155;background:#1E293B;color:#CBD5E1;font-weight:600;cursor:pointer;font-size:12px;">' + MANDA_UI.icon('smartphone', 14) + ' HP 375px</button>',
      '  <button data-vp="320" class="vp-btn" style="display:inline-flex;align-items:center;gap:5px;padding:6px 10px;border-radius:8px;border:1px solid #334155;background:#1E293B;color:#CBD5E1;font-weight:600;cursor:pointer;font-size:12px;">' + MANDA_UI.icon('smartphone', 14) + ' HP 320px</button>',
      '  <a href="../design-system.html" style="display:inline-flex;align-items:center;gap:5px;padding:6px 10px;border-radius:8px;border:1px solid #334155;background:transparent;color:#94A3B8;text-decoration:none;font-weight:600;margin-left:4px;">Design System</a>',
      '</div>'
    ].join('');

    document.body.insertBefore(bar, document.body.firstChild);

    var frameHost = null;
    var appRoot = document.getElementById('app-root');

    function setViewport(vp) {
      var btns = bar.querySelectorAll('.vp-btn');
      btns.forEach(function (b) {
        var active = b.getAttribute('data-vp') === vp;
        b.style.background = active ? '#2563EB' : '#1E293B';
        b.style.color = active ? '#FFFFFF' : '#CBD5E1';
      });

      if (vp === 'desktop') {
        if (frameHost) frameHost.style.display = 'none';
        if (appRoot) appRoot.style.display = '';
        return;
      }

      if (appRoot) appRoot.style.display = 'none';
      if (!frameHost) {
        frameHost = document.createElement('div');
        frameHost.style.cssText = 'min-height:calc(100vh - 50px);background:#0F172A;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;padding:24px 16px 40px;gap:12px;';
        document.body.appendChild(frameHost);
      }
      frameHost.style.display = 'flex';
      var width = parseInt(vp, 10);
      var height = vp === '768' ? 840 : vp === '320' ? 620 : 740;
      var currentScreen = typeof config.getCurrentScreen === 'function' ? config.getCurrentScreen() : 'dashboard';
      var iframeUrl = 'index.html?embed=1&screen=' + encodeURIComponent(currentScreen) + '&t=' + Date.now();
      frameHost.innerHTML = [
        '<div style="color:#94A3B8;font-size:12px;font-family:Inter,system-ui,sans-serif;display:flex;align-items:center;gap:10px;">',
        '  <span>Viewport Nyata: <strong style="color:#fff;">' + width + 'px × ' + height + 'px</strong></span>',
        '  <span>• Scroll & klik seluruh menu di dalam frame ini</span>',
        '</div>',
        '<div style="padding:' + (vp === '768' ? '14px' : '12px 10px') + ';background:#1E293B;border-radius:' + (vp === '768' ? '26px' : '34px') + ';box-shadow:0 28px 70px rgba(0,0,0,0.55);border:2px solid #334155;">',
        '  <iframe title="Preview ' + width + 'px" src="' + iframeUrl + '" style="width:' + width + 'px;height:' + height + 'px;border:0;border-radius:' + (vp === '768' ? '16px' : '24px') + ';background:#fff;display:block;"></iframe>',
        '</div>'
      ].join('');
    }

    bar.querySelectorAll('.vp-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setViewport(btn.getAttribute('data-vp'));
      });
    });

    return { isEmbed: false, setViewport: setViewport };
  }

  global.MANDA_PREVIEW = { init: initPreviewShell };
})(window);
