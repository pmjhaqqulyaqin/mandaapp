(function (global) {
  'use strict';

  function icon(name, size, cls) {
    return (global.MANDA_UI && global.MANDA_UI.icon) ? global.MANDA_UI.icon(name, size || 16, cls || '') : '';
  }

  function notify(msg, type) {
    if (global.MANDA_UI && global.MANDA_UI.toast) {
      global.MANDA_UI.toast(msg, type || 'info');
    }
  }

  function createExamApp(config) {
    var D = global.UJIAN_TABS_DATA;
    var DESK = global.UJIAN_DESKTOP;
    var root = document.getElementById('app-root');

    var state = {
      activeTab: 'jadwal',
      data: D.clone(),
      entriesPerPage: 10,
      page: { jadwal: 1, pengawas: 1, ruang: 1, dh: 1, nilai: 1 },

      // Jadwal filters & modals
      jadwalSearch: '',
      jadwalFilterClass: 'ALL',
      editJadwalInline: false,

      // Pengawas filters
      pengawasSearch: '',
      pengawasFilterRoom: 'ALL',
      pengawasSeed: 0,
      showPengawasLegend: false,

      // Ruang filters
      ruangSearch: '',
      ruangFilterRoom: 'ALL',
      distMode: 'kelas',

      // Daftar Hadir filters & debounce lock
      dhDocType: 'dh-peserta',
      dhSearch: '',
      dhRoom: 'ALL',
      dhClass: 'ALL',
      dhClassFilter: 'ALL',
      dhStatusFilter: 'ALL',
      tapLocks: {},

      // Format Nilai filters
      selectedFormatId: 'fn-qh',
      formatPanelOpen: false,
      nilaiSearch: '',
      nilaiRoom: 'ALL',

      // UI Overlays (ALL closed / null by default -> ZERO mass card rendering!)
      previewStudentId: null,
      activeModal: null, // 'add-jadwal' | 'add-room' | 'set-kelompok' | 'action-sheet' | 'edit-pengawas'
      modalPayload: null,
      actionSheetCtx: null,
      expandedIds: {}
    };

    var previewCtrl = null;
    if (global.UJIAN_PREVIEW && global.UJIAN_PREVIEW.init) {
      previewCtrl = global.UJIAN_PREVIEW.init({
        title: config.previewTitle || 'Manajemen Ujian Mobile Prototype',
        onTabParam: function (tab) {
          if (['jadwal', 'pengawas', 'ruang', 'dh', 'nilai', 'kartu'].indexOf(tab) !== -1) {
            state.activeTab = tab;
          }
        },
        getCurrentTab: function () { return state.activeTab; }
      });
    }

    var helpers = {
      icon: icon,
      esc: D.esc,
      getRoomName: function (id) { return D.getRoomName(state.data.rooms, id); },
      getAttendanceSummary: function (list) { return D.getAttendanceSummary(list); },
      paginate: function (arr, tabKey) {
        var limit = Number(state.entriesPerPage) || 10;
        var total = arr.length;
        var totalPages = Math.max(1, Math.ceil(total / limit));
        var cur = Math.min(state.page[tabKey] || 1, totalPages);
        state.page[tabKey] = cur;
        var start = (cur - 1) * limit;
        return {
          items: arr.slice(start, start + limit),
          total: total,
          page: cur,
          totalPages: totalPages,
          startNum: total ? start + 1 : 0,
          endNum: Math.min(total, start + limit)
        };
      },
      getFilteredJadwalDays: function () {
        var q = String(state.jadwalSearch || '').trim().toLowerCase();
        var cls = state.jadwalFilterClass || 'ALL';
        var filtered = state.data.jadwal.filter(function (j) {
          var matchCls = cls === 'ALL' || j.kelas === cls;
          var matchQ = !q ||
            j.mataPelajaran.toLowerCase().indexOf(q) !== -1 ||
            j.kelas.toLowerCase().indexOf(q) !== -1 ||
            D.formatIndoFull(j.tanggal).toLowerCase().indexOf(q) !== -1;
          return matchCls && matchQ;
        });

        var dayMap = {};
        filtered.forEach(function (item) {
          if (!dayMap[item.tanggal]) {
            dayMap[item.tanggal] = { tanggal: item.tanggal, fullDate: D.formatIndoFull(item.tanggal), dayName: D.formatIndoDay(item.tanggal), sessionsMap: {} };
          }
          var sKey = item.waktuMulai + '__' + item.waktuSelesai;
          if (!dayMap[item.tanggal].sessionsMap[sKey]) {
            dayMap[item.tanggal].sessionsMap[sKey] = {
              key: sKey,
              waktuMulai: item.waktuMulai,
              waktuSelesai: item.waktuSelesai,
              sesiKe: item.sesiKe || 1,
              items: []
            };
          }
          dayMap[item.tanggal].sessionsMap[sKey].items.push(item);
        });

        return Object.keys(dayMap).sort().map(function (tgl) {
          var d = dayMap[tgl];
          d.sessions = Object.keys(d.sessionsMap).sort().map(function (sk) {
            var s = d.sessionsMap[sk];
            // Group matching mapels within a session so classes stack cleanly
            var mapelGroups = {};
            s.items.forEach(function (it) {
              if (!mapelGroups[it.mataPelajaran]) {
                mapelGroups[it.mataPelajaran] = { mapel: it.mataPelajaran, classes: [], ids: [] };
              }
              mapelGroups[it.mataPelajaran].classes.push(it.kelas);
              mapelGroups[it.mataPelajaran].ids.push(it.id);
            });
            s.mapelGroups = Object.keys(mapelGroups).map(function (mk) { return mapelGroups[mk]; });
            return s;
          });
          return d;
        });
      },
      getFilteredPengawasMatrix: function () {
        var matrix = D.buildPengawasMatrix(state.data.jadwal, state.data.rooms, state.data.pengawasGroups, state.pengawasSeed);
        var q = String(state.pengawasSearch || '').trim().toLowerCase();
        var rm = state.pengawasFilterRoom || 'ALL';
        return matrix.filter(function (m) {
          if (!q && rm === 'ALL') return true;
          var matchText = !q || m.mapelSummary.toLowerCase().indexOf(q) !== -1 || D.formatIndoFull(m.tanggal).toLowerCase().indexOf(q) !== -1;
          if (!matchText) {
            // Also check supervisor names
            var foundName = false;
            state.data.rooms.forEach(function (r) {
              (m.assignments[r.id] || []).forEach(function (code) {
                var emp = D.resolveCodeToEmployee(code, state.data.pengawasGroups);
                if (emp && (emp.name.toLowerCase().indexOf(q) !== -1 || code.toLowerCase() === q)) foundName = true;
              });
            });
            matchText = foundName;
          }
          return matchText;
        }).map(function (m) {
          var roomList = (rm === 'ALL' ? state.data.rooms : state.data.rooms.filter(function (r) { return r.id === rm; }))
            .map(function (r) {
              var codes = m.assignments[r.id] || [];
              var officers = codes.map(function (code, idx) {
                var emp = D.resolveCodeToEmployee(code, state.data.pengawasGroups);
                return { code: code, group: idx === 0 ? 'I' : 'II', name: emp ? emp.name : 'Petugas ' + code, nip: emp ? emp.nip : '-' };
              });
              return { roomId: r.id, roomName: r.namaRuang, officers: officers };
            });
          return Object.assign({}, m, { fullDate: D.formatIndoFull(m.tanggal), roomList: roomList });
        });
      },
      getFilteredPeserta: function (tabMode) {
        var q = String(tabMode === 'dh' ? state.dhSearch : (tabMode === 'nilai' ? state.nilaiSearch : state.ruangSearch)).trim().toLowerCase();
        var rFilter = tabMode === 'dh' ? state.dhRoom : (tabMode === 'nilai' ? state.nilaiRoom : state.ruangFilterRoom);
        var cFilter = tabMode === 'dh' ? state.dhClass : 'ALL';
        var sFilter = tabMode === 'dh' ? state.dhStatusFilter : 'ALL';

        return state.data.distribusi.filter(function (row) {
          var mR = rFilter === 'ALL' || row.ruangId === rFilter;
          var mC = cFilter === 'ALL' || row.siswa.className === cFilter;
          var mS = sFilter === 'ALL' || row.statusHadir === sFilter;
          var mQ = !q ||
            row.siswa.fullName.toLowerCase().indexOf(q) !== -1 ||
            row.siswa.nis.toLowerCase().indexOf(q) !== -1 ||
            row.siswa.nisn.toLowerCase().indexOf(q) !== -1 ||
            row.nomorPeserta.toLowerCase().indexOf(q) !== -1;
          return mR && mC && mS && mQ;
        });
      }
    };

    function renderOverlayHtml() {
      var esc = D.esc;
      // 1. On-Demand Single Card Preview Modal / Sheet
      if (state.previewStudentId) {
        var row = state.data.distribusi.find(function (d) { return d.id === state.previewStudentId; }) || state.data.distribusi[0];
        var idx = state.data.distribusi.indexOf(row);
        var isBottomSheet = config.altKey === 'b';
        return [
          '<div class="m-overlay" data-action="close-preview-backdrop">',
          '  <div class="m-dialog ' + (isBottomSheet ? 'is-sheet' : '') + '">',
          '    <div class="m-dialog-hd">',
          '      <div><div class="m-dialog-t">' + icon('creditCard', 16) + ' Preview Kartu Peserta (On-Demand)</div><div class="m-dialog-s">Hanya 1 kartu dirender sesuai pilihan untuk menjaga performa HP.</div></div>',
          '      <button type="button" class="m-close-btn" data-action="close-preview-kartu" aria-label="Tutup Preview">' + icon('x', 18) + '</button>',
          '    </div>',
          '    <div class="m-dialog-ctrl">',
          '      <select class="m-ctrl-select" data-action="switch-preview-student" aria-label="Pilih Siswa">',
          state.data.distribusi.map(function (d) {
            return '<option value="' + esc(d.id) + '" ' + (d.id === row.id ? 'selected' : '') + '>' + esc(d.siswa.fullName) + ' (' + esc(d.siswa.className) + ' &bull; ' + esc(D.getRoomName(state.data.rooms, d.ruangId)) + ')</option>';
          }).join(''),
          '      </select>',
          '      <div class="m-prev-next">',
          '        <button type="button" class="m-mini-nav" data-action="prev-preview-student" data-idx="' + idx + '">' + icon('chevronLeft', 15) + ' Sebelumnya</button>',
          '        <span class="m-nav-cnt">' + (idx + 1) + ' / ' + state.data.distribusi.length + '</span>',
          '        <button type="button" class="m-mini-nav" data-action="next-preview-student" data-idx="' + idx + '">Berikutnya ' + icon('chevronRight', 15) + '</button>',
          '      </div>',
          '    </div>',
          '    <div class="m-dialog-body">',
          D.renderSingleKartuCardHtml(state.data.exam, row, D.getRoomName(state.data.rooms, row.ruangId)),
          '    </div>',
          '    <div class="m-dialog-ft">',
          '      <button type="button" class="m-ft-sec" data-action="close-preview-kartu">Tutup</button>',
          '      <button type="button" class="m-ft-pri" data-action="toast" data-msg="Mencetak 1 kartu peserta: ' + esc(row.siswa.fullName) + '">' + icon('printer', 15) + ' Cetak Kartu Ini</button>',
          '    </div>',
          '  </div>',
          '</div>'
        ].join('');
      }

      // 2. Add / Edit Jadwal Manual Modal
      if (state.activeModal === 'add-jadwal') {
        return [
          '<div class="m-overlay" data-action="close-modal">',
          '  <div class="m-dialog ' + (config.altKey === 'b' ? 'is-sheet' : '') + '">',
          '    <div class="m-dialog-hd"><div class="m-dialog-t">Input Jadwal Manual</div><button type="button" class="m-close-btn" data-action="close-modal">' + icon('x', 18) + '</button></div>',
          '    <form id="form-add-jadwal" class="m-form">',
          '      <label>Tanggal Ujian<input type="date" name="tanggal" value="2026-11-26" required></label>',
          '      <div class="m-form-2"><div><label>Mulai<input type="time" name="waktuMulai" value="07:45" required></label></div><div><label>Selesai<input type="time" name="waktuSelesai" value="09:45" required></label></div></div>',
          '      <label>Mata Pelajaran<select name="mataPelajaran">' + state.data.subjects.map(function (s) { return '<option value="' + esc(s) + '">' + esc(s) + '</option>'; }).join('') + '</select></label>',
          '      <label>Kelas<select name="kelas">' + state.data.classes.map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + '</option>'; }).join('') + '</select></label>',
          '      <div class="m-dialog-ft"><button type="button" class="m-ft-sec" data-action="close-modal">Batal</button><button type="submit" class="m-ft-pri">Simpan Jadwal</button></div>',
          '    </form>',
          '  </div>',
          '</div>'
        ].join('');
      }

      // 3. Add Room Modal
      if (state.activeModal === 'add-room') {
        return [
          '<div class="m-overlay" data-action="close-modal">',
          '  <div class="m-dialog ' + (config.altKey === 'b' ? 'is-sheet' : '') + '">',
          '    <div class="m-dialog-hd"><div class="m-dialog-t">Tambah Ruang Ujian</div><button type="button" class="m-close-btn" data-action="close-modal">' + icon('x', 18) + '</button></div>',
          '    <form id="form-add-room" class="m-form">',
          '      <label>Nama Ruang<input type="text" name="namaRuang" placeholder="Misal: RUANG 05" value="RUANG 05" required></label>',
          '      <label>Kapasitas Kursi<input type="number" name="kapasitas" value="24" min="1" max="60" required></label>',
          '      <div class="m-dialog-ft"><button type="button" class="m-ft-sec" data-action="close-modal">Batal</button><button type="submit" class="m-ft-pri">Simpan Ruang</button></div>',
          '    </form>',
          '  </div>',
          '</div>'
        ].join('');
      }

      // 4. Secondary Action Sheet / Menu (keeps mobile action buttons clean!)
      if (state.activeModal === 'action-sheet') {
        var ctx = state.actionSheetCtx || state.activeTab;
        var items = [];
        if (ctx === 'jadwal') {
          items = [
            { label: 'Download Template Excel', ic: 'download', act: 'toast', msg: 'Template_Jadwal_ASAS_2026.xlsx diunduh' },
            { label: 'Upload Excel Jadwal', ic: 'fileSpreadsheet', act: 'toast', msg: 'Silakan pilih file Excel jadwal untuk diunggah' },
            { label: 'Export / Cetak PDF Jadwal', ic: 'printer', act: 'print-table', msg: 'jadwal' },
            { label: 'Copy Data Jadwal', ic: 'copy', act: 'copy-table', msg: 'jadwal' },
            { label: 'Export Excel Jadwal', ic: 'fileSpreadsheet', act: 'export-excel', msg: 'jadwal' },
            { label: state.editJadwalInline ? 'Matikan Mode Edit' : 'Aktifkan Mode Edit Cepat', ic: 'edit', act: 'toggle-edit-jadwal' }
          ];
        } else if (ctx === 'pengawas') {
          items = [
            { label: 'Generate Otomatis Jadwal Pengawas', ic: 'refreshCw', act: 'regen-pengawas' },
            { label: 'Export Excel Matrix Pengawas', ic: 'fileSpreadsheet', act: 'export-excel', msg: 'pengawas' },
            { label: 'Copy Matrix ke Clipboard', ic: 'copy', act: 'copy-table', msg: 'pengawas' }
          ];
        } else if (ctx === 'ruang') {
          items = [
            { label: 'Distribusi Otomatis (Per Kelas)', ic: 'refreshCw', act: 'set-dist-auto', msg: 'kelas' },
            { label: 'Distribusi Otomatis (Acak)', ic: 'sparkles', act: 'set-dist-auto', msg: 'acak' },
            { label: 'Pengaturan TTD Export', ic: 'settings', act: 'toast', msg: 'Penandatangan: Apriadi, S.Pd, M.Pd' },
            { label: 'Preview 1 Kartu Peserta', ic: 'creditCard', act: 'open-preview-kartu', student: (state.data.distribusi[0] && state.data.distribusi[0].id) || 'd1' },
            { label: 'Export Excel Distribusi Ruang', ic: 'fileSpreadsheet', act: 'export-excel', msg: 'ruang' },
            { label: 'Reset Distribusi Ruangan', ic: 'trash', act: 'reset-dist' }
          ];
        } else if (ctx === 'dh') {
          items = [
            { label: 'Cetak PDF Daftar Hadir', ic: 'printer', act: 'print-table', msg: 'daftar-hadir' },
            { label: 'Export Excel Daftar Hadir', ic: 'fileSpreadsheet', act: 'export-excel', msg: 'daftar-hadir' },
            { label: 'Copy Tabel Daftar Hadir', ic: 'copy', act: 'copy-table', msg: 'daftar-hadir' }
          ];
        } else {
          items = [
            { label: 'Cetak Semua Mapel (PDF)', ic: 'printer', act: 'print-table', msg: 'format-nilai-all' },
            { label: 'Export Semua Mapel (Excel)', ic: 'fileSpreadsheet', act: 'export-excel', msg: 'format-nilai-all' },
            { label: 'Reset Format Mapel ke Default', ic: 'refreshCw', act: 'reset-format-nilai' }
          ];
        }

        return [
          '<div class="m-overlay" data-action="close-modal">',
          '  <div class="m-dialog is-sheet">',
          '    <div class="m-dialog-hd"><div class="m-dialog-t">Menu Tindakan Sekunder</div><button type="button" class="m-close-btn" data-action="close-modal">' + icon('x', 18) + '</button></div>',
          '    <div class="m-sheet-list">',
          items.map(function (it) {
            return '<button type="button" class="m-sheet-btn" data-action="' + esc(it.act) + '" data-ctx="' + esc(it.msg || '') + '" data-msg="' + esc(it.msg || '') + '" data-student="' + esc(it.student || '') + '">' + icon(it.ic, 17) + '<span>' + esc(it.label) + '</span></button>';
          }).join(''),
          '    </div>',
          '  </div>',
          '</div>'
        ].join('');
      }

      // 5. Set Kelompok Pengawas Modal
      if (state.activeModal === 'set-kelompok') {
        return [
          '<div class="m-overlay" data-action="close-modal">',
          '  <div class="m-dialog ' + (config.altKey === 'b' ? 'is-sheet' : '') + '">',
          '    <div class="m-dialog-hd"><div class="m-dialog-t">Set Kelompok &amp; Legenda Pengawas</div><button type="button" class="m-close-btn" data-action="close-modal">' + icon('x', 18) + '</button></div>',
          '    <div class="m-dialog-body">',
          '      <div style="font-size:12px;color:#475569;margin-bottom:10px;">Kelompok I (Angka) &amp; Kelompok II (Huruf) dipasang bergantian antar ruangan.</div>',
          '      <div class="m-grp-sec"><strong>Kelompok I (Angka)</strong>',
          state.data.pengawasGroups.group1.map(function (g) {
            return '<div class="m-grp-item"><span class="dsk-code-badge num">' + esc(g.code) + '</span><div><strong>' + esc(g.name) + '</strong><div style="font-size:11px;color:#64748B;">NIP. ' + esc(g.nip) + '</div></div></div>';
          }).join(''),
          '      </div>',
          '      <div class="m-grp-sec" style="margin-top:10px;"><strong>Kelompok II (Huruf)</strong>',
          state.data.pengawasGroups.group2.map(function (g) {
            return '<div class="m-grp-item"><span class="dsk-code-badge alpha">' + esc(g.code) + '</span><div><strong>' + esc(g.name) + '</strong><div style="font-size:11px;color:#64748B;">NIP. ' + esc(g.nip) + '</div></div></div>';
          }).join(''),
          '      </div>',
          '    </div>',
          '    <div class="m-dialog-ft"><button type="button" class="m-ft-sec" data-action="close-modal">Tutup</button><button type="button" class="m-ft-pri" data-action="regen-pengawas">Putar Ulang Rotasi</button></div>',
          '  </div>',
          '</div>'
        ].join('');
      }

      return '';
    }

    function render() {
      var activeEl = document.activeElement;
      var activeInputKey = activeEl && activeEl.getAttribute ? activeEl.getAttribute('data-input') : null;
      var caretPos = (activeInputKey && typeof activeEl.selectionStart === 'number') ? activeEl.selectionStart : null;

      var desktopHtml = '<div class="desktop-exam-shell">' + DESK.render({ state: state }) + '</div>';
      var mobileHtml = '<div class="mobile-exam-shell">' + config.renderMobile({ state: state, helpers: helpers, D: D }) + '</div>';
      var overlayHtml = renderOverlayHtml();

      root.innerHTML = desktopHtml + mobileHtml + overlayHtml;

      if (activeInputKey) {
        var restored = root.querySelector('[data-input="' + activeInputKey + '"]');
        if (restored) {
          restored.focus();
          if (caretPos !== null && restored.setSelectionRange) {
            restored.setSelectionRange(caretPos, caretPos);
          }
        }
      }
    }

    // Event delegation on root
    root.addEventListener('click', function (e) {
      var tabBtn = e.target.closest('[data-tab], [data-dsk-tab]');
      if (tabBtn) {
        state.activeTab = tabBtn.getAttribute('data-tab') || tabBtn.getAttribute('data-dsk-tab');
        state.activeModal = null;
        render();
        return;
      }

      var actEl = e.target.closest('[data-action]');
      if (!actEl) return;
      var act = actEl.getAttribute('data-action');
      var msg = actEl.getAttribute('data-msg');
      var ctx = actEl.getAttribute('data-ctx');

      if (act === 'toast') {
        state.activeModal = null;
        notify(msg || 'Berhasil dijalankan', 'success');
        render();
      } else if (act === 'copy-table') {
        state.activeModal = null;
        notify('Data ' + (ctx || state.activeTab) + ' disalin ke clipboard', 'success');
        render();
      } else if (act === 'print-table') {
        state.activeModal = null;
        notify('Menyiapkan dokumen Cetak PDF (' + (ctx || state.activeTab) + ')', 'info');
        render();
      } else if (act === 'export-excel') {
        state.activeModal = null;
        notify('File Excel ' + (ctx || state.activeTab) + '.xlsx berhasil dibuat', 'success');
        render();
      } else if (act === 'open-action-sheet') {
        state.actionSheetCtx = actEl.getAttribute('data-ctx') || state.activeTab;
        state.activeModal = 'action-sheet';
        render();
      } else if (act === 'close-modal') {
        if (actEl.classList.contains('m-overlay') && e.target !== actEl) return;
        state.activeModal = null;
        render();
      } else if (act === 'open-preview-kartu') {
        state.activeModal = null;
        state.previewStudentId = actEl.getAttribute('data-student') || (state.data.distribusi[0] && state.data.distribusi[0].id);
        render();
      } else if (act === 'close-preview-kartu' || act === 'close-preview-backdrop') {
        if (act === 'close-preview-backdrop' && e.target !== actEl) return;
        state.previewStudentId = null;
        render();
      } else if (act === 'prev-preview-student') {
        var idxP = Number(actEl.getAttribute('data-idx') || 0);
        var prevIdx = (idxP - 1 + state.data.distribusi.length) % state.data.distribusi.length;
        state.previewStudentId = state.data.distribusi[prevIdx].id;
        render();
      } else if (act === 'next-preview-student') {
        var idxN = Number(actEl.getAttribute('data-idx') || 0);
        var nextIdx = (idxN + 1) % state.data.distribusi.length;
        state.previewStudentId = state.data.distribusi[nextIdx].id;
        render();
      } else if (act === 'open-add-jadwal') {
        state.activeModal = 'add-jadwal';
        render();
      } else if (act === 'toggle-edit-jadwal') {
        state.activeModal = null;
        state.editJadwalInline = !state.editJadwalInline;
        render();
      } else if (act === 'delete-jadwal-group') {
        var idsStr = actEl.getAttribute('data-ids') || '';
        var idList = idsStr.split(',');
        state.data.jadwal = state.data.jadwal.filter(function (j) { return idList.indexOf(j.id) === -1; });
        notify('Sesi mata pelajaran dihapus dari jadwal', 'success');
        render();
      } else if (act === 'set-jadwal-class') {
        state.jadwalFilterClass = actEl.getAttribute('data-class') || 'ALL';
        state.page.jadwal = 1;
        render();
      } else if (act === 'regen-pengawas') {
        state.activeModal = null;
        state.pengawasSeed = (state.pengawasSeed + 1) % 4;
        notify('Rotasi pengawas diperbarui otomatis', 'success');
        render();
      } else if (act === 'open-pengawas-group') {
        state.activeModal = 'set-kelompok';
        render();
      } else if (act === 'toggle-pengawas-legend') {
        state.showPengawasLegend = !state.showPengawasLegend;
        render();
      } else if (act === 'set-pengawas-room') {
        state.pengawasFilterRoom = actEl.getAttribute('data-room') || 'ALL';
        state.page.pengawas = 1;
        render();
      } else if (act === 'open-add-room') {
        state.activeModal = 'add-room';
        render();
      } else if (act === 'delete-room') {
        var rId = actEl.getAttribute('data-room');
        var used = state.data.distribusi.some(function (d) { return d.ruangId === rId; });
        if (used) {
          notify('Pindahkan atau reset peserta sebelum menghapus ruang ini', 'error');
        } else {
          state.data.rooms = state.data.rooms.filter(function (r) { return r.id !== rId; });
          if (state.ruangFilterRoom === rId) state.ruangFilterRoom = 'ALL';
          notify('Ruang berhasil dihapus', 'success');
          render();
        }
      } else if (act === 'filter-room') {
        var targetRoom = actEl.getAttribute('data-room') || 'ALL';
        state.ruangFilterRoom = (state.ruangFilterRoom === targetRoom && targetRoom !== 'ALL') ? 'ALL' : targetRoom;
        state.page.ruang = 1;
        render();
      } else if (act === 'set-dist-auto' || act === 'dist-auto') {
        state.activeModal = null;
        if (msg) state.distMode = msg;
        var roomsAvail = state.data.rooms.slice(0, 3);
        state.data.distribusi.forEach(function (d, idx) {
          var targetR = roomsAvail[idx % roomsAvail.length];
          d.ruangId = targetR.id;
          d.nomorMeja = Math.floor(idx / roomsAvail.length) + 1;
        });
        notify('Peserta didistribusikan ulang (' + state.distMode + ')', 'success');
        render();
      } else if (act === 'reset-dist') {
        state.activeModal = null;
        state.data.distribusi = D.clone().distribusi;
        notify('Distribusi dikembalikan ke posisi awal', 'info');
        render();
      } else if (act === 'set-dh-doc') {
        state.dhDocType = actEl.getAttribute('data-doc') || 'dh-peserta';
        state.page.dh = 1;
        render();
      } else if (act === 'set-dh-status-filter') {
        state.dhStatusFilter = actEl.getAttribute('data-status') || 'ALL';
        state.page.dh = 1;
        render();
      } else if (act === 'set-attendance') {
        var sid = actEl.getAttribute('data-id');
        var nextStatus = actEl.getAttribute('data-status');
        var now = Date.now();
        if (state.tapLocks[sid] && (now - state.tapLocks[sid]) < 350) {
          return;
        }
        state.tapLocks[sid] = now;
        var found = state.data.distribusi.find(function (d) { return d.id === sid; });
        if (found) {
          found.statusHadir = nextStatus;
          notify(found.siswa.fullName + ' ditandai ' + nextStatus, 'success');
          render();
        }
      } else if (act === 'select-mapel') {
        state.selectedFormatId = actEl.getAttribute('data-mapel');
        render();
      } else if (act === 'toggle-format-panel') {
        state.formatPanelOpen = !state.formatPanelOpen;
        render();
      } else if (act === 'set-format-tipe') {
        var fmtT = state.data.formatNilai.find(function (f) { return f.id === state.selectedFormatId; });
        if (fmtT) {
          fmtT.tipe = actEl.getAttribute('data-tipe');
          if (fmtT.tipe === 'pilihan_ganda') { fmtT.bobotPG = 100; fmtT.bobotEsai = 0; fmtT.jumlahEsai = 0; fmtT.jumlahPG = fmtT.jumlahPG || 40; }
          else if (fmtT.tipe === 'esai') { fmtT.bobotPG = 0; fmtT.bobotEsai = 100; fmtT.jumlahPG = 0; fmtT.jumlahEsai = fmtT.jumlahEsai || 10; }
          else { fmtT.bobotPG = 60; fmtT.bobotEsai = 40; fmtT.jumlahPG = fmtT.jumlahPG || 40; fmtT.jumlahEsai = fmtT.jumlahEsai || 5; }
          fmtT.isCustom = true;
          render();
        }
      } else if (act === 'save-format-nilai') {
        state.formatPanelOpen = false;
        notify('Konfigurasi format penilaian disimpan', 'success');
        render();
      } else if (act === 'reset-format-nilai') {
        state.activeModal = null;
        state.data.formatNilai = D.clone().formatNilai;
        notify('Format penilaian dikembalikan ke default', 'info');
        render();
      } else if (act === 'toggle-expand') {
        var ek = actEl.getAttribute('data-expand-id');
        state.expandedIds[ek] = !state.expandedIds[ek];
        render();
      } else if (act === 'page-prev' || act === 'page-next') {
        var pk = actEl.getAttribute('data-page-key') || state.activeTab;
        var delta = act === 'page-prev' ? -1 : 1;
        state.page[pk] = Math.max(1, (state.page[pk] || 1) + delta);
        render();
      }
    });

    root.addEventListener('input', function (e) {
      var key = e.target.getAttribute('data-input');
      if (!key) return;
      state[key] = e.target.value;
      if (key === 'jadwalSearch') state.page.jadwal = 1;
      if (key === 'pengawasSearch') state.page.pengawas = 1;
      if (key === 'ruangSearch') state.page.ruang = 1;
      if (key === 'dhSearch') state.page.dh = 1;
      if (key === 'nilaiSearch') state.page.nilai = 1;
      render();
    });

    root.addEventListener('change', function (e) {
      var act = e.target.getAttribute('data-action');
      if (act === 'change-entries') {
        state.entriesPerPage = Number(e.target.value) || 10;
        Object.keys(state.page).forEach(function (k) { state.page[k] = 1; });
        render();
      } else if (act === 'switch-preview-student') {
        state.previewStudentId = e.target.value;
        render();
      } else if (act === 'change-dh-room') {
        state.dhRoom = e.target.value;
        state.page.dh = 1;
        render();
      } else if (act === 'change-dh-class') {
        state.dhClass = e.target.value;
        state.page.dh = 1;
        render();
      } else if (act === 'change-nilai-room') {
        state.nilaiRoom = e.target.value;
        state.page.nilai = 1;
        render();
      } else if (act === 'update-format-field') {
        var fKey = e.target.getAttribute('data-field');
        var fmt = state.data.formatNilai.find(function (f) { return f.id === state.selectedFormatId; });
        if (fmt && fKey) {
          if (fKey === 'kolomRemedial') fmt.kolomRemedial = !!e.target.checked;
          else {
            fmt[fKey] = Math.max(0, Number(e.target.value) || 0);
            if (fKey === 'bobotPG') {
              fmt.bobotPG = Math.min(100, fmt.bobotPG);
              fmt.bobotEsai = 100 - fmt.bobotPG;
            }
          }
          fmt.isCustom = true;
          render();
        }
      }
    });

    root.addEventListener('submit', function (e) {
      e.preventDefault();
      if (e.target.id === 'form-add-jadwal') {
        var fd = new FormData(e.target);
        state.data.jadwal.push({
          id: 'j-' + Date.now(),
          tanggal: fd.get('tanggal'),
          waktuMulai: fd.get('waktuMulai'),
          waktuSelesai: fd.get('waktuSelesai'),
          sesiKe: 1,
          mataPelajaran: fd.get('mataPelajaran'),
          subjectId: 'mapel-new',
          kelas: fd.get('kelas')
        });
        state.activeModal = null;
        notify('Jadwal ' + fd.get('mataPelajaran') + ' (' + fd.get('kelas') + ') ditambahkan', 'success');
        render();
      } else if (e.target.id === 'form-add-room') {
        var fdR = new FormData(e.target);
        state.data.rooms.push({
          id: 'r-' + Date.now(),
          namaRuang: String(fdR.get('namaRuang')).toUpperCase(),
          kapasitas: Number(fdR.get('kapasitas')) || 20
        });
        state.activeModal = null;
        notify('Ruang ' + String(fdR.get('namaRuang')).toUpperCase() + ' ditambahkan', 'success');
        render();
      }
    });

    // Inject base overlay + desktop preserved CSS
    var styleEl = document.createElement('style');
    styleEl.textContent = DESK.CSS + '\n' + [
      '.m-overlay{position:fixed;inset:0;z-index:9500;background:rgba(15,23,42,0.58);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;padding:12px;}',
      '.m-dialog{width:100%;max-width:410px;max-height:92vh;overflow-y:auto;background:#FFFFFF;border-radius:18px;box-shadow:0 24px 60px rgba(15,23,42,0.32);display:flex;flex-direction:column;}',
      '.m-dialog.is-sheet{align-self:flex-end;margin-bottom:0;border-bottom-left-radius:0;border-bottom-right-radius:0;max-width:440px;}',
      '.m-dialog-hd{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;padding:14px 16px;border-bottom:1px solid #E2E8F0;}',
      '.m-dialog-t{font-size:14.5px;font-weight:800;color:#0F172A;display:flex;align-items:center;gap:6px;}',
      '.m-dialog-s{font-size:11.5px;color:#64748B;margin-top:2px;}',
      '.m-close-btn{width:36px;height:36px;border-radius:10px;border:1px solid #E2E8F0;background:#F8FAFC;color:#475569;display:flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0;}',
      '.m-dialog-ctrl{padding:10px 16px;background:#F8FAFC;border-bottom:1px solid #E2E8F0;display:flex;flex-direction:column;gap:8px;}',
      '.m-ctrl-select{width:100%;height:38px;border:1px solid #CBD5E1;border-radius:10px;padding:0 10px;font-size:12.5px;background:#fff;color:#0F172A;font-weight:600;}',
      '.m-prev-next{display:flex;align-items:center;justify-content:space-between;gap:8px;}',
      '.m-mini-nav{display:inline-flex;align-items:center;gap:4px;min-height:36px;padding:6px 10px;border-radius:8px;border:1px solid #CBD5E1;background:#fff;color:#0F172A;font-size:12px;font-weight:600;cursor:pointer;}',
      '.m-nav-cnt{font-size:11.5px;font-weight:700;color:#64748B;}',
      '.m-dialog-body{padding:14px 16px;}',
      '.m-dialog-ft{display:flex;align-items:center;justify-content:flex-end;gap:8px;padding:12px 16px;border-top:1px solid #E2E8F0;background:#F8FAFC;}',
      '.m-ft-sec{min-height:42px;padding:0 14px;border-radius:10px;border:1px solid #CBD5E1;background:#fff;color:#334155;font-size:12.5px;font-weight:600;cursor:pointer;}',
      '.m-ft-pri{min-height:42px;padding:0 16px;border-radius:10px;border:0;background:#059669;color:#fff;font-size:12.5px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:6px;}',
      '.m-form{padding:14px 16px;display:flex;flex-direction:column;gap:10px;}',
      '.m-form label{display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:600;color:#334155;}',
      '.m-form input,.m-form select{height:40px;border:1px solid #CBD5E1;border-radius:10px;padding:0 10px;font-size:13px;background:#fff;color:#0F172A;}',
      '.m-form-2{display:grid;grid-template-columns:1fr 1fr;gap:8px;}',
      '.m-sheet-list{padding:10px 14px 18px;display:flex;flex-direction:column;gap:6px;}',
      '.m-sheet-btn{width:100%;min-height:44px;display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;border:1px solid #E2E8F0;background:#fff;color:#0F172A;font-size:13px;font-weight:600;cursor:pointer;text-align:left;}',
      '.m-grp-item{display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px dashed #E2E8F0;font-size:12px;}',
      '#manda-toast-host,#manda-toast-host>div{pointer-events:none !important;}',
      '#manda-toast-host{top:62px !important;right:12px !important;left:12px !important;max-width:none !important;}'
    ].join('\n');
    document.head.appendChild(styleEl);

    render();
    return { state: state, render: render, previewCtrl: previewCtrl };
  }

  global.UJIAN_APP_CORE = { create: createExamApp };
})(window);
