/**
 * Shared Controller untuk seluruh Prototype Mobile Jurnal Baru (A, B, C).
 * Menyediakan form penuh, pemilihan jadwal, RPP, validasi wajib, absensi siswa,
 * foto kegiatan, toast, dan delegasi slot Metode Pembelajaran ke masing-masing prototype.
 */

window.initJurnalPrototype = function initJurnalPrototype(config) {
  var DATA = window.JURNAL_AUDIT_DATA;
  var params = new URLSearchParams(window.location.search);
  var isEmbedded = params.get('embed') === '1';
  if (isEmbedded) {
    document.body.classList.add('is-embedded');
  }

  // Deep clone mutable local state per prototype instance
  var allMethods = DATA.teachingMethods.map(function (m) {
    return Object.assign({}, m);
  });

  var initialScenario = params.get('scenario') === 'empty' ? 'empty' : 'active';
  var state = {
    scenario: initialScenario, // 'active' (jadwal + siswa) | 'empty' (sesuai screenshot kosong)
    selectedScheduleId: initialScenario === 'active' ? DATA.schedulesToday[0].id : '',
    linkRpp: '',
    materi: '',
    tujuan: '',
    selectedMethodNames: [],
    attendanceExpanded: false,
    attendanceMap: {}, // scheduleId -> cloned student array
    catatan: '',
    photos: [],
    validationErrors: {},
  };

  function getStudentsForSchedule(schedule) {
    if (!schedule) return [];
    if (!state.attendanceMap[schedule.id]) {
      var src = DATA.studentsByClass[schedule.classId] || DATA.studentsByClass['cls-xi-agm'];
      state.attendanceMap[schedule.id] = src.map(function (s) {
        return Object.assign({}, s);
      });
    }
    return state.attendanceMap[schedule.id];
  }

  // Inline Lucide-style SVG helper
  function svg(name, size) {
    var s = size || 18;
    var common = 'width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
    var paths = {
      grid: '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
      arrowLeft: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
      check: '<path d="M20 6 9 17l-5-5"/>',
      link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
      chevronDown: '<path d="m6 9 6 6 6-6"/>',
      chevronUp: '<path d="m18 15-6-6-6 6"/>',
      camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
      search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
      plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
      x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
      calendar: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
      users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
      lightbulb: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
      compass: '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
      presentation: '<path d="M2 3h20"/><path d="M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3"/><path d="m7 21 5-5 5 5"/>',
      sparkles: '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>',
      layers: '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
    };
    return '<svg ' + common + '>' + (paths[name] || '') + '</svg>';
  }

  function escHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  var toastTimer = null;
  function hideToast() {
    var el = document.getElementById('m-toast');
    if (el) el.classList.remove('show');
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
  }
  function showToast(msg, tone) {
    var el = document.getElementById('m-toast');
    if (!el) return;
    el.textContent = msg;
    el.className = 'm-toast show ' + (tone || '');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove('show');
    }, 2800);
  }

  // Render static skeleton inside #proto-app-root
  var root = document.getElementById('proto-app-root');
  root.innerHTML = [
    '<div class="proto-standalone-bar">',
    '  <a class="back-lab-btn" href="../index.html">' + svg('arrowLeft', 15) + ' Kembali ke Design Lab</a>',
    '  <span class="proto-badge">' + escHtml(config.badgeLabel) + '</span>',
    '</div>',
    '<div class="app-shell">',
    '  <header class="m-app-bar">',
    '    <div class="m-app-left">',
    '      <div class="m-menu-tile">' + svg('grid', 18) + '</div>',
    '      <div class="m-app-title-wrap">',
    '        <p class="m-app-title">Jurnal Mengajar</p>',
    '        <p class="m-app-user">' + escHtml(DATA.user.name) + ' &bull; ' + escHtml(DATA.user.roleLabel) + '</p>',
    '      </div>',
    '    </div>',
    '    <div class="m-app-right">',
    '      <button type="button" id="btn-scenario-toggle" class="m-scenario-btn" title="Ganti kondisi ada/kosong jadwal hari ini">' + svg('calendar', 13) + ' <span id="scenario-label"></span></button>',
    '      <div class="m-avatar" aria-label="Profil Pengguna">' + escHtml(DATA.user.initials) + '</div>',
    '    </div>',
    '  </header>',
    '  <div class="m-sub-header">',
    '    <div class="m-sub-left">',
    '      <button type="button" id="btn-nav-back" class="m-icon-btn" aria-label="Kembali">' + svg('arrowLeft', 21) + '</button>',
    '      <h1 class="m-sub-title">Jurnal Baru</h1>',
    '    </div>',
    '    <button type="button" id="btn-header-save" class="m-save-fab" aria-label="Simpan Jurnal">' + svg('check', 20) + '</button>',
    '  </div>',
    '  <main class="m-form-body">',
    '    <!-- SECTION 1: Pilih Jadwal -->',
    '    <section class="m-section" id="sec-jadwal">',
    '      <div class="m-sec-head">',
    '        <div class="m-sec-title-row">',
    '          <span class="m-step-num">1</span>',
    '          <h2 class="m-sec-title">Pilih Jadwal</h2>',
    '        </div>',
    '      </div>',
    '      <div class="m-card stack">',
    '        <div id="schedule-slot"></div>',
    '        <div class="m-field">',
    '          <label class="m-label" for="inp-rpp"><span class="m-label-left"><span style="color:var(--m-primary);display:inline-flex;">' + svg('link', 16) + '</span> Link RPP (opsional)</span></label>',
    '          <input id="inp-rpp" class="m-input" type="url" placeholder="https://drive.google.com/..." />',
    '        </div>',
    '      </div>',
    '    </section>',
    '    <!-- SECTION 2: Materi & Kegiatan -->',
    '    <section class="m-section" id="sec-materi">',
    '      <div class="m-sec-head">',
    '        <div class="m-sec-title-row">',
    '          <span class="m-step-num">2</span>',
    '          <h2 class="m-sec-title">Materi &amp; Kegiatan</h2>',
    '        </div>',
    '      </div>',
    '      <div class="m-card stack">',
    '        <div class="m-field" id="field-materi">',
    '          <label class="m-label" for="inp-materi"><span class="m-label-left">Materi Pokok <span class="req">*</span></span></label>',
    '          <input id="inp-materi" class="m-input" type="text" placeholder="Contoh: Perubahan Wujud Benda" />',
    '          <p class="m-error-text" id="err-materi" style="display:none;">Materi Pokok wajib diisi</p>',
    '        </div>',
    '        <div class="m-field" id="field-tujuan">',
    '          <label class="m-label" for="inp-tujuan"><span class="m-label-left">Tujuan Pembelajaran <span class="req">*</span></span></label>',
    '          <textarea id="inp-tujuan" class="m-textarea" rows="3" placeholder="Siswa dapat menjelaskan..."></textarea>',
    '          <p class="m-error-text" id="err-tujuan" style="display:none;">Tujuan Pembelajaran wajib diisi</p>',
    '        </div>',
    '        <div class="m-field" id="field-metode">',
    '          <div class="m-label"><span class="m-label-left">Metode Pembelajaran <span class="req">*</span></span><span id="metode-counter-slot" style="font-size:12px;font-weight:700;color:var(--m-primary-dark);"></span></div>',
    '          <div id="metode-slot"></div>',
    '          <p class="m-error-text" id="err-metode" style="display:none;">Pilih minimal 1 metode pembelajaran</p>',
    '        </div>',
    '      </div>',
    '    </section>',
    '    <!-- SECTION 3: Absensi Siswa -->',
    '    <section class="m-section" id="field-absensi">',
    '      <div class="m-sec-head">',
    '        <div class="m-sec-title-row">',
    '          <span class="m-step-num" id="step-absensi">3</span>',
    '          <h2 class="m-sec-title">Absensi Siswa <span class="req">*</span></h2>',
    '        </div>',
    '        <button type="button" id="btn-att-toggle" class="att-toggle-btn"></button>',
    '      </div>',
    '      <div class="att-summary-grid" id="att-summary-grid"></div>',
    '      <div id="att-panel-wrap"></div>',
    '    </section>',
    '    <!-- SECTION 4: Evaluasi & Lampiran -->',
    '    <section class="m-section" id="sec-evaluasi">',
    '      <div class="m-sec-head">',
    '        <div class="m-sec-title-row">',
    '          <span class="m-step-num">4</span>',
    '          <h2 class="m-sec-title">Evaluasi &amp; Lampiran</h2>',
    '        </div>',
    '      </div>',
    '      <div class="m-card stack">',
    '        <div class="m-field">',
    '          <label class="m-label" for="inp-catatan"><span class="m-label-left">Catatan Guru</span></label>',
    '          <textarea id="inp-catatan" class="m-textarea" rows="3" placeholder="Kendala, perilaku khusus siswa, atau hal penting..."></textarea>',
    '        </div>',
    '        <div class="m-field">',
    '          <label class="m-label"><span class="m-label-left">Foto Kegiatan</span></label>',
    '          <label class="upload-box">',
    '            ' + svg('camera', 28),
    '            <span style="font-size:13.5px;font-weight:700;">Tambah Foto Kegiatan</span>',
    '            <span style="font-size:11.5px;color:var(--m-text-soft);">Ketuk untuk memilih dari kamera / galeri HP</span>',
    '            <input id="inp-photo" type="file" accept="image/*" style="display:none;" />',
    '          </label>',
    '          <div class="upload-actions-row">',
    '            <button type="button" id="btn-demo-photo" class="demo-photo-btn">' + svg('plus', 14) + ' Simulasi Lampirkan Foto Contoh</button>',
    '          </div>',
    '          <div class="photo-thumbs" id="photo-thumbs"></div>',
    '        </div>',
    '      </div>',
    '    </section>',
    '    <!-- Action Buttons -->',
    '    <div class="m-bottom-actions">',
    '      <button type="button" id="btn-save-draft" class="m-btn-draft">Simpan Draft</button>',
    '      <button type="button" id="btn-save-submit" class="m-btn-submit">Simpan Jurnal</button>',
    '    </div>',
    '  </main>',
    '</div>',
    '<div id="overlay-slot"></div>',
    '<div id="m-toast" class="m-toast" role="status" aria-live="polite"></div>',
    '<div id="save-result-modal" class="m-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="save-res-title">',
    '  <div class="m-modal-card">',
    '    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">',
    '      <h3 id="save-res-title" style="margin:0;font-size:16px;font-weight:800;color:var(--m-primary-deep);">Simulasi Payload Tersimpan</h3>',
    '      <button type="button" id="btn-close-res" style="width:34px;height:34px;border-radius:999px;border:1px solid var(--m-border);background:#fff;display:flex;align-items:center;justify-content:center;">' + svg('x', 16) + '</button>',
    '    </div>',
    '    <div id="save-res-body" style="font-size:13px;color:var(--m-text);display:flex;flex-direction:column;gap:8px;"></div>',
    '  </div>',
    '</div>',
  ].join('\n');

  function renderSchedule() {
    var btnToggle = document.getElementById('btn-scenario-toggle');
    var labelToggle = document.getElementById('scenario-label');
    if (state.scenario === 'active') {
      btnToggle.classList.add('active');
      labelToggle.textContent = 'Jadwal Aktif';
    } else {
      btnToggle.classList.remove('active');
      labelToggle.textContent = 'Tanpa Jadwal';
    }

    var slot = document.getElementById('schedule-slot');
    if (state.scenario === 'empty') {
      slot.innerHTML = '<div class="sched-empty">Tidak ada jadwal hari ini</div>';
    } else {
      slot.innerHTML = '<div class="sched-list">' + DATA.schedulesToday.map(function (item) {
        var isSel = state.selectedScheduleId === item.id;
        var isDisabled = item.alreadyFilled;
        var sbCls = item.status === 'sedang_berlangsung' ? 'sb-live' : item.status === 'tersimpan' ? 'sb-done' : 'sb-open';
        return (
          '<button type="button" class="sched-btn ' + (isSel ? 'selected ' : '') + (isDisabled ? 'disabled' : '') + '" data-sched-id="' + escHtml(item.id) + '" ' + (isDisabled ? 'disabled' : '') + '>' +
          '  <div style="min-width:0;">' +
          '    <p class="sched-time">' + escHtml(item.waktuMulai) + ' - ' + escHtml(item.waktuSelesai) + '</p>' +
          '    <p class="sched-subj">' + escHtml(item.subjectName) + '</p>' +
          '    <p class="sched-meta">' + escHtml(item.className) + ' &bull; Jam ke ' + escHtml(item.jamKe) + '</p>' +
          '  </div>' +
          '  <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">' +
          '    <span class="sched-badge ' + sbCls + '">' + escHtml(item.badge) + '</span>' +
          (isSel ? '<span style="color:var(--m-primary);display:inline-flex;">' + svg('check', 18) + '</span>' : '') +
          '  </div>' +
          '</button>'
        );
      }).join('') + '</div>';

      slot.querySelectorAll('button[data-sched-id]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.selectedScheduleId = btn.getAttribute('data-sched-id') || '';
          state.validationErrors.absensi = false;
          renderSchedule();
          renderAttendance();
          syncSaveButtons();
        });
      });
    }
    syncSaveButtons();
  }

  function renderAttendance() {
    var sched = state.scenario === 'active'
      ? DATA.schedulesToday.find(function (s) { return s.id === state.selectedScheduleId; })
      : null;
    var list = getStudentsForSchedule(sched);

    var counts = { Hadir: 0, Sakit: 0, Izin: 0, Alpa: 0 };
    list.forEach(function (st) {
      if (counts[st.status] !== undefined) counts[st.status] += 1;
    });

    document.getElementById('att-summary-grid').innerHTML = [
      { k: 'hadir', label: 'Hadir', val: counts.Hadir, cls: 'at-hadir' },
      { k: 'sakit', label: 'Sakit', val: counts.Sakit, cls: 'at-sakit' },
      { k: 'izin', label: 'Izin', val: counts.Izin, cls: 'at-izin' },
      { k: 'alpa', label: 'Alpa', val: counts.Alpa, cls: 'at-alpa' },
    ].map(function (tile) {
      return '<div class="att-tile ' + tile.cls + '"><strong>' + tile.val + '</strong><span>' + tile.label + '</span></div>';
    }).join('');

    var stepEl = document.getElementById('step-absensi');
    if (state.validationErrors.absensi) stepEl.classList.add('err');
    else stepEl.classList.remove('err');

    var toggleBtn = document.getElementById('btn-att-toggle');
    toggleBtn.innerHTML = (state.attendanceExpanded ? 'Tutup ' + svg('chevronUp', 16) : 'Isi Absensi ' + svg('chevronDown', 16));

    var panelWrap = document.getElementById('att-panel-wrap');
    if (!state.attendanceExpanded) {
      panelWrap.innerHTML = '';
      return;
    }

    if (list.length === 0) {
      panelWrap.innerHTML =
        '<div class="att-panel"><div style="padding:18px 14px;text-align:center;">' +
        '<p style="margin:0;font-size:13px;color:' + (state.validationErrors.absensi ? 'var(--m-danger);font-weight:700;' : 'var(--m-text-muted);') + '">' +
        (state.validationErrors.absensi ? 'Daftar hadir wajib diisi &mdash; aktifkan "Jadwal Aktif" di kanan atas untuk memuat data siswa' : 'Pilih jadwal di atas untuk memuat data siswa') +
        '</p></div></div>';
      return;
    }

    panelWrap.innerHTML =
      '<div class="att-panel">' +
      '  <div class="att-panel-top">' +
      '    <span style="font-size:12.5px;color:var(--m-text-muted);font-weight:600;">Tap untuk ubah status (' + list.length + ' siswa)</span>' +
      '    <button type="button" id="btn-all-hadir" class="att-all-btn">Semua Hadir</button>' +
      '  </div>' +
      '  <div class="att-list">' +
      list.map(function (st) {
        return (
          '<div class="stu-row">' +
          '  <div class="stu-info">' +
          '    <p class="stu-name">' + escHtml(st.fullName) + '</p>' +
          '    <p class="stu-nis">NIS ' + escHtml(st.nis) + '</p>' +
          (st.officialPerm ? '<span class="stu-perm">' + escHtml(st.officialPerm) + '</span>' : '') +
          '  </div>' +
          '  <div class="stu-pills">' +
          ['Hadir', 'Sakit', 'Izin', 'Alpa'].map(function (statusVal) {
            var code = statusVal.charAt(0);
            var active = st.status === statusVal ? 'active-' + code : '';
            return '<button type="button" class="st-pill ' + active + '" data-stu-id="' + escHtml(st.id) + '" data-stu-status="' + statusVal + '" aria-label="' + escHtml(st.fullName + ' ' + statusVal) + '">' + code + '</button>';
          }).join('') +
          '  </div>' +
          '</div>'
        );
      }).join('') +
      '  </div>' +
      '</div>';

    document.getElementById('btn-all-hadir').addEventListener('click', function () {
      list.forEach(function (st) { st.status = 'Hadir'; });
      renderAttendance();
      showToast('Semua siswa ditandai Hadir', 'ok');
    });

    panelWrap.querySelectorAll('button[data-stu-id]').forEach(function (b) {
      b.addEventListener('click', function () {
        var sid = b.getAttribute('data-stu-id');
        var nextSt = b.getAttribute('data-stu-status');
        var found = list.find(function (x) { return x.id === sid; });
        if (found) found.status = nextSt;
        renderAttendance();
      });
    });
  }

  function renderPhotos() {
    var box = document.getElementById('photo-thumbs');
    box.innerHTML = state.photos.map(function (p, idx) {
      return (
        '<div class="photo-thumb">' +
        '  <img src="' + escHtml(p.url) + '" alt="' + escHtml(p.name) + '" />' +
        '  <button type="button" class="photo-del" data-photo-idx="' + idx + '" aria-label="Hapus foto">&times;</button>' +
        '</div>'
      );
    }).join('');
    box.querySelectorAll('button[data-photo-idx]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var i = Number(btn.getAttribute('data-photo-idx'));
        state.photos.splice(i, 1);
        renderPhotos();
      });
    });
  }

  function renderValidationState() {
    var map = [
      { field: 'field-materi', err: 'err-materi', flag: state.validationErrors.materi },
      { field: 'field-tujuan', err: 'err-tujuan', flag: state.validationErrors.tujuan },
      { field: 'field-metode', err: 'err-metode', flag: state.validationErrors.metode },
    ];
    map.forEach(function (item) {
      var fEl = document.getElementById(item.field);
      var eEl = document.getElementById(item.err);
      if (item.flag) {
        fEl.classList.add('has-error');
        eEl.style.display = 'block';
      } else {
        fEl.classList.remove('has-error');
        eEl.style.display = 'none';
      }
    });
  }

  function syncSaveButtons() {
    var hasSchedule = state.scenario === 'active' && Boolean(state.selectedScheduleId);
    document.getElementById('btn-header-save').disabled = !hasSchedule;
    document.getElementById('btn-save-draft').disabled = !hasSchedule;
    document.getElementById('btn-save-submit').disabled = !hasSchedule;
  }

  // Event listeners for form fields
  document.getElementById('btn-scenario-toggle').addEventListener('click', function () {
    state.scenario = state.scenario === 'active' ? 'empty' : 'active';
    state.selectedScheduleId = state.scenario === 'active' ? DATA.schedulesToday[0].id : '';
    renderSchedule();
    renderAttendance();
    showToast(
      state.scenario === 'active'
        ? 'Mode uji: Jadwal aktif & daftar siswa dimuat'
        : 'Mode uji: Kosong (Tidak ada jadwal hari ini seperti screenshot)'
    );
  });

  document.getElementById('btn-nav-back').addEventListener('click', function () {
    if (isEmbedded) {
      showToast('Navigasi kembali ke Beranda Jurnal (simulasi)');
    } else {
      window.location.href = '../index.html';
    }
  });

  document.getElementById('inp-rpp').addEventListener('input', function (e) { state.linkRpp = e.target.value; });
  document.getElementById('inp-materi').addEventListener('input', function (e) {
    state.materi = e.target.value;
    if (state.materi.trim()) {
      state.validationErrors.materi = false;
      renderValidationState();
    }
  });
  document.getElementById('inp-tujuan').addEventListener('input', function (e) {
    state.tujuan = e.target.value;
    if (state.tujuan.trim()) {
      state.validationErrors.tujuan = false;
      renderValidationState();
    }
  });
  document.getElementById('inp-catatan').addEventListener('input', function (e) { state.catatan = e.target.value; });

  document.getElementById('btn-att-toggle').addEventListener('click', function () {
    state.attendanceExpanded = !state.attendanceExpanded;
    renderAttendance();
  });

  document.getElementById('inp-photo').addEventListener('change', function (e) {
    var f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    state.photos.push({ name: f.name, url: URL.createObjectURL(f) });
    renderPhotos();
    showToast('Foto kegiatan ditambahkan', 'ok');
  });

  document.getElementById('btn-demo-photo').addEventListener('click', function () {
    var canvas = document.createElement('canvas');
    canvas.width = 240;
    canvas.height = 160;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#065F46';
    ctx.fillRect(0, 0, 240, 160);
    ctx.fillStyle = '#D1FAE5';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('Dokumentasi KBM', 52, 76);
    ctx.font = '12px sans-serif';
    ctx.fillText('MAN 2 Lombok Timur', 54, 98);
    state.photos.push({ name: 'contoh-kegiatan-' + (state.photos.length + 1) + '.png', url: canvas.toDataURL('image/png') });
    renderPhotos();
    showToast('Foto contoh dilampirkan', 'ok');
  });

  function handleSave(isSubmit) {
    if (state.scenario !== 'active' || !state.selectedScheduleId) {
      showToast('Pilih jadwal terlebih dahulu', 'err');
      return;
    }
    var sched = DATA.schedulesToday.find(function (s) { return s.id === state.selectedScheduleId; });
    var students = getStudentsForSchedule(sched);
    var errs = {};
    var missing = [];
    if (!state.materi.trim()) { errs.materi = true; missing.push('Materi Pokok'); }
    if (!state.tujuan.trim()) { errs.tujuan = true; missing.push('Tujuan Pembelajaran'); }
    if (state.selectedMethodNames.length === 0) { errs.metode = true; missing.push('Metode Pembelajaran'); }
    if (students.length === 0) { errs.absensi = true; missing.push('Absensi Siswa'); }

    state.validationErrors = errs;
    renderValidationState();
    if (errs.absensi) state.attendanceExpanded = true;
    renderAttendance();

    if (missing.length > 0) {
      showToast('Wajib diisi: ' + missing.join(', '), 'err');
      var targetId = errs.materi ? 'field-materi' : errs.tujuan ? 'field-tujuan' : errs.metode ? 'field-metode' : 'field-absensi';
      var el = document.getElementById(targetId);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    var joinedMethods = state.selectedMethodNames.join(', ');
    var body = document.getElementById('save-res-body');
    body.innerHTML = [
      '<div><strong>Status:</strong> ' + (isSubmit ? 'Submitted (Terkirim)' : 'Draft') + '</div>',
      '<div><strong>Jadwal:</strong> ' + escHtml(sched.subjectName + ' — ' + sched.className + ' (Jam ' + sched.jamKe + ')') + '</div>',
      '<div><strong>Materi Pokok:</strong> ' + escHtml(state.materi) + '</div>',
      '<div><strong>Tujuan Pembelajaran:</strong> ' + escHtml(state.tujuan) + '</div>',
      '<div><strong>Metode Terpilih (' + state.selectedMethodNames.length + '):</strong><div style="margin-top:4px;padding:8px;border-radius:10px;background:#F8FAF9;border:1px solid var(--m-border);overflow-wrap:anywhere;">' + escHtml(joinedMethods) + '</div><div style="font-size:11px;color:' + (joinedMethods.length > 255 ? '#B45309;font-weight:700;' : 'var(--m-text-muted);') + 'margin-top:3px;">Panjang string DB: ' + joinedMethods.length + ' / 255 karakter' + (joinedMethods.length > 255 ? ' (Catatan audit: melebihi batas varchar(255) backend!)' : '') + '</div></div>',
      '<div><strong>Kehadiran:</strong> ' + students.filter(function (s) { return s.status === 'Hadir'; }).length + ' Hadir, ' + students.filter(function (s) { return s.status === 'Sakit'; }).length + ' Sakit, ' + students.filter(function (s) { return s.status === 'Izin'; }).length + ' Izin, ' + students.filter(function (s) { return s.status === 'Alpa'; }).length + ' Alpa</div>',
      '<div><strong>Foto Lampiran:</strong> ' + state.photos.length + ' file</div>',
    ].join('');
    document.getElementById('save-result-modal').classList.add('open');
    showToast(isSubmit ? 'Validasi lulus! Jurnal siap dikirim.' : 'Draft tervalidasi (simulasi).', 'ok');
  }

  document.getElementById('btn-save-draft').addEventListener('click', function () { handleSave(false); });
  document.getElementById('btn-save-submit').addEventListener('click', function () { handleSave(true); });
  document.getElementById('btn-header-save').addEventListener('click', function () { handleSave(true); });
  document.getElementById('btn-close-res').addEventListener('click', function () {
    document.getElementById('save-result-modal').classList.remove('open');
  });
  document.getElementById('save-result-modal').addEventListener('click', function (e) {
    if (e.target.id === 'save-result-modal') document.getElementById('save-result-modal').classList.remove('open');
  });

  // Expose helper API for each prototype UI (A, B, C)
  var api = {
    svg: svg,
    escHtml: escHtml,
    showToast: showToast,
    hideToast: hideToast,
    getMethods: function () { return allMethods; },
    getCategories: function () { return DATA.methodCategories; },
    getSelected: function () { return state.selectedMethodNames.slice(); },
    setSelected: function (names) {
      state.selectedMethodNames = names.slice();
      if (state.selectedMethodNames.length > 0) {
        state.validationErrors.metode = false;
        renderValidationState();
      }
      renderCounterSlot();
    },
    addCustomMethod: function (name, categoryId) {
      var trimmed = String(name || '').trim();
      if (!trimmed) return null;
      var exists = allMethods.find(function (m) { return m.name.toLowerCase() === trimmed.toLowerCase(); });
      if (exists) {
        if (!state.selectedMethodNames.includes(exists.name)) {
          state.selectedMethodNames.push(exists.name);
        }
        renderCounterSlot();
        showToast('Metode "' + exists.name + '" sudah tersedia & dipilih', 'ok');
        return exists;
      }
      var item = {
        id: 'tm-custom-' + Date.now(),
        name: trimmed,
        categoryId: categoryId || 'kontekstual',
        auditNote: 'Ditambahkan saat uji prototype',
      };
      allMethods.push(item);
      state.selectedMethodNames.push(item.name);
      state.validationErrors.metode = false;
      renderValidationState();
      renderCounterSlot();
      showToast('Metode "' + item.name + '" ditambahkan & dipilih', 'ok');
      return item;
    },
    setScenario: function (scen) {
      state.scenario = scen === 'empty' ? 'empty' : 'active';
      state.selectedScheduleId = state.scenario === 'active' ? DATA.schedulesToday[0].id : '';
      renderSchedule();
      renderAttendance();
    },
    renderSelectedChips: function (containerEl, opts) {
      var options = opts || {};
      var selected = state.selectedMethodNames;
      if (selected.length === 0) {
        containerEl.innerHTML = '';
        return;
      }
      var expanded = Boolean(options.expanded);
      var showLimitToggle = selected.length > 3 && typeof options.onToggleExpand === 'function';
      var joinedLen = selected.join(', ').length;

      containerEl.innerHTML =
        '<div class="selected-chips-area">' +
        '  <div class="selected-chips-wrap ' + (showLimitToggle && !expanded ? 'clamped' : '') + '">' +
        selected.map(function (name) {
          return (
            '<span class="sel-chip">' +
            '  <span class="sel-chip-label">' + escHtml(name) + '</span>' +
            '  <button type="button" class="sel-chip-x" data-rm-method="' + escHtml(name) + '" aria-label="Hapus ' + escHtml(name) + '">&times;</button>' +
            '</span>'
          );
        }).join('') +
        '  </div>' +
        '  <div class="chips-footer-row">' +
        (showLimitToggle
          ? '<button type="button" class="link-action-btn" data-chip-expand="1">' + (expanded ? 'Ringkas Tampilan ' + svg('chevronUp', 14) : 'Lihat Semua (' + selected.length + ') ' + svg('chevronDown', 14)) + '</button>'
          : '<span></span>') +
        (selected.length >= 2 && typeof options.onClearAll === 'function'
          ? '<button type="button" class="link-action-btn danger" data-chip-clear-all="1">Hapus Semua</button>'
          : '') +
        '  </div>' +
        (joinedLen > 220
          ? '<p class="db-len-hint ' + (joinedLen > 255 ? 'warn' : '') + '">Total teks gabungan: ' + joinedLen + '/255 karakter' + (joinedLen > 255 ? ' &bull; Melebihi batas kolom varchar(255) saat ini!' : '') + '</p>'
          : '') +
        '</div>';

      containerEl.querySelectorAll('button[data-rm-method]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var targetName = btn.getAttribute('data-rm-method');
          api.setSelected(state.selectedMethodNames.filter(function (x) { return x !== targetName; }));
          if (typeof options.onChange === 'function') options.onChange();
        });
      });
      var expBtn = containerEl.querySelector('button[data-chip-expand]');
      if (expBtn && typeof options.onToggleExpand === 'function') {
        expBtn.addEventListener('click', options.onToggleExpand);
      }
      var clrBtn = containerEl.querySelector('button[data-chip-clear-all]');
      if (clrBtn && typeof options.onClearAll === 'function') {
        clrBtn.addEventListener('click', options.onClearAll);
      }
    },
  };

  function renderCounterSlot() {
    var el = document.getElementById('metode-counter-slot');
    if (!el) return;
    el.textContent = state.selectedMethodNames.length > 0 ? state.selectedMethodNames.length + ' dipilih' : 'Belum dipilih';
  }

  // Listen to parent Design Lab scenario switches via postMessage
  window.addEventListener('message', function (ev) {
    if (ev && ev.data && ev.data.type === 'setScenario') {
      api.setScenario(ev.data.scenario);
    }
  });

  renderSchedule();
  renderAttendance();
  renderCounterSlot();

  // Mount specific prototype Method UI
  if (typeof config.mountMethodPicker === 'function') {
    config.mountMethodPicker({
      slot: document.getElementById('metode-slot'),
      overlaySlot: document.getElementById('overlay-slot'),
      api: api,
    });
  }
};
