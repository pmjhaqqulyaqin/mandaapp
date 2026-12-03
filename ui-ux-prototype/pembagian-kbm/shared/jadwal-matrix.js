(function (global) {
  'use strict';

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function injectMatrixStyles() {
    if (document.getElementById('jadwal-matrix-styles')) return;
    var st = document.createElement('style');
    st.id = 'jadwal-matrix-styles';
    st.textContent = [
      '.desktop-kbm-shell { display: none; }',
      '.mobile-kbm-shell { display: block; }',
      '@media (min-width: 768px) {',
      '  .desktop-kbm-shell { display: block; }',
      '  .mobile-kbm-shell { display: none !important; }',
      '}',
      '.dk-page { max-width: 1280px; margin: 0 auto; padding: 18px 20px 44px; font-family: Inter, system-ui, sans-serif; color: #0F172A; }',
      '.dk-top-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 14px; }',
      '.dk-title { margin: 0; font-size: 20px; font-weight: 800; background: linear-gradient(to right, #059669, #0D9488); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }',
      '.dk-sub { margin: 2px 0 0; font-size: 12px; color: #4A6156; }',
      '.dk-sem-pill { padding: 7px 13px; border-radius: 12px; border: 1px solid #DCE5E0; background: #fff; font-size: 12px; font-weight: 700; color: #065F46; }',
      '.dk-card { background: #fff; border: 1px solid #DCE5E0; border-radius: 16px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.05); }',
      '.dk-tabs { display: flex; align-items: center; gap: 6px; padding: 10px 16px; background: #F8FAF9; border-bottom: 1px solid #DCE5E0; }',
      '.dk-tab { border: 0; background: transparent; padding: 8px 13px; border-radius: 12px; font-size: 12px; font-weight: 700; color: #475569; display: inline-flex; align-items: center; gap: 7px; cursor: pointer; }',
      '.dk-tab.active { background: #D1FAE5; color: #065F46; }',
      '.dk-body { padding: 16px; }',
      '.dk-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 10px; }',
      '.dk-toggle-group { display: inline-flex; border: 1px solid #E5E7EB; border-radius: 8px; overflow: hidden; }',
      '.dk-toggle-btn { border: 0; padding: 6px 12px; font-size: 11px; font-weight: 600; cursor: pointer; background: #fff; color: #4B5563; }',
      '.dk-toggle-btn.active { background: #F59E0B; color: #fff; }',
      '.dk-level-btn { padding: 4px 10px; font-size: 11px; font-weight: 600; border-radius: 8px; border: 1px solid #E5E7EB; background: #fff; color: #6B7280; cursor: pointer; }',
      '.dk-level-btn.active { background: #FEF3C7; color: #B45309; border-color: #FCD34D; }',
      '.dk-btn-gen { padding: 7px 12px; font-size: 12px; font-weight: 600; border-radius: 8px; border: 0; background: linear-gradient(to right, #F59E0B, #F97316); color: #fff; display: inline-flex; align-items: center; gap: 6px; cursor: pointer; }',
      '.dk-btn-sync { padding: 7px 12px; font-size: 12px; font-weight: 600; border-radius: 8px; border: 0; background: #10B981; color: #fff; display: inline-flex; align-items: center; gap: 6px; cursor: pointer; }',
      '.dk-btn-more { padding: 7px 12px; font-size: 12px; font-weight: 600; border-radius: 8px; border: 1px solid #E5E7EB; background: #fff; color: #374151; display: inline-flex; align-items: center; gap: 4px; cursor: pointer; }',
      '.dk-stats-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 10px; font-size: 11px; color: #9CA3AF; }',
      '.dk-stats-left { display: flex; align-items: center; gap: 16px; }',
      '.dk-stats-left strong { color: #374151; }',
      '.dk-btn-quality { padding: 4px 10px; font-size: 10px; font-weight: 600; border-radius: 8px; border: 1px solid #DDD6FE; background: #F5F3FF; color: #7C3AED; cursor: pointer; }',
      '.dk-btn-fs { padding: 4px 10px; font-size: 10px; font-weight: 600; border-radius: 8px; border: 1px solid #E5E7EB; background: #F9FAFB; color: #4B5563; display: inline-flex; align-items: center; gap: 4px; cursor: pointer; }',
      '.dk-matrix-wrap { overflow: auto; border-radius: 12px; border: 1px solid #E5E7EB; max-height: 540px; background: #fff; }',
      '.dk-matrix-wrap.fullscreen { position: fixed; inset: 0; z-index: 9500; max-height: none; border-radius: 0; border: 0; }',
      'table.dk-table { width: 100%; border-collapse: collapse; font-size: 11px; }',
      'table.dk-table thead th { position: sticky; top: 0; z-index: 20; background: #F3F4F6; padding: 10px 4px; text-align: center; font-weight: 600; color: #6B7280; border-right: 1px solid #E5E7EB; border-bottom: 1px solid #E5E7EB; font-size: 10px; min-width: 110px; }',
      'table.dk-table th.col-hari { left: 0; z-index: 30; width: 40px; min-width: 40px; }',
      'table.dk-table th.col-jam { left: 40px; z-index: 30; width: 40px; min-width: 40px; }',
      'table.dk-table th.col-jam-only { left: 0; z-index: 30; width: 44px; min-width: 44px; }',
      'table.dk-table td.cell-hari { position: sticky; left: 0; z-index: 10; background: #F9FAFB; padding: 4px; text-align: center; font-weight: 700; font-size: 10px; color: #9CA3AF; border-right: 1px solid #E5E7EB; writing-mode: vertical-rl; text-orientation: mixed; transform: rotate(180deg); letter-spacing: 2px; }',
      'table.dk-table td.cell-jam { position: sticky; left: 40px; z-index: 10; background: #fff; padding: 4px 8px; text-align: center; font-weight: 700; color: #6B7280; border-right: 1px solid #E5E7EB; width: 40px; }',
      'table.dk-table td.cell-jam-only { position: sticky; left: 0; z-index: 10; background: #fff; padding: 4px 8px; text-align: center; font-weight: 700; color: #6B7280; border-right: 1px solid #E5E7EB; }',
      'table.dk-table td.cell-slot { padding: 2px; border-right: 1px solid #F3F4F6; vertical-align: top; }',
      'table.dk-table tr.row-day-start { border-top: 1px solid #D1D5DB; }',
      'table.dk-table tr.row-jam { border-top: 1px solid #F3F4F6; }',
      '.dk-slot-box { position: relative; border-radius: 8px; border: 1px solid; padding: 4px 6px; transition: box-shadow 0.15s; }',
      '.dk-slot-box:hover { box-shadow: 0 1px 4px rgba(0,0,0,0.08); }',
      '.dk-slot-subj { font-weight: 700; font-size: 10px; line-height: 1.25; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 112px; }',
      '.dk-slot-meta { font-size: 9px; opacity: 0.78; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 112px; }',
      '.dk-empty-box { height: 40px; border-radius: 4px; border: 1px dashed #F3F4F6; }'
    ].join('\n');
    document.head.appendChild(st);
  }

  function renderDesktopMatrix(hostEl, sharedState, callbacks) {
    if (!hostEl) return;
    injectMatrixStyles();

    var allSlots = sharedState.slots || [];
    var filteredForGrid = sharedState.viewMode === 'guru' && sharedState.selectedGuruId
      ? allSlots.filter(function (s) { return s.guruId === sharedState.selectedGuruId; })
      : allSlots;

    var gridClasses = JADWAL_DATA.CLASSES.filter(function (c) {
      return !sharedState.levelFilter || c.level === sharedState.levelFilter;
    });

    var gridMap = {};
    filteredForGrid.forEach(function (s) {
      var key = sharedState.viewMode === 'kelas'
        ? (s.dayOfWeek + '-' + s.jamKe + '-' + s.kelasId)
        : (s.dayOfWeek + '-' + s.jamKe);
      if (!gridMap[key]) gridMap[key] = [];
      gridMap[key].push(s);
    });

    var days = [1, 2, 3, 4, 5, 6];
    var jams = [1, 2, 3, 4, 5, 6, 7, 8];
    var uniqueSubj = {};
    filteredForGrid.forEach(function (s) { uniqueSubj[s.subjectId] = true; });
    var activeDaysCount = {};
    filteredForGrid.forEach(function (s) { activeDaysCount[s.dayOfWeek] = true; });

    var html = [
      '<div class="dk-page">',
      '  <div style="font-size:12px;color:#64748B;margin-bottom:8px;">Dashboard &rsaquo; <strong style="color:#0F172A;">Pembagian Tugas KBM</strong></div>',
      '  <div class="dk-top-bar">',
      '    <div>',
      '      <h1 class="dk-title">Pembagian Tugas KBM</h1>',
      '      <p class="dk-sub">Manajemen Distribusi Jam Mengajar &amp; Tugas Tambahan Guru • Genap 2026/2027</p>',
      '    </div>',
      '    <div class="dk-sem-pill">Genap 2026/2027</div>',
      '  </div>',
      '  <div class="dk-card">',
      '    <div class="dk-tabs">',
      '      <button type="button" class="dk-tab" onclick="MANDA_UI.toast(\'Tab Dashboard KBM\')">Dashboard</button>',
      '      <button type="button" class="dk-tab" onclick="MANDA_UI.toast(\'Tab Distribusi Jam\')">Distribusi Jam</button>',
      '      <button type="button" class="dk-tab" onclick="MANDA_UI.toast(\'Tab Tugas Tambahan\')">Tugas Tambahan</button>',
      '      <button type="button" class="dk-tab active">' + MANDA_UI.icon('calendarDays', 14) + ' Jadwal</button>',
      '      <button type="button" class="dk-tab" onclick="MANDA_UI.toast(\'Tab Pengaturan\')">Pengaturan</button>',
      '    </div>',
      '    <div class="dk-body">',
      '      <div style="display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:8px;background:#ECFDF5;border:1px solid #A7F3D0;color:#065F46;font-size:11px;font-weight:700;margin-bottom:10px;">',
      '        ' + MANDA_UI.icon('monitor', 13) + ' Desktop Matrix View Asli (Dipertahankan 100% tanpa perubahan desain)',
      '      </div>',
      '      <div class="dk-toolbar">',
      '        <div class="dk-toggle-group">',
      '          <button type="button" data-dk-mode="kelas" class="dk-toggle-btn ' + (sharedState.viewMode === 'kelas' ? 'active' : '') + '">Per Kelas</button>',
      '          <button type="button" data-dk-mode="guru" class="dk-toggle-btn ' + (sharedState.viewMode === 'guru' ? 'active' : '') + '">Per Guru</button>',
      '        </div>',
               sharedState.viewMode === 'kelas'
                 ? '<div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">' +
                   '<button type="button" data-dk-lvl="" class="dk-level-btn ' + (!sharedState.levelFilter ? 'active' : '') + '">Semua</button>' +
                   ['X', 'XI', 'XII'].map(function (lvl) {
                     return '<button type="button" data-dk-lvl="' + lvl + '" class="dk-level-btn ' + (sharedState.levelFilter === lvl ? 'active' : '') + '">' + lvl + '</button>';
                   }).join('') +
                   '<span style="font-size:10px;color:#9CA3AF;margin-left:4px;">' + gridClasses.length + ' kelas</span>' +
                   '</div>'
                 : '<select data-dk-guru class="dk-level-btn" style="min-width:170px;text-align:left;">' +
                   '<option value="">Semua Guru</option>' +
                   JADWAL_DATA.GURUS.map(function (g) {
                     return '<option value="' + g.id + '"' + (sharedState.selectedGuruId === g.id ? ' selected' : '') + '>' + esc(g.name) + '</option>';
                   }).join('') +
                   '</select>',
      '        <div style="flex:1;"></div>',
      '        <button type="button" class="dk-btn-gen" onclick="MANDA_UI.toast(\'Simulasi Generate Jadwal\')">' + MANDA_UI.icon('sparkles', 13) + ' Generate Jadwal</button>',
      '        <button type="button" class="dk-btn-sync" onclick="MANDA_UI.toast(\'Simulasi Sync ke Jurnal Mengajar\')">' + MANDA_UI.icon('refreshCw', 13) + ' Sync ke Jurnal</button>',
      '        <button type="button" class="dk-btn-more" onclick="MANDA_UI.toast(\'Menu Lainnya (Export / Cek Konflik / Versi)\')">Lainnya ' + MANDA_UI.icon('chevronDown', 13) + '</button>',
      '      </div>',

      '      <div class="dk-stats-bar">',
      '        <div class="dk-stats-left">',
      '          <span>Total: <strong>' + filteredForGrid.length + '</strong> slot</span>',
      '          <span>Mapel: <strong>' + Object.keys(uniqueSubj).length + '</strong></span>',
      '          <span>Hari: <strong>' + Object.keys(activeDaysCount).length + '</strong></span>',
      '        </div>',
      '        <div style="display:flex;align-items:center;gap:8px;">',
      '          <button type="button" data-dk-quality class="dk-btn-quality">Cek Kualitas</button>',
      '          <button type="button" data-dk-fs class="dk-btn-fs">' + MANDA_UI.icon('grid', 12) + ' ' + (sharedState.fullscreen ? 'Keluar' : 'Layar Penuh') + '</button>',
      '        </div>',
      '      </div>',

             sharedState.showQuality
               ? '<div style="margin-bottom:10px;padding:12px;border-radius:12px;border:1px solid #DDD6FE;background:#F5F3FF;display:flex;align-items:center;gap:12px;">' +
                 '<div style="font-size:22px;font-weight:900;color:#7C3AED;">94%</div>' +
                 '<div style="font-size:11px;color:#5B21B6;"><strong>Kualitas Jadwal</strong><div>2 pelanggaran minor (penalty: 18)</div></div>' +
                 '</div>'
               : '',

      '      <div class="dk-matrix-wrap ' + (sharedState.fullscreen ? 'fullscreen' : '') + '">',
             sharedState.fullscreen
               ? '<div style="position:sticky;top:0;z-index:40;padding:10px 16px;background:linear-gradient(to right,#F59E0B,#F97316);color:#fff;display:flex;align-items:center;justify-content:space-between;"><strong style="font-size:13px;">Jadwal KBM — Layar Penuh</strong><button type="button" data-dk-fs style="padding:4px 10px;border-radius:6px;border:0;background:rgba(255,255,255,0.25);color:#fff;font-weight:700;cursor:pointer;">Tutup</button></div>'
               : '',
             sharedState.viewMode === 'kelas'
               ? '<table class="dk-table"><thead><tr><th class="col-hari">Hari</th><th class="col-jam">Jam</th>' +
                 gridClasses.map(function (c) { return '<th>' + esc(c.name) + '</th>'; }).join('') +
                 '</tr></thead><tbody>' +
                 days.map(function (day) {
                   return jams.map(function (jam, jIdx) {
                     return '<tr class="' + (jIdx === 0 ? 'row-day-start' : 'row-jam') + '">' +
                       (jIdx === 0 ? '<td class="cell-hari" rowspan="' + jams.length + '">' + JADWAL_DATA.DAY_NAMES[day] + '</td>' : '') +
                       '<td class="cell-jam">' + jam + '</td>' +
                       gridClasses.map(function (cls) {
                         var slots = gridMap[day + '-' + jam + '-' + cls.id] || [];
                         if (!slots.length) return '<td class="cell-slot"><div class="dk-empty-box"></div></td>';
                         return '<td class="cell-slot">' + slots.map(function (s) {
                           var pal = JADWAL_DATA.SUBJECT_COLOR_MAP[s.subjectId] || JADWAL_DATA.SUBJECT_COLOR_MAP.s1;
                           return '<div class="dk-slot-box" style="background:' + pal.bg + ';color:' + pal.text + ';border-color:' + pal.border + ';">' +
                             '<div class="dk-slot-subj">' + esc(s.subjectNama) + '</div>' +
                             '<div class="dk-slot-meta">' + esc(s.guruName) + '</div>' +
                           '</div>';
                         }).join('') + '</td>';
                       }).join('') +
                     '</tr>';
                   }).join('');
                 }).join('') +
                 '</tbody></table>'
               : '<table class="dk-table"><thead><tr><th class="col-jam-only">Jam</th>' +
                 days.map(function (d) { return '<th>' + JADWAL_DATA.DAY_NAMES[d] + '</th>'; }).join('') +
                 '</tr></thead><tbody>' +
                 jams.map(function (jam) {
                   return '<tr class="row-jam"><td class="cell-jam-only">' + jam + '</td>' +
                     days.map(function (day) {
                       var slots = gridMap[day + '-' + jam] || [];
                       if (!slots.length) return '<td class="cell-slot"><div class="dk-empty-box"></div></td>';
                       return '<td class="cell-slot"><div style="display:flex;flex-direction:column;gap:2px;">' +
                         slots.slice(0, 3).map(function (s) {
                           var pal = JADWAL_DATA.SUBJECT_COLOR_MAP[s.subjectId] || JADWAL_DATA.SUBJECT_COLOR_MAP.s1;
                           return '<div class="dk-slot-box" style="background:' + pal.bg + ';color:' + pal.text + ';border-color:' + pal.border + ';">' +
                             '<div class="dk-slot-subj">' + esc(s.subjectNama) + '</div>' +
                             '<div class="dk-slot-meta">' + esc(s.kelasName) + '</div>' +
                           '</div>';
                         }).join('') +
                         (slots.length > 3 ? '<div style="font-size:9px;color:#64748B;text-align:center;">+' + (slots.length - 3) + ' kelas lagi</div>' : '') +
                       '</div></td>';
                     }).join('') +
                   '</tr>';
                 }).join('') +
                 '</tbody></table>',
      '      </div>',
      '    </div>',
      '  </div>',
      '</div>'
    ].join('');

    hostEl.innerHTML = html;

    hostEl.querySelectorAll('[data-dk-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        callbacks.onViewMode(btn.getAttribute('data-dk-mode'));
      });
    });
    hostEl.querySelectorAll('[data-dk-lvl]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        callbacks.onLevelFilter(btn.getAttribute('data-dk-lvl'));
      });
    });
    var guruSel = hostEl.querySelector('[data-dk-guru]');
    if (guruSel) {
      guruSel.addEventListener('change', function () {
        callbacks.onGuruSelect(this.value);
      });
    }
    var qualBtn = hostEl.querySelector('[data-dk-quality]');
    if (qualBtn) {
      qualBtn.addEventListener('click', function () {
        callbacks.onToggleQuality();
      });
    }
    hostEl.querySelectorAll('[data-dk-fs]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        callbacks.onToggleFullscreen();
      });
    });
  }

  global.JADWAL_MATRIX = {
    renderDesktopMatrix: renderDesktopMatrix
  };
})(window);
