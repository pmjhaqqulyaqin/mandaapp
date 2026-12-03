(function (global) {
  'use strict';

  var VIEWPORTS = [
    { key: '320', label: '320px', group: 'HP Kecil', w: 320, h: 620 },
    { key: '360', label: '360px', group: 'Android', w: 360, h: 720 },
    { key: '375', label: '375px', group: 'HP', w: 375, h: 740 },
    { key: '390', label: '390px', group: 'HP Modern', w: 390, h: 760 },
    { key: '430', label: '430px', group: 'HP Besar', w: 430, h: 780 },
    { key: '768', label: '768px', group: 'Tablet', w: 768, h: 860 },
    { key: '1366', label: '1366px', group: 'Laptop', w: 1366, h: 820 },
    { key: '1920', label: '1920px', group: 'Desktop FHD', w: 1920, h: 900 },
    { key: 'desktop', label: 'Full', group: 'Layar Penuh', w: 0, h: 0 },
  ];

  function initKbmPreview(config) {
    var params = new URLSearchParams(window.location.search);
    var isEmbed = params.get('embed') === '1';
    var startTab = params.get('tab');
    var startRole = params.get('role');
    if (startTab && typeof config.onTabParam === 'function') {
      config.onTabParam(startTab);
    }
    if (startRole && typeof config.onRoleParam === 'function') {
      config.onRoleParam(startRole);
    }

    if (isEmbed || window.innerWidth < 860) {
      return { isEmbed: isEmbed };
    }

    var bar = document.createElement('div');
    bar.id = 'kbm-preview-bar';
    bar.style.cssText = 'position:sticky;top:0;z-index:9000;background:#090D16;color:#E2E8F0;border-bottom:1px solid #1E293B;padding:8px 14px;display:flex;align-items:center;justify-content:space-between;gap:10px;font-family:Inter,system-ui,sans-serif;font-size:12px;flex-wrap:wrap;';

    var vpButtons = VIEWPORTS.map(function (v) {
      var active = v.key === 'desktop';
      return '<button data-vp="' + v.key + '" class="kvp-btn" title="' + v.group + '" style="display:inline-flex;align-items:center;gap:4px;padding:5px 9px;border-radius:7px;border:1px solid #334155;background:' + (active ? '#059669' : '#1E293B') + ';color:' + (active ? '#FFFFFF' : '#CBD5E1') + ';font-weight:600;cursor:pointer;font-size:11.5px;white-space:nowrap;">' + v.label + '</button>';
    }).join('');

    bar.innerHTML = [
      '<div style="display:flex;align-items:center;gap:8px;min-width:0;">',
      '  <a href="../index.html" style="display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border-radius:8px;background:#1E293B;color:#F8FAFC;text-decoration:none;font-weight:600;white-space:nowrap;">' + MANDA_UI.icon('arrowLeft', 14) + ' Galeri KBM</a>',
      '  <span style="font-weight:700;color:#fff;white-space:nowrap;">' + config.title + '</span>',
      '</div>',
      '<div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">',
      '  <span style="color:#94A3B8;font-size:11px;margin-right:2px;">Uji Viewport:</span>',
      vpButtons,
      '</div>'
    ].join('');

    document.body.insertBefore(bar, document.body.firstChild);

    var frameHost = null;
    var appRoot = document.getElementById('app-root');

    function setViewport(vpKey) {
      var spec = VIEWPORTS.find(function (v) { return v.key === vpKey; }) || VIEWPORTS[VIEWPORTS.length - 1];
      bar.querySelectorAll('.kvp-btn').forEach(function (b) {
        var active = b.getAttribute('data-vp') === spec.key;
        b.style.background = active ? '#059669' : '#1E293B';
        b.style.color = active ? '#FFFFFF' : '#CBD5E1';
      });

      if (spec.key === 'desktop') {
        if (frameHost) frameHost.style.display = 'none';
        if (appRoot) appRoot.style.display = '';
        return;
      }

      if (appRoot) appRoot.style.display = 'none';
      if (!frameHost) {
        frameHost = document.createElement('div');
        frameHost.style.cssText = 'min-height:calc(100vh - 48px);background:#0F172A;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;padding:20px 16px 40px;gap:12px;overflow-x:auto;';
        document.body.appendChild(frameHost);
      }
      frameHost.style.display = 'flex';
      var currentTab = typeof config.getCurrentTab === 'function' ? config.getCurrentTab() : 'dashboard';
      var currentRole = typeof config.getCurrentRole === 'function' ? config.getCurrentRole() : 'guru';
      var iframeUrl = 'index.html?embed=1&tab=' + encodeURIComponent(currentTab) + '&role=' + encodeURIComponent(currentRole) + '&t=' + Date.now();
      var isPhone = spec.w <= 480;
      frameHost.innerHTML = [
        '<div style="color:#94A3B8;font-size:12px;font-family:Inter,system-ui,sans-serif;display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:center;">',
        '  <span>Viewport Nyata: <strong style="color:#fff;">' + spec.w + 'px × ' + spec.h + 'px</strong> (' + spec.group + ')</span>',
        '  <span id="kvp-overflow-badge" style="padding:2px 8px;border-radius:999px;background:#1E293B;color:#94A3B8;font-weight:700;">Memeriksa overflow...</span>',
        '</div>',
        '<div style="padding:' + (isPhone ? '10px 8px' : '12px') + ';background:#1E293B;border-radius:' + (isPhone ? '28px' : '18px') + ';box-shadow:0 24px 60px rgba(0,0,0,0.55);border:2px solid #334155;">',
        '  <iframe id="kvp-iframe" title="Preview ' + spec.w + 'px" src="' + iframeUrl + '" style="width:' + spec.w + 'px;height:' + spec.h + 'px;border:0;border-radius:' + (isPhone ? '20px' : '12px') + ';background:#fff;display:block;"></iframe>',
        '</div>'
      ].join('');

      var iframe = document.getElementById('kvp-iframe');
      var badge = document.getElementById('kvp-overflow-badge');
      iframe.addEventListener('load', function () {
        setTimeout(function () {
          try {
            var doc = iframe.contentDocument;
            var sw = doc.documentElement.scrollWidth;
            var cw = doc.documentElement.clientWidth;
            if (sw <= cw) {
              badge.textContent = '✓ Zero Horizontal Overflow (' + sw + '/' + cw + 'px)';
              badge.style.background = 'rgba(16,185,129,0.18)';
              badge.style.color = '#34D399';
            } else {
              badge.textContent = '⚠ Overflow +' + (sw - cw) + 'px (' + sw + '/' + cw + 'px)';
              badge.style.background = 'rgba(239,68,68,0.22)';
              badge.style.color = '#FCA5A5';
            }
          } catch (e) {
            badge.textContent = 'Preview Aktif';
          }
        }, 120);
      });
    }

    bar.querySelectorAll('.kvp-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setViewport(btn.getAttribute('data-vp'));
      });
    });

    return { isEmbed: false, setViewport: setViewport };
  }

  global.KBM_PREVIEW = { init: initKbmPreview, VIEWPORTS: VIEWPORTS };
})(window);
