(function (global) {
  'use strict';

  function icon(name, size, cls) {
    return (global.MANDA_UI && global.MANDA_UI.icon) ? global.MANDA_UI.icon(name, size || 16, cls || '') : '';
  }

  function renderDesktopShell(opts) {
    var D = global.UJIAN_TABS_DATA;
    var state = opts.state;
    var activeTab = state.activeTab;
    var esc = D.esc;

    var sidebarItems = [
      { id: 'jadwal', label: 'Jadwal Ujian', ic: 'calendarClock' },
      { id: 'pengawas', label: 'Pengawas', ic: 'users' },
      { id: 'ruang', label: 'Ruang & Peserta', ic: 'grid' },
      { id: 'dh', label: 'Daftar Hadir', ic: 'clipboardCheck' },
      { id: 'nilai', label: 'Format Nilai', ic: 'award' },
      { id: 'kartu', label: 'Kartu & ID', ic: 'creditCard' }
    ];

    var tabContentHtml = '';
    if (activeTab === 'jadwal') tabContentHtml = renderDesktopJadwal(state, D);
    else if (activeTab === 'pengawas') tabContentHtml = renderDesktopPengawas(state, D);
    else if (activeTab === 'ruang') tabContentHtml = renderDesktopRuang(state, D);
    else if (activeTab === 'dh') tabContentHtml = renderDesktopDaftarHadir(state, D);
    else if (activeTab === 'nilai') tabContentHtml = renderDesktopFormatNilai(state, D);
    else tabContentHtml = renderDesktopKartu(state, D);

    return [
      '<div class="dsk-layout">',
      '  <aside class="dsk-sidebar">',
      '    <div class="dsk-brand">',
      '      <div class="dsk-logo">M</div>',
      '      <div><div class="dsk-brand-t">MANDALOTIM</div><div class="dsk-brand-s">Manda Pocket App</div></div>',
      '    </div>',
      '    <div class="dsk-back">' + icon('arrowLeft', 14) + ' Kembali ke Dashboard</div>',
      '    <div class="dsk-nav-sec">',
      '      <div class="dsk-nav-hd">' + icon('clipboardCheck', 14) + ' MANAJEMEN UJIAN</div>',
      sidebarItems.map(function (it) {
        return '<button type="button" class="dsk-side-btn ' + (activeTab === it.id ? 'active' : '') + '" data-dsk-tab="' + it.id + '">' + icon(it.ic, 15) + '<span>' + esc(it.label) + '</span></button>';
      }).join(''),
      '    </div>',
      '  </aside>',
      '  <div class="dsk-main">',
      '    <header class="dsk-topbar">',
      '      <div class="dsk-user">',
      '        <div class="dsk-avatar">M</div>',
      '        <div><div class="dsk-uname">Muhammad Yusri, SS, M.Pd</div><div class="dsk-urole">Admin Sistem</div></div>',
      '      </div>',
      '      <div class="dsk-top-acts">',
      '        <span class="dsk-pill-preserve">Desktop Matrix Asli (&ge;768px Terjaga 100%)</span>',
      '      </div>',
      '    </header>',
      '    <div class="dsk-content">',
      '      <div class="dsk-crumb">Dashboard &rsaquo; <span>Manajemen Ujian</span></div>',
      '      <section class="dsk-hero">',
      '        <div class="dsk-hero-top">',
      '          <div>',
      '            <div class="dsk-hero-kicker">MANAJEMEN UJIAN <span class="dsk-badge-aktif">&bull; Status: Aktif</span></div>',
      '            <h1 class="dsk-hero-title">' + esc(state.data.exam.namaUjian) + '</h1>',
      '            <div class="dsk-hero-chips">',
      '              <span>' + esc(state.data.exam.jenis) + '</span>',
      '              <span>' + esc(state.data.exam.tahunAjaran) + ' &bull; ' + esc(state.data.exam.semester) + '</span>',
      '              <span>' + icon('calendarDays', 12) + ' ' + esc(D.formatIndoShort(state.data.exam.tanggalMulai)) + ' &ndash; ' + esc(D.formatIndoShort(state.data.exam.tanggalSelesai)) + '</span>',
      '            </div>',
      '          </div>',
      '          <button type="button" class="dsk-btn-white" data-action="toast" data-msg="Mode desktop: Ujian Aktif ASAS Ganjil 2026/2027">+ Ujian Baru</button>',
      '        </div>',
      '        <div class="dsk-hero-select">Ganti Ujian Aktif (1 agenda tersimpan) ' + icon('chevronDown', 14) + '</div>',
      '      </section>',
      '      <nav class="dsk-tabs" aria-label="Tab Manajemen Ujian Desktop">',
      sidebarItems.map(function (it) {
        return '<button type="button" class="dsk-tab-pill ' + (activeTab === it.id ? 'active' : '') + '" data-dsk-tab="' + it.id + '">' + icon(it.ic, 15) + '<span>' + esc(it.label) + '</span></button>';
      }).join(''),
      '      </nav>',
      '      <div class="dsk-panel">' + tabContentHtml + '</div>',
      '    </div>',
      '  </div>',
      '</div>'
    ].join('');
  }

  function renderDataTableToolbarHtml(total, entriesPerPage, contextKey) {
    return [
      '<div class="dsk-dt-bar">',
      '  <div class="dsk-dt-left">',
      '    <button type="button" class="dsk-dt-btn" data-action="copy-table" data-ctx="' + contextKey + '">' + icon('copy', 13) + ' Copy</button>',
      '    <button type="button" class="dsk-dt-btn" data-action="print-table" data-ctx="' + contextKey + '">' + icon('printer', 13) + ' Print</button>',
      '    <button type="button" class="dsk-dt-btn dsk-dt-excel" data-action="export-excel" data-ctx="' + contextKey + '">' + icon('fileSpreadsheet', 13) + ' Excel</button>',
      '  </div>',
      '  <div class="dsk-dt-right">',
      '    <label class="dsk-entries-lbl">Show ',
      '      <select class="dsk-select" data-action="change-entries">',
      [10, 25, 50, 100, 9999].map(function (n) {
        var lbl = n === 9999 ? 'Semua' : n;
        return '<option value="' + n + '" ' + (Number(entriesPerPage) === n ? 'selected' : '') + '>' + lbl + '</option>';
      }).join(''),
      '      </select> entries',
      '    </label>',
      '    <span class="dsk-dt-count">Menampilkan ' + total + ' entri</span>',
      '  </div>',
      '</div>'
    ].join('');
  }

  function renderDesktopJadwal(state, D) {
    var pivot = D.groupJadwalPivot(state.data.jadwal, state.jadwalSearch);
    var esc = D.esc;
    var rowsHtml = '';
    var rowNum = 0;

    if (!pivot.dateGroups.length) {
      rowsHtml = '<tr><td colspan="' + (4 + pivot.classes.length) + '" class="dsk-empty">Tidak ada jadwal sesuai pencarian.</td></tr>';
    } else {
      pivot.dateGroups.forEach(function (dg) {
        rowNum++;
        var span = dg.sessions.length;
        dg.sessions.forEach(function (ses, sIdx) {
          rowsHtml += '<tr>';
          if (sIdx === 0) {
            rowsHtml += '<td rowspan="' + span + '" class="dsk-tc dsk-bold">' + rowNum + '</td>';
            rowsHtml += '<td rowspan="' + span + '"><div class="dsk-bold">' + esc(D.formatIndoDay(dg.tanggal)) + '</div><div class="dsk-muted">' + esc(D.formatIndoShort(dg.tanggal)) + '</div></td>';
          }
          rowsHtml += '<td class="dsk-mono">' + esc(ses.waktuMulai) + ' - ' + esc(ses.waktuSelesai) + '</td>';
          pivot.classes.forEach(function (cls) {
            var item = ses.byKelas[cls];
            if (item) {
              rowsHtml += '<td><div class="dsk-cell-chip">' + esc(item.mataPelajaran) + '</div></td>';
            } else {
              rowsHtml += '<td class="dsk-tc dsk-muted">-</td>';
            }
          });
          rowsHtml += '<td class="dsk-tc"><button type="button" class="dsk-icon-btn" data-action="open-add-jadwal" title="Edit / Tambah">' + icon('edit', 14) + '</button></td>';
          rowsHtml += '</tr>';
        });
      });
    }

    return [
      '<div class="dsk-toolbar">',
      '  <div class="dsk-btn-group">',
      '    <button type="button" class="dsk-btn-primary" data-action="open-add-jadwal">' + icon('plus', 14) + ' Input Manual</button>',
      '    <button type="button" class="dsk-btn-sec" data-action="toast" data-msg="Template Excel jadwal diunduh">' + icon('download', 14) + ' Template Excel</button>',
      '    <button type="button" class="dsk-btn-sec" data-action="toast" data-msg="Dialog Upload Excel dibuka">' + icon('fileSpreadsheet', 14) + ' Upload Excel</button>',
      '    <button type="button" class="dsk-btn-sec" data-action="print-table" data-ctx="jadwal">' + icon('printer', 14) + ' Export / Cetak Jadwal</button>',
      '    <button type="button" class="dsk-btn-sec" data-action="toggle-edit-jadwal">' + icon('edit', 14) + (state.editJadwalInline ? ' Selesai Edit' : ' Edit Jadwal') + '</button>',
      '  </div>',
      '  <div class="dsk-search"><input type="text" placeholder="Cari mapel / kelas..." value="' + esc(state.jadwalSearch) + '" data-input="jadwalSearch"></div>',
      '</div>',
      renderDataTableToolbarHtml(pivot.dateGroups.length, state.entriesPerPage, 'jadwal'),
      '<div class="dsk-table-wrap">',
      '  <table class="dsk-table">',
      '    <thead><tr><th>No</th><th>Hari / Tanggal</th><th>Waktu</th>' + pivot.classes.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '<th>Aksi</th></tr></thead>',
      '    <tbody>' + rowsHtml + '</tbody>',
      '  </table>',
      '</div>'
    ].join('');
  }

  function renderDesktopPengawas(state, D) {
    var esc = D.esc;
    var matrix = D.buildPengawasMatrix(state.data.jadwal, state.data.rooms, state.data.pengawasGroups, state.pengawasSeed);
    var q = String(state.pengawasSearch || '').toLowerCase();
    var filtered = matrix.filter(function (m) {
      if (!q) return true;
      return m.mapelSummary.toLowerCase().indexOf(q) !== -1 || D.formatIndoFull(m.tanggal).toLowerCase().indexOf(q) !== -1;
    });

    return [
      '<div class="dsk-toolbar">',
      '  <div class="dsk-btn-group">',
      '    <button type="button" class="dsk-btn-primary" data-action="regen-pengawas">' + icon('refreshCw', 14) + ' Generate Otomatis</button>',
      '    <button type="button" class="dsk-btn-sec" data-action="open-pengawas-group">' + icon('settings', 14) + ' Set Kelompok</button>',
      '    <button type="button" class="dsk-btn-sec" data-action="export-excel" data-ctx="pengawas">' + icon('fileSpreadsheet', 14) + ' Export Excel Matrix</button>',
      '  </div>',
      '  <div class="dsk-search"><input type="text" placeholder="Cari tanggal / mapel..." value="' + esc(state.pengawasSearch) + '" data-input="pengawasSearch"></div>',
      '</div>',
      '<div class="dsk-amber-banner">' + icon('shieldCheck', 16) + ' <div><strong>Aturan Rotasi Pengawas:</strong> Jadwal pengawas dirotasi antar ruang setiap sesi (<strong>Kelompok I Angka</strong> &amp; <strong>Kelompok II Huruf</strong>) untuk mencegah pengawas bertugas di ruangan yang sama secara berurutan.</div></div>',
      '<div class="dsk-table-wrap">',
      '  <table class="dsk-table">',
      '    <thead><tr><th>No</th><th>Hari / Tanggal</th><th>Jam</th><th>Waktu</th>' + state.data.rooms.map(function (r) { return '<th>' + esc(r.namaRuang) + '</th>'; }).join('') + '</tr></thead>',
      '    <tbody>',
      filtered.map(function (m, idx) {
        return '<tr><td class="dsk-tc dsk-bold">' + (idx + 1) + '</td><td><div class="dsk-bold">' + esc(D.formatIndoDay(m.tanggal)) + '</div><div class="dsk-muted">' + esc(D.formatIndoShort(m.tanggal)) + '</div></td><td class="dsk-tc dsk-bold">' + esc(m.jamRoman) + '</td><td class="dsk-mono">' + esc(m.waktuMulai) + ' - ' + esc(m.waktuSelesai) + '</td>' + state.data.rooms.map(function (r) {
          var codes = m.assignments[r.id] || [];
          if (!codes.length) return '<td class="dsk-tc dsk-muted">-</td>';
          return '<td class="dsk-tc">' + codes.map(function (c, ci) {
            return '<span class="dsk-code-badge ' + (ci === 0 ? 'num' : 'alpha') + '">' + esc(c) + '</span>';
          }).join(' ') + '</td>';
        }).join('') + '</tr>';
      }).join(''),
      '    </tbody>',
      '  </table>',
      '</div>',
      '<div class="dsk-legend-grid">',
      '  <div class="dsk-legend-box"><h4>Legenda Kelompok I (Angka)</h4>' + state.data.pengawasGroups.group1.map(function (g) {
        return '<div class="dsk-legend-row"><span class="dsk-code-badge num">' + esc(g.code) + '</span><div><div class="dsk-bold">' + esc(g.name) + '</div><div class="dsk-muted">NIP. ' + esc(g.nip) + '</div></div></div>';
      }).join('') + '</div>',
      '  <div class="dsk-legend-box"><h4>Legenda Kelompok II (Huruf)</h4>' + state.data.pengawasGroups.group2.map(function (g) {
        return '<div class="dsk-legend-row"><span class="dsk-code-badge alpha">' + esc(g.code) + '</span><div><div class="dsk-bold">' + esc(g.name) + '</div><div class="dsk-muted">NIP. ' + esc(g.nip) + '</div></div></div>';
      }).join('') + '</div>',
      '</div>'
    ].join('');
  }

  function renderDesktopRuang(state, D) {
    var esc = D.esc;
    var q = String(state.ruangSearch || '').toLowerCase();
    var filtered = state.data.distribusi.filter(function (row) {
      var matchRoom = state.ruangFilterRoom === 'ALL' || row.ruangId === state.ruangFilterRoom;
      var matchQ = !q || row.siswa.fullName.toLowerCase().indexOf(q) !== -1 || row.siswa.nis.indexOf(q) !== -1 || row.nomorPeserta.toLowerCase().indexOf(q) !== -1;
      return matchRoom && matchQ;
    });
    var sliced = filtered.slice(0, Number(state.entriesPerPage) || 10);

    return [
      '<div class="dsk-subhead"><div><h3>Master Ruang Ujian</h3><p>Kelola kapasitas ruang dan filter distribusi peserta.</p></div><button type="button" class="dsk-btn-primary" data-action="open-add-room">' + icon('plus', 14) + ' Tambah Ruang</button></div>',
      '<div class="dsk-room-grid">',
      state.data.rooms.map(function (r) {
        var count = state.data.distribusi.filter(function (d) { return d.ruangId === r.id; }).length;
        var pct = Math.min(100, Math.round((count / (r.kapasitas || 1)) * 100));
        var active = state.ruangFilterRoom === r.id;
        return [
          '<div class="dsk-room-card ' + (active ? 'active' : '') + '" data-action="filter-room" data-room="' + esc(r.id) + '">',
          '  <div class="dsk-room-top"><strong>' + esc(r.namaRuang) + '</strong><span>' + count + '/' + r.kapasitas + '</span></div>',
          '  <div class="dsk-prog"><div class="dsk-prog-fill" style="width:' + pct + '%"></div></div>',
          '  <div class="dsk-muted">Klik untuk filter (' + pct + '% terisi)</div>',
          '</div>'
        ].join('');
      }).join(''),
      '</div>',
      '<div class="dsk-toolbar" style="margin-top:14px;">',
      '  <div class="dsk-btn-group">',
      '    <button type="button" class="dsk-btn-primary" data-action="dist-auto">' + icon('refreshCw', 14) + ' Distribusi Otomatis (' + esc(state.distMode) + ')</button>',
      '    <button type="button" class="dsk-btn-sec" data-action="open-preview-kartu" data-student="' + esc((sliced[0] && sliced[0].id) || 'd1') + '">' + icon('eye', 14) + ' Preview Kartu (On-Demand)</button>',
      '    <button type="button" class="dsk-btn-sec" data-action="toast" data-msg="Pengaturan TTD Export dibuka">' + icon('settings', 14) + ' TTD Export</button>',
      '  </div>',
      '  <div class="dsk-search"><input type="text" placeholder="Cari nama / NIS / no peserta..." value="' + esc(state.ruangSearch) + '" data-input="ruangSearch"></div>',
      '</div>',
      renderDataTableToolbarHtml(filtered.length, state.entriesPerPage, 'ruang'),
      '<div class="dsk-table-wrap">',
      '  <table class="dsk-table">',
      '    <thead><tr><th>No</th><th>Ruang</th><th>Meja</th><th>NIS</th><th>NISN</th><th>Nama Peserta</th><th>Kelas</th><th>Kartu</th></tr></thead>',
      '    <tbody>',
      sliced.map(function (row, idx) {
        return '<tr><td class="dsk-tc">' + (idx + 1) + '</td><td><strong>' + esc(D.getRoomName(state.data.rooms, row.ruangId)) + '</strong></td><td class="dsk-tc">' + row.nomorMeja + '</td><td class="dsk-mono">' + esc(row.siswa.nis) + '</td><td class="dsk-mono">' + esc(row.siswa.nisn) + '</td><td><strong>' + esc(row.siswa.fullName) + '</strong><div class="dsk-muted">' + esc(row.nomorPeserta) + '</div></td><td><span class="dsk-class-pill">' + esc(row.siswa.className) + '</span></td><td class="dsk-tc"><button type="button" class="dsk-btn-sec dsk-btn-xs" data-action="open-preview-kartu" data-student="' + esc(row.id) + '">' + icon('creditCard', 13) + ' Preview</button></td></tr>';
      }).join(''),
      '    </tbody>',
      '  </table>',
      '</div>'
    ].join('');
  }

  function renderDesktopDaftarHadir(state, D) {
    var esc = D.esc;
    var q = String(state.dhSearch || '').toLowerCase();
    var docType = state.dhDocType || 'dh-peserta';

    var listHtml = '';
    if (docType === 'dh-pengawas') {
      var allPw = state.data.pengawasGroups.group1.concat(state.data.pengawasGroups.group2);
      listHtml = '<table class="dsk-table"><thead><tr><th>No</th><th>Nama Pengawas</th><th>NIP</th><th>Pangkat / Gol</th><th>Kode Kelompok</th></tr></thead><tbody>' +
        allPw.map(function (p, i) {
          return '<tr><td class="dsk-tc">' + (i + 1) + '</td><td><strong>' + esc(p.name) + '</strong></td><td class="dsk-mono">' + esc(p.nip) + '</td><td>' + esc(p.pangkat) + '</td><td class="dsk-tc"><span class="dsk-code-badge num">' + esc(p.code) + '</span></td></tr>';
        }).join('') + '</tbody></table>';
    } else if (docType === 'dh-panitia') {
      listHtml = '<table class="dsk-table"><thead><tr><th>No</th><th>Nama Panitia</th><th>NIP</th><th>Pangkat / Gol</th><th>Jabatan</th></tr></thead><tbody>' +
        state.data.panitia.map(function (p, i) {
          return '<tr><td class="dsk-tc">' + (i + 1) + '</td><td><strong>' + esc(p.name) + '</strong></td><td class="dsk-mono">' + esc(p.nip) + '</td><td>' + esc(p.pangkat) + '</td><td>' + esc(p.jabatan) + '</td></tr>';
        }).join('') + '</tbody></table>';
    } else {
      var rows = state.data.distribusi.filter(function (row) {
        var matchRoom = state.dhRoom === 'ALL' || row.ruangId === state.dhRoom;
        var matchCls = state.dhClass === 'ALL' || row.siswa.className === state.dhClass;
        var matchQ = !q || row.siswa.fullName.toLowerCase().indexOf(q) !== -1 || row.siswa.nis.indexOf(q) !== -1 || row.siswa.nisn.indexOf(q) !== -1;
        return matchRoom && matchCls && matchQ;
      });
      var sliced = rows.slice(0, Number(state.entriesPerPage) || 10);
      listHtml = '<table class="dsk-table"><thead><tr><th>No</th><th>No. Peserta</th><th>NIS</th><th>NISN</th><th>Nama Peserta</th><th>Kelas</th><th>Ruang</th></tr></thead><tbody>' +
        sliced.map(function (r, i) {
          return '<tr><td class="dsk-tc">' + (i + 1) + '</td><td class="dsk-mono">' + esc(r.nomorPeserta) + '</td><td class="dsk-mono">' + esc(r.siswa.nis) + '</td><td class="dsk-mono">' + esc(r.siswa.nisn) + '</td><td><strong>' + esc(r.siswa.fullName) + '</strong></td><td>' + esc(r.siswa.className) + '</td><td>' + esc(D.getRoomName(state.data.rooms, r.ruangId)) + '</td></tr>';
        }).join('') + '</tbody></table>';
    }

    return [
      '<p class="dsk-muted" style="margin-bottom:10px;">Generate dan export daftar hadir ujian. Pilih jenis daftar hadir yang ingin di-export ke PDF / Excel.</p>',
      '<div class="dsk-doc-grid">',
      '  <div class="dsk-doc-card ' + (docType === 'dh-peserta' ? 'active' : '') + '" data-action="set-dh-doc" data-doc="dh-peserta">',
      '    <div class="dsk-doc-title">' + icon('clipboardCheck', 16) + ' Daftar Hadir Peserta</div>',
      '    <p>Generate daftar hadir peserta berdasarkan siswa per ruang ujian.</p>',
      '    <div class="dsk-doc-acts"><button type="button" class="dsk-btn-sec dsk-btn-xs" data-action="print-table" data-ctx="dh">' + icon('printer', 12) + ' Cetak PDF</button><button type="button" class="dsk-btn-sec dsk-btn-xs" data-action="export-excel" data-ctx="dh">' + icon('download', 12) + ' Export Excel</button></div>',
      '  </div>',
      '  <div class="dsk-doc-card ' + (docType === 'dh-pengawas' ? 'active' : '') + '" data-action="set-dh-doc" data-doc="dh-pengawas">',
      '    <div class="dsk-doc-title">' + icon('users', 16) + ' Daftar Hadir Pengawas</div>',
      '    <p>Generate daftar hadir seluruh pengawas yang ditugaskan.</p>',
      '    <div class="dsk-doc-acts"><button type="button" class="dsk-btn-sec dsk-btn-xs" data-action="export-excel" data-ctx="dh-pw">' + icon('download', 12) + ' Export Excel</button></div>',
      '  </div>',
      '  <div class="dsk-doc-card ' + (docType === 'dh-panitia' ? 'active' : '') + '" data-action="set-dh-doc" data-doc="dh-panitia">',
      '    <div class="dsk-doc-title">' + icon('userPlus', 16) + ' Daftar Hadir Panitia</div>',
      '    <p>Generate daftar hadir seluruh anggota panitia ujian.</p>',
      '    <div class="dsk-doc-acts"><button type="button" class="dsk-btn-sec dsk-btn-xs" data-action="export-excel" data-ctx="dh-pan">' + icon('download', 12) + ' Export Excel</button></div>',
      '  </div>',
      '  <div class="dsk-doc-card ' + (docType === 'dh-kelas' ? 'active' : '') + '" data-action="set-dh-doc" data-doc="dh-kelas">',
      '    <div class="dsk-doc-title">' + icon('bookOpen', 16) + ' Daftar Hadir Per Kelas</div>',
      '    <p>Format horizontal dengan kolom tanggal ujian sesuai jadwal.</p>',
      '    <div class="dsk-doc-acts"><button type="button" class="dsk-btn-sec dsk-btn-xs" data-action="export-excel" data-ctx="dh-kls">' + icon('download', 12) + ' Export Excel</button></div>',
      '  </div>',
      '</div>',
      '<div class="dsk-toolbar" style="margin-top:12px;">',
      '  <div class="dsk-search" style="flex:1;max-width:340px;"><input type="text" placeholder="Cari nama / NIS / NISN..." value="' + esc(state.dhSearch) + '" data-input="dhSearch"></div>',
      '  <div><button type="button" class="dsk-btn-sec" data-action="print-table" data-ctx="dh">' + icon('printer', 14) + ' Cetak PDF</button></div>',
      '</div>',
      renderDataTableToolbarHtml(state.data.distribusi.length, state.entriesPerPage, 'dh'),
      '<div class="dsk-table-wrap">' + listHtml + '</div>'
    ].join('');
  }

  function renderDesktopFormatNilai(state, D) {
    var esc = D.esc;
    var activeFmt = state.data.formatNilai.find(function (f) { return f.id === state.selectedFormatId; }) || state.data.formatNilai[0];
    var q = String(state.nilaiSearch || '').toLowerCase();
    var rows = state.data.distribusi.filter(function (row) {
      var mRoom = state.nilaiRoom === 'ALL' || row.ruangId === state.nilaiRoom;
      var mQ = !q || row.siswa.fullName.toLowerCase().indexOf(q) !== -1 || row.siswa.nis.indexOf(q) !== -1;
      return mRoom && mQ;
    }).slice(0, Number(state.entriesPerPage) || 10);

    return [
      '<p class="dsk-muted" style="margin-bottom:10px;">Konfigurasi dan generate lembar penilaian per mata ujian.</p>',
      '<div class="dsk-mapel-strip">',
      state.data.formatNilai.map(function (f) {
        var lbl = f.tipe === 'campuran' ? 'Campuran (PG + Esai)' : (f.tipe === 'pilihan_ganda' ? 'Pilihan Ganda' : 'Esai');
        return '<button type="button" class="dsk-mapel-chip ' + (f.id === activeFmt.id ? 'active' : '') + '" data-action="select-mapel" data-mapel="' + esc(f.id) + '"><strong>' + esc(f.mapel) + '</strong><span>' + lbl + ' &bull; ' + esc(f.tanggal) + '</span></button>';
      }).join(''),
      '</div>',
      '<div class="dsk-cfg-box">',
      '  <div class="dsk-cfg-head"><strong>Pengaturan Format &mdash; ' + esc(activeFmt.mapel) + '</strong><span>Bobot Total: 100%</span></div>',
      '  <div class="dsk-cfg-grid">',
      '    <div><label>Tipe Soal</label><div class="dsk-cfg-val">' + esc(activeFmt.tipe === 'campuran' ? 'Campuran (PG + Esai)' : activeFmt.tipe) + '</div></div>',
      '    <div><label>Jumlah PG / Bobot</label><div class="dsk-cfg-val">' + activeFmt.jumlahPG + ' soal (' + activeFmt.bobotPG + '%)</div></div>',
      '    <div><label>Jumlah Esai / Bobot</label><div class="dsk-cfg-val">' + activeFmt.jumlahEsai + ' soal (' + activeFmt.bobotEsai + '%)</div></div>',
      '    <div><label>Kolom Remedial</label><div class="dsk-cfg-val">' + (activeFmt.kolomRemedial ? 'Aktif' : 'Nonaktif') + '</div></div>',
      '  </div>',
      '</div>',
      '<div class="dsk-toolbar" style="margin-top:12px;">',
      '  <div class="dsk-btn-group"><button type="button" class="dsk-btn-primary" data-action="print-table" data-ctx="nilai">' + icon('printer', 14) + ' Cetak Format PDF</button><button type="button" class="dsk-btn-sec" data-action="export-excel" data-ctx="nilai">' + icon('fileSpreadsheet', 14) + ' Export Excel</button></div>',
      '  <div class="dsk-search"><input type="text" placeholder="Cari peserta..." value="' + esc(state.nilaiSearch) + '" data-input="nilaiSearch"></div>',
      '</div>',
      '<div class="dsk-table-wrap"><table class="dsk-table"><thead><tr><th>No</th><th>No. Peserta</th><th>Nama Peserta</th><th>PG (' + activeFmt.bobotPG + '%)</th><th>Esai (' + activeFmt.bobotEsai + '%)</th><th>Nilai Akhir</th>' + (activeFmt.kolomRemedial ? '<th>Remedial</th>' : '') + '<th>Ruang</th></tr></thead><tbody>',
      rows.map(function (r, idx) {
        return '<tr><td class="dsk-tc">' + (idx + 1) + '</td><td class="dsk-mono">' + esc(r.nomorPeserta) + '</td><td><strong>' + esc(r.siswa.fullName) + '</strong></td><td class="dsk-tc dsk-muted">____</td><td class="dsk-tc dsk-muted">____</td><td class="dsk-tc dsk-muted">____</td>' + (activeFmt.kolomRemedial ? '<td class="dsk-tc dsk-muted">____</td>' : '') + '<td>' + esc(D.getRoomName(state.data.rooms, r.ruangId)) + '</td></tr>';
      }).join(''),
      '</tbody></table></div>'
    ].join('');
  }

  function renderDesktopKartu(state, D) {
    var esc = D.esc;
    var first = state.data.distribusi[0];
    return [
      '<div class="dsk-subhead"><div><h3>Kartu Peserta &amp; Meja (On-Demand Preview)</h3><p>Sistem tidak me-render puluhan kartu otomatis saat halaman dibuka. Pilih siswa lalu klik Preview Kartu untuk menampilkan tepat 1 kartu.</p></div><button type="button" class="dsk-btn-primary" data-action="open-preview-kartu" data-student="' + esc(first.id) + '">' + icon('eye', 14) + ' Preview Kartu Peserta</button></div>',
      '<div class="dsk-table-wrap"><table class="dsk-table"><thead><tr><th>No</th><th>No. Peserta</th><th>Nama Peserta</th><th>Kelas</th><th>Ruang</th><th>Meja</th><th>Preview</th></tr></thead><tbody>',
      state.data.distribusi.slice(0, 8).map(function (r, idx) {
        return '<tr><td class="dsk-tc">' + (idx + 1) + '</td><td class="dsk-mono">' + esc(r.nomorPeserta) + '</td><td><strong>' + esc(r.siswa.fullName) + '</strong></td><td>' + esc(r.siswa.className) + '</td><td>' + esc(D.getRoomName(state.data.rooms, r.ruangId)) + '</td><td class="dsk-tc">' + r.nomorMeja + '</td><td class="dsk-tc"><button type="button" class="dsk-btn-sec dsk-btn-xs" data-action="open-preview-kartu" data-student="' + esc(r.id) + '">' + icon('eye', 13) + ' Preview 1 Kartu</button></td></tr>';
      }).join(''),
      '</tbody></table></div>'
    ].join('');
  }

  var DESKTOP_CSS = [
    '.desktop-exam-shell{display:none;}',
    '@media (min-width:768px){.desktop-exam-shell{display:block;}.mobile-exam-shell{display:none !important;}}',
    '.dsk-layout{display:flex;min-height:100vh;background:#F1F5F9;font-family:Inter,system-ui,sans-serif;color:#0F172A;}',
    '.dsk-sidebar{width:220px;flex-shrink:0;background:#FFFFFF;border-right:1px solid #E2E8F0;padding:14px 10px;display:flex;flex-direction:column;gap:12px;}',
    '.dsk-brand{display:flex;align-items:center;gap:10px;padding:4px 6px;}',
    '.dsk-logo{width:32px;height:32px;border-radius:8px;background:#059669;color:#fff;font-weight:800;display:flex;align-items:center;justify-content:center;font-size:15px;}',
    '.dsk-brand-t{font-size:13px;font-weight:800;color:#0F172A;letter-spacing:.02em;}',
    '.dsk-brand-s{font-size:11px;color:#64748B;}',
    '.dsk-back{display:flex;align-items:center;gap:6px;font-size:12px;color:#64748B;padding:6px 8px;border-radius:8px;cursor:pointer;}',
    '.dsk-nav-sec{display:flex;flex-direction:column;gap:3px;}',
    '.dsk-nav-hd{display:flex;align-items:center;gap:6px;padding:7px 10px;background:#ECFDF5;color:#047857;border-radius:8px;font-size:11px;font-weight:800;letter-spacing:.03em;margin-bottom:4px;}',
    '.dsk-side-btn{display:flex;align-items:center;gap:8px;padding:8px 10px;border:0;background:transparent;border-radius:8px;color:#475569;font-size:12.5px;font-weight:600;cursor:pointer;text-align:left;width:100%;}',
    '.dsk-side-btn.active{background:#D1FAE5;color:#065F46;font-weight:700;}',
    '.dsk-main{flex:1;min-width:0;display:flex;flex-direction:column;}',
    '.dsk-topbar{height:54px;background:#FFFFFF;border-bottom:1px solid #E2E8F0;padding:0 20px;display:flex;align-items:center;justify-content:space-between;gap:12px;}',
    '.dsk-user{display:flex;align-items:center;gap:10px;}',
    '.dsk-avatar{width:32px;height:32px;border-radius:8px;background:#D1FAE5;color:#047857;font-weight:800;display:flex;align-items:center;justify-content:center;font-size:13px;}',
    '.dsk-uname{font-size:12.5px;font-weight:700;color:#0F172A;}',
    '.dsk-urole{font-size:11px;color:#059669;font-weight:600;}',
    '.dsk-pill-preserve{font-size:11px;font-weight:700;padding:4px 10px;border-radius:999px;background:#ECFDF5;color:#047857;border:1px solid #A7F3D0;}',
    '.dsk-content{padding:16px 20px 36px;display:flex;flex-direction:column;gap:14px;}',
    '.dsk-crumb{font-size:12px;color:#64748B;} .dsk-crumb span{color:#0F172A;font-weight:700;}',
    '.dsk-hero{border-radius:14px;background:linear-gradient(135deg,#059669,#0D9488);color:#fff;padding:16px 20px;box-shadow:0 8px 24px rgba(5,150,105,0.2);}',
    '.dsk-hero-top{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;}',
    '.dsk-hero-kicker{font-size:11px;font-weight:700;letter-spacing:.04em;opacity:.92;display:flex;align-items:center;gap:8px;}',
    '.dsk-badge-aktif{background:rgba(255,255,255,0.2);padding:2px 8px;border-radius:999px;font-size:10.5px;}',
    '.dsk-hero-title{font-size:19px;font-weight:800;margin:6px 0 8px;}',
    '.dsk-hero-chips{display:flex;gap:8px;flex-wrap:wrap;font-size:11.5px;}',
    '.dsk-hero-chips span{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;background:rgba(255,255,255,0.16);font-weight:600;}',
    '.dsk-btn-white{border:0;background:#FFFFFF;color:#047857;font-weight:700;padding:8px 14px;border-radius:999px;cursor:pointer;font-size:12.5px;white-space:nowrap;}',
    '.dsk-hero-select{margin-top:12px;padding:8px 12px;border-radius:8px;background:rgba(255,255,255,0.14);font-size:12px;font-weight:600;display:flex;align-items:center;justify-content:space-between;}',
    '.dsk-tabs{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}',
    '.dsk-tab-pill{display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border-radius:999px;border:1px solid #E2E8F0;background:#FFFFFF;color:#475569;font-size:12.5px;font-weight:600;cursor:pointer;}',
    '.dsk-tab-pill.active{background:#059669;color:#FFFFFF;border-color:#059669;box-shadow:0 4px 12px rgba(5,150,105,0.22);}',
    '.dsk-panel{background:#FFFFFF;border:1px solid #E2E8F0;border-radius:14px;padding:16px;}',
    '.dsk-toolbar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:12px;}',
    '.dsk-btn-group{display:flex;align-items:center;gap:6px;flex-wrap:wrap;}',
    '.dsk-btn-primary{display:inline-flex;align-items:center;gap:5px;padding:7px 12px;border-radius:8px;border:0;background:#059669;color:#fff;font-size:12px;font-weight:700;cursor:pointer;}',
    '.dsk-btn-sec{display:inline-flex;align-items:center;gap:5px;padding:7px 11px;border-radius:8px;border:1px solid #CBD5E1;background:#FFFFFF;color:#334155;font-size:12px;font-weight:600;cursor:pointer;}',
    '.dsk-btn-xs{padding:4px 8px;font-size:11px;}',
    '.dsk-search input{height:34px;border:1px solid #CBD5E1;border-radius:8px;padding:0 10px;font-size:12.5px;min-width:200px;}',
    '.dsk-dt-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:8px 10px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;margin-bottom:10px;font-size:12px;}',
    '.dsk-dt-left,.dsk-dt-right{display:flex;align-items:center;gap:6px;flex-wrap:wrap;}',
    '.dsk-dt-btn{display:inline-flex;align-items:center;gap:4px;padding:5px 9px;border-radius:6px;border:1px solid #CBD5E1;background:#fff;color:#334155;font-size:11.5px;font-weight:600;cursor:pointer;}',
    '.dsk-dt-excel{border-color:#A7F3D0;color:#047857;background:#ECFDF5;}',
    '.dsk-select{height:28px;border:1px solid #CBD5E1;border-radius:6px;padding:0 6px;font-size:12px;}',
    '.dsk-table-wrap{overflow-x:auto;border:1px solid #E2E8F0;border-radius:10px;}',
    '.dsk-table{width:100%;border-collapse:collapse;font-size:12px;}',
    '.dsk-table th{background:#F8FAFC;color:#334155;font-weight:700;text-align:left;padding:9px 10px;border-bottom:1px solid #E2E8F0;border-right:1px solid #F1F5F9;white-space:nowrap;}',
    '.dsk-table td{padding:8px 10px;border-bottom:1px solid #F1F5F9;border-right:1px solid #F1F5F9;vertical-align:middle;}',
    '.dsk-tc{text-align:center;} .dsk-bold{font-weight:700;color:#0F172A;} .dsk-muted{font-size:11px;color:#64748B;}',
    '.dsk-mono{font-family:ui-monospace,monospace;font-size:11.5px;white-space:nowrap;}',
    '.dsk-cell-chip{padding:4px 8px;border-radius:6px;background:#F0FDF4;border:1px solid #BBF7D0;color:#166534;font-weight:600;font-size:11.5px;}',
    '.dsk-icon-btn{border:1px solid #E2E8F0;background:#fff;border-radius:6px;padding:5px;cursor:pointer;color:#475569;}',
    '.dsk-amber-banner{display:flex;align-items:flex-start;gap:8px;padding:10px 12px;border-radius:10px;background:#FFFBEB;border:1px solid #FDE68A;color:#92400E;font-size:12px;margin-bottom:12px;}',
    '.dsk-code-badge{display:inline-flex;align-items:center;justify-content:center;min-width:24px;height:24px;padding:0 6px;border-radius:6px;font-weight:800;font-size:11.5px;}',
    '.dsk-code-badge.num{background:#DBEAFE;color:#1D4ED8;} .dsk-code-badge.alpha{background:#D1FAE5;color:#047857;}',
    '.dsk-legend-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:14px;}',
    '.dsk-legend-box{border:1px solid #E2E8F0;border-radius:10px;padding:12px;background:#F8FAFC;}',
    '.dsk-legend-box h4{font-size:12.5px;margin:0 0 8px;color:#0F172A;}',
    '.dsk-legend-row{display:flex;align-items:center;gap:8px;padding:4px 0;border-bottom:1px dashed #E2E8F0;}',
    '.dsk-subhead{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px;}',
    '.dsk-subhead h3{font-size:14px;margin:0;color:#0F172A;} .dsk-subhead p{font-size:11.5px;color:#64748B;margin:2px 0 0;}',
    '.dsk-room-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;}',
    '.dsk-room-card{border:1px solid #E2E8F0;border-radius:10px;padding:10px;cursor:pointer;background:#F8FAFC;}',
    '.dsk-room-card.active{border-color:#059669;background:#ECFDF5;}',
    '.dsk-room-top{display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:6px;}',
    '.dsk-prog{height:6px;border-radius:999px;background:#E2E8F0;overflow:hidden;margin-bottom:4px;} .dsk-prog-fill{height:100%;background:#059669;}',
    '.dsk-class-pill{padding:2px 7px;border-radius:6px;background:#EEF2FF;color:#4338CA;font-weight:700;font-size:11px;}',
    '.dsk-doc-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;}',
    '.dsk-doc-card{border:1px solid #E2E8F0;border-radius:10px;padding:12px;cursor:pointer;background:#FFFFFF;}',
    '.dsk-doc-card.active{border-color:#4F46E5;background:#EEF2FF;}',
    '.dsk-doc-title{display:flex;align-items:center;gap:6px;font-weight:700;font-size:13px;color:#1E1B4B;margin-bottom:4px;}',
    '.dsk-doc-card p{font-size:11.5px;color:#64748B;margin:0 0 8px;} .dsk-doc-acts{display:flex;gap:6px;flex-wrap:wrap;}',
    '.dsk-mapel-strip{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;}',
    '.dsk-mapel-chip{border:1px solid #E2E8F0;background:#F8FAFC;border-radius:10px;padding:8px 12px;text-align:left;cursor:pointer;display:flex;flex-direction:column;gap:2px;font-size:11px;color:#64748B;}',
    '.dsk-mapel-chip strong{color:#0F172A;font-size:12px;} .dsk-mapel-chip.active{border-color:#059669;background:#ECFDF5;}',
    '.dsk-cfg-box{border:1px solid #E2E8F0;border-radius:10px;padding:12px;background:#F8FAFC;}',
    '.dsk-cfg-head{display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:8px;}',
    '.dsk-cfg-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;font-size:11.5px;}',
    '.dsk-cfg-grid label{color:#64748B;display:block;margin-bottom:2px;} .dsk-cfg-val{font-weight:700;color:#0F172A;}',
    '.dsk-empty{text-align:center;padding:24px;color:#64748B;}'
  ].join('\n');

  global.UJIAN_DESKTOP = {
    render: renderDesktopShell,
    CSS: DESKTOP_CSS
  };
})(window);
