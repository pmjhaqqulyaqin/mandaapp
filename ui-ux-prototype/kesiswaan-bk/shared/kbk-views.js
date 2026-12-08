(function (global) {
  'use strict';

  const E = global.KbkEngine;

  // Sleek 3D Colorful Gradient SVG Icons (matching MandaApp Alt-2 / Pocket-First visual language)
  const ICON_DEFS = {
    dashboard: { bg: 'linear-gradient(145deg,#10B981,#047857)', path: '<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="5" rx="2"/><rect x="13" y="10" width="8" height="11" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/>' },
    wali: { bg: 'linear-gradient(145deg,#0EA5E9,#0369A1)', path: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>' },
    bk: { bg: 'linear-gradient(145deg,#8B5CF6,#5B21B6)', path: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>' },
    piket: { bg: 'linear-gradient(145deg,#F59E0B,#B45309)', path: '<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/>' },
    kelas: { bg: 'linear-gradient(145deg,#14B8A6,#0F766E)', path: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>' },
    siswa: { bg: 'linear-gradient(145deg,#3B82F6,#1D4ED8)', path: '<circle cx="12" cy="8" r="4"/><path d="M20 21a8 8 0 0 0-16 0"/>' },
    absensi: { bg: 'linear-gradient(145deg,#059669,#065F46)', path: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><path d="m9 16 2 2 4-4"/>' },
    koreksi: { bg: 'linear-gradient(145deg,#06B6D4,#0E7490)', path: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/>' },
    jadwal: { bg: 'linear-gradient(145deg,#F97316,#C2410C)', path: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>' },
    izin: { bg: 'linear-gradient(145deg,#6366F1,#4338CA)', path: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="15" x2="15" y2="15"/>' },
    formIzin: { bg: 'linear-gradient(145deg,#4F46E5,#312E81)', path: '<path d="M12 5v14"/><path d="M5 12h14"/>' },
    disiplin: { bg: 'linear-gradient(145deg,#EF4444,#B91C1C)', path: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>' },
    riwayat: { bg: 'linear-gradient(145deg,#FB7185,#BE123C)', path: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/>' },
    catat: { bg: 'linear-gradient(145deg,#E11D48,#881337)', path: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>' },
    sp: { bg: 'linear-gradient(145deg,#DC2626,#7F1D1D)', path: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>' },
    lock: { bg: 'linear-gradient(145deg,#7C3AED,#4C1D95)', path: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>' },
    homeVisit: { bg: 'linear-gradient(145deg,#A855F7,#6B21A8)', path: '<path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3"/>' },
    psikotes: { bg: 'linear-gradient(145deg,#EC4899,#9D174D)', path: '<path d="M9.5 2A2.5 2.5 0 0 1 12 4.5v15a2.5 2.5 0 0 1-4.96.44 2.5 2.5 0 0 1-2.96-3.08 3 3 0 0 1-.34-5.58 2.5 2.5 0 0 1 1.32-4.24 2.5 2.5 0 0 1 4.44-2.04Z"/><path d="M14.5 2A2.5 2.5 0 0 0 12 4.5v15a2.5 2.5 0 0 0 4.96.44 2.5 2.5 0 0 0 2.96-3.08 3 3 0 0 0 .34-5.58 2.5 2.5 0 0 0-1.32-4.24 2.5 2.5 0 0 0-4.44-2.04Z"/>' },
    chart: { bg: 'linear-gradient(145deg,#D946EF,#86198F)', path: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>' },
    pt: { bg: 'linear-gradient(145deg,#10B981,#064E3B)', path: '<path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>' },
    detailPt: { bg: 'linear-gradient(145deg,#0D9488,#115E59)', path: '<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>' },
    import: { bg: 'linear-gradient(145deg,#16A34A,#14532D)', path: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M12 18v-6"/><path d="m9 15 3-3 3 3"/>' },
  };

  function icon3D(key, size) {
    const sz = size || 38;
    const def = ICON_DEFS[key] || ICON_DEFS.dashboard;
    const svgSz = Math.round(sz * 0.54);
    return `<span class="ico-3d" style="width:${sz}px;height:${sz}px;background:${def.bg};" aria-hidden="true">
      <svg width="${svgSz}" height="${svgSz}" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">${def.path}</svg>
    </span>`;
  }

  function iconSvg(key, size) {
    const sz = size || 16;
    const def = ICON_DEFS[key] || ICON_DEFS.dashboard;
    return `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${def.path}</svg>`;
  }

  function badgeStatus(status) {
    const s = String(status || '').toLowerCase();
    if (['hadir', 'disetujui', 'kembali', 'selesai', 'registrasi_ulang', 'akan_hadir', 'tersinkron lkh', 'aktif hari ini'].some((x) => s.includes(x))) {
      return `<span class="badge b-ok">${E.esc(status)}</span>`;
    }
    if (['sakit', 'izin', 'sedang_keluar', 'dalam_konseling', 'pemantauan', 'perlu', 'menunggu', 'cadangan', 'terjadwal', 'lulus', 'diterima'].some((x) => s.includes(x))) {
      return `<span class="badge b-warn">${E.esc(status)}</span>`;
    }
    if (['alpa', 'terlambat', 'terlambat_kembali', 'berat', 'tinggi', 'ditolak', 'sp1', 'sp2', 'sp3', 'dirujuk_bk', 'bentrok'].some((x) => s.includes(x))) {
      return `<span class="badge b-err">${E.esc(status)}</span>`;
    }
    if (['rahasia', 'sangat rahasia'].some((x) => s.includes(x))) {
      return `<span class="badge b-violet">${E.esc(status)}</span>`;
    }
    return `<span class="badge b-muted">${E.esc(status)}</span>`;
  }

  function pageHead(title, sub, rightHtml) {
    return `<div class="page-head-row">
      <div><h2 class="page-h2">${title}</h2><p class="page-sub">${sub}</p></div>
      ${rightHtml ? `<div class="btn-group">${rightHtml}</div>` : ''}
    </div>`;
  }

  function privacyShieldBlock(moduleName, summaryText) {
    const role = E.getActiveRole();
    return `<div class="privacy-shield">
      <div class="card-head" style="margin-bottom:6px;">
        <h4>${iconSvg('lock', 16)} Zona Privasi Terproteksi (${E.esc(moduleName)})</h4>
        <span class="badge b-violet">Peran Aktif: ${E.esc(role.label)}</span>
      </div>
      <p class="small" style="margin:0 0 8px;">
        Rincian catatan klinis konseling, rincian permasalahan personal, atau hasil psikotes mentah <strong>disembunyikan secara backend-guarded</strong> dari peran selain <strong>Guru BK / Konselor Pemilik Kasus</strong>.
      </p>
      ${summaryText ? `<div class="alert alert-info" style="margin-bottom:8px;"><strong>Status Koordinasi Aman (Boleh Dibaca):</strong> ${E.esc(summaryText)}</div>` : ''}
      <div class="btn-group">
        <button class="btn-violet btn-xs" data-switch-role="guru_bk">Uji Sebagai Guru BK (Buka Akses)</button>
        <button class="btn-outline btn-xs" data-go="detail_siswa">Kembali ke Profil Siswa</button>
      </div>
    </div>`;
  }

  function uiState() {
    if (!global.__KBK_UI_STATE__) {
      global.__KBK_UI_STATE__ = {
        stuTab: 'ringkasan',
        izinFilter: 'semua',
        bkTab: 'kasus',
        pelanggaranFilter: 'semua',
        selectedSpId: null,
        kelasFilter: 'semua',
        ptJalurFilter: 'semua',
      };
    }
    return global.__KBK_UI_STATE__;
  }

  // ═══════════════════════════════════════════════════════════════════════
  // 23 INTERACTIVE SCREEN RENDERERS
  // ═══════════════════════════════════════════════════════════════════════

  function renderDashboardKesiswaan(snap) {
    const m = snap.metrics;
    const role = snap.activeRole;
    const lateOrOut = snap.state.permissions.filter((p) => p.status === 'sedang_keluar' || p.status === 'terlambat_kembali');
    const flaggedStudents = snap.visibleStudents
      .map((s) => ({ s, risk: E.getStudentRisk(s), poin: E.getStudentPoints(s) }))
      .filter((x) => x.risk.level !== 'Aman / Terkendali')
      .sort((a, b) => b.risk.score - a.risk.score);

    return `
      ${pageHead(
        `Dashboard Kesiswaan (${E.esc(role.label)})`,
        `Ringkasan terpadu kehadiran, perizinan real-time, kedisiplinan, dan tindak lanjut di ${E.esc(snap.state.meta.madrasah)} • ${E.esc(snap.state.meta.hariLabel)}`,
        `<button class="btn-outline btn-xs" data-go="form_perizinan">+ Izin Siswa</button>
         <button class="btn-primary btn-xs" data-go="form_pelanggaran">+ Catat Pelanggaran</button>`
      )}
      <div class="kpi-grid-4">
        <div class="kpi-card kpi-hero">
          <div class="kpi-top"><span class="kpi-top-l"><span class="kpi-dot" style="background:#A7F3D0"></span><span class="kpi-title">Kehadiran Siswa Dipantau</span></span>${icon3D('absensi', 34)}</div>
          <div class="kpi-val tnum">${m.hadirCount} / ${m.visibleStudentCount}</div>
          <div class="kpi-meta">${m.correctedCount} koreksi status final hari ini (jurnal guru tetap utuh)</div>
        </div>
        <div class="kpi-card kpi-warn">
          <div class="kpi-top"><span class="kpi-top-l"><span class="kpi-dot bg-amber"></span><span class="kpi-title">Izin Keluar Aktif</span></span>${icon3D('izin', 34)}</div>
          <div class="kpi-val tnum">${m.openPermsCount} Siswa</div>
          <div class="kpi-meta txt-err">${m.lateReturnCount} melewati estimasi kembali</div>
        </div>
        <div class="kpi-card kpi-err">
          <div class="kpi-top"><span class="kpi-top-l"><span class="kpi-dot bg-red"></span><span class="kpi-title">SP Aktif & Pemanggilan</span></span>${icon3D('sp', 34)}</div>
          <div class="kpi-val tnum">${m.activeSpCount} Surat</div>
          <div class="kpi-meta">${m.totalViolations} catatan pelanggaran berjalan</div>
        </div>
        <div class="kpi-card kpi-violet">
          <div class="kpi-top"><span class="kpi-top-l"><span class="kpi-dot bg-violet"></span><span class="kpi-title">Koordinasi BK & PT XII</span></span>${icon3D('pt', 34)}</div>
          <div class="kpi-val tnum">${m.openBkCount} Kasus / ${m.ptUniqueStudentCount} PT</div>
          <div class="kpi-meta">Isi konseling privat terisolasi khusus Guru BK</div>
        </div>
      </div>

      ${role.id === 'admin' || role.id === 'wakamad_kesiswaan' ? `
        <div class="alert alert-info">
          <strong>Catatan Audit Panduan MandaApp:</strong> Dalam <code>appFeaturesData.ts</code> grup <em>Kesiswaan &amp; BK</em> juga tercantum fitur <strong>#9 TKA</strong> selain 9 modul operasional inti. Tabel siap TKA telah dirancang di rancangan arsitektur sambil menunggu konfirmasi cakupan implementasi Anda.
        </div>` : ''}

      <div class="grid-2-uneven">
        <div class="card">
          <div class="card-head">
            <h3 class="card-title">Pantauan Izin Keluar &amp; Belum Kembali</h3>
            <button class="btn-link" data-go="perizinan">Kelola Semua Izin &rarr;</button>
          </div>
          <div class="list-compact">
            ${lateOrOut.length === 0 ? '<p class="small muted">Seluruh siswa dengan izin keluar telah kembali tepat waktu.</p>' : lateOrOut.map((p) => {
              const stu = E.getStudentById(p.studentId);
              return `<div class="row-item stack-xs">
                <div>
                  <div class="row-title">${E.esc(stu.fullName)} <span class="badge b-muted">${E.esc(stu.className)}</span></div>
                  <div class="row-sub">${E.esc(p.jenisLabel)} • Keluar ${E.esc(p.jamKeluar)} • Est. Kembali ${E.esc(p.estimasiKembali)}</div>
                  <div class="xs muted">${E.esc(p.alasan)}</div>
                </div>
                <div class="row-right">
                  ${badgeStatus(p.status)}
                  <button class="btn-primary btn-xs" data-act="mark-return" data-id="${p.id}">Tandai Kembali</button>
                </div>
              </div>`;
            }).join('')}
          </div>
        </div>

        <div class="card">
          <div class="card-head">
            <h3 class="card-title">Indikator Early Warning (Alat Bantu)</h3>
            <button class="btn-link" data-go="kedisiplinan">Analitik &amp; Kamus &rarr;</button>
          </div>
          <div class="alert alert-warn" style="margin-bottom:10px;">
            <strong>Non-Deterministik:</strong> Skor indikatif membantu deteksi dini pendampingan — keputusan pembinaan/SP selalu di tangan manusia.
          </div>
          <div class="list-compact">
            ${flaggedStudents.map((x) => `
              <div class="row-item clickable" data-open-student="${x.s.id}">
                <div>
                  <div class="row-title">${E.esc(x.s.fullName)} (${E.esc(x.s.className)})</div>
                  <div class="row-sub">Poin Disiplin: <b>${x.poin}</b> • Telat 30h: ${x.s.lateCount30d}x • Alpa: ${x.s.alphaCount30d}x</div>
                </div>
                <div class="row-right">
                  <span class="badge ${x.risk.badgeClass}">${E.esc(x.risk.level)}</span>
                  <span class="xs muted">Buka Profil &rarr;</span>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <h3 class="card-title">Status Surat Peringatan (SP) &amp; Pemanggilan Terkini</h3>
          <button class="btn-link" data-go="surat_peringatan">Kelola SP &rarr;</button>
        </div>
        <div class="tbl-scroll">
          <table class="data-tbl">
            <thead><tr><th>Siswa</th><th>Jenis &amp; Nomor</th><th>Jadwal Pemanggilan</th><th>Status Surat</th><th>Respons Ortu</th></tr></thead>
            <tbody>
              ${snap.state.spList.map((sp) => {
                const stu = E.getStudentById(sp.studentId);
                return `<tr>
                  <td><b>${E.esc(stu.fullName)}</b><br><span class="xs muted">${E.esc(stu.className)}</span></td>
                  <td><span class="badge b-err">${E.esc(sp.jenis)}</span><br><span class="xs tnum">${E.esc(sp.nomorSurat)}</span></td>
                  <td>${E.esc(sp.tanggalPanggil)}<br><span class="xs muted">${E.esc(sp.lokasi)}</span></td>
                  <td>${badgeStatus(sp.status)}</td>
                  <td>${badgeStatus(sp.ortuResponStatus === 'akan_hadir' ? 'Akan Hadir' : sp.ortuResponStatus === 'minta_reschedule' ? 'Minta Reschedule' : 'Menunggu Ortu')}</td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderDashboardWali(snap) {
    const role = snap.activeRole;
    if (role.id === 'orang_tua') {
      return renderParentPortalView(snap);
    }
    const vis = snap.visibleStudents;
    const classLogs = snap.state.attendanceLogs.filter((l) => vis.some((s) => s.id === l.studentId));
    const classViolations = snap.state.violations.filter((v) => vis.some((s) => s.id === v.studentId));

    return `
      ${pageHead(
        'Dashboard Wali Kelas — X IPA 1',
        'Fokus pada siswa kelas binaan sendiri (`classes.homeroomTeacherId`): koreksi absensi non-destruktif, izin, & koordinasi orang tua.',
        `<button class="btn-outline btn-xs" data-go="form_koreksi_absensi">Koreksi Absensi</button>
         <button class="btn-primary btn-xs" data-go="kelas_binaan">Lihat Semua Siswa Binaan</button>`
      )}
      <div class="kpi-grid-3">
        <div class="kpi-card kpi-hero">
          <div class="kpi-top"><span class="kpi-top-l"><span class="kpi-dot" style="background:#A7F3D0"></span><span class="kpi-title">Siswa Kelas Binaan</span></span>${icon3D('kelas', 34)}</div>
          <div class="kpi-val tnum">${vis.length} Sampel Aktif</div>
          <div class="kpi-meta">Terkunci hanya untuk kelas X IPA 1</div>
        </div>
        <div class="kpi-card kpi-warn">
          <div class="kpi-top"><span class="kpi-top-l"><span class="kpi-dot bg-amber"></span><span class="kpi-title">Absensi Dikoreksi Hari Ini</span></span>${icon3D('koreksi', 34)}</div>
          <div class="kpi-val tnum">${snap.metrics.correctedCount} Siswa</div>
          <div class="kpi-meta">Catatan scan/mapel asli guru tetap aman</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-top-l"><span class="kpi-dot bg-red"></span><span class="kpi-title">Catatan Disiplin Kelas</span></span>${icon3D('disiplin', 34)}</div>
          <div class="kpi-val tnum">${classViolations.length} Entri</div>
          <div class="kpi-meta">1 siswa dalam pendampingan rutin BK</div>
        </div>
      </div>

      <div class="screen-grid-2">
        <div class="card">
          <div class="card-head">
            <h3 class="card-title">Status Kehadiran Binaan Hari Ini</h3>
            <button class="btn-link" data-go="riwayat_absensi">Riwayat &amp; Koreksi &rarr;</button>
          </div>
          <div class="list-compact">
            ${classLogs.map((rec) => {
              const stu = E.getStudentById(rec.studentId);
              const diff = rec.statusAsli !== rec.statusFinal;
              return `<div class="row-item clickable" data-open-student="${stu.id}">
                <div>
                  <div class="row-title">${E.esc(stu.fullName)}</div>
                  <div class="row-sub">Asli: ${E.esc(rec.statusAsli)} &rarr; <b>Final: ${E.esc(rec.statusFinal)}</b></div>
                  ${diff ? `<div class="xs txt-ok">Dikoreksi: ${E.esc(rec.alasanKoreksi)}</div>` : `<div class="xs muted">${E.esc(rec.scanGerbangStatus)}</div>`}
                </div>
                <div class="row-right">${badgeStatus(rec.statusFinal)}</div>
              </div>`;
            }).join('')}
          </div>
        </div>

        <div class="card">
          <div class="card-head">
            <h3 class="card-title">Koordinasi BK &amp; Pemanggilan Ortu</h3>
            <button class="btn-link" data-go="surat_peringatan">Lihat SP Kelas &rarr;</button>
          </div>
          <div class="list-compact">
            ${snap.state.bkCases.filter((c) => vis.some((s) => s.id === c.studentId)).map((c) => {
              const stu = E.getStudentById(c.studentId);
              return `<div class="row-item">
                <div>
                  <div class="row-title">${E.esc(stu.fullName)} <span class="badge b-info">${E.esc(c.status)}</span></div>
                  <div class="row-sub">${E.esc(c.judulUmum)}</div>
                  <div class="xs muted">${E.esc(c.statusKoordinasiPublik)}</div>
                </div>
                <div class="row-right"><span class="badge b-violet">Catatan Privat Tersandi</span></div>
              </div>`;
            }).join('')}
          </div>
        </div>
      </div>
    `;
  }

  function renderParentPortalView(snap) {
    const role = snap.activeRole;
    const kids = snap.visibleStudents;
    const activeStu = kids.find((k) => k.id === snap.state.selectedParentStudentId) || kids[0];
    const att = snap.state.attendanceLogs.find((a) => a.studentId === activeStu.id);
    const pts = E.getStudentPoints(activeStu.id);
    const sps = snap.state.spList.filter((sp) => sp.studentId === activeStu.id);
    const ptList = snap.state.ptAcceptances.filter((p) => p.studentId === activeStu.id);
    const psi = snap.state.psikotes.find((p) => p.studentId === activeStu.id);
    const perms = snap.state.permissions.filter((p) => p.studentId === activeStu.id);

    return `
      ${pageHead(
        'Portal Orang Tua — Pantauan Anak',
        `Tersambung dengan ${kids.length} anak melalui parent_links. Catatan privat BK & skor IQ mentah terlindungi.`,
        kids.map((k) => `<button class="btn-xs ${k.id === activeStu.id ? 'btn-primary' : 'btn-outline'}" data-act="parent-kid" data-id="${k.id}">${E.esc(k.fullName)} (${E.esc(k.className)})</button>`).join('')
      )}

      <div class="card profile-banner">
        <div style="display:flex;align-items:center;gap:12px;">
          <div class="avatar-circle">${E.esc(activeStu.fullName.slice(0, 2).toUpperCase())}</div>
          <div>
            <h3 class="stu-name">${E.esc(activeStu.fullName)}</h3>
            <div class="small muted">NIS: <b>${E.esc(activeStu.nis)}</b> • NISN: <b>${E.esc(activeStu.nisn)}</b> • Kelas: <b>${E.esc(activeStu.className)}</b></div>
          </div>
        </div>
        <div class="btn-group">
          ${badgeStatus(activeStu.statusHariIni)}
          <span class="badge ${pts >= 25 ? 'b-err' : 'b-ok'}">Poin Disiplin: ${pts}</span>
        </div>
      </div>

      <div class="screen-grid-2">
        <div class="card">
          <div class="card-head"><h3 class="card-title">Kehadiran &amp; Perizinan Terkini</h3><span class="pill-note">Real-Time</span></div>
          ${att ? `<div class="row-item">
            <div>
              <div class="row-title">Status Final Hari Ini: ${E.esc(att.statusFinal)}</div>
              ${att.alasanKoreksi ? `<div class="row-sub txt-ok">Catatan Wali: ${E.esc(att.alasanKoreksi)}</div>` : `<div class="row-sub">${E.esc(att.scanGerbangStatus)}</div>`}
            </div>
            <div class="row-right">${badgeStatus(att.statusFinal)}</div>
          </div>` : ''}
          ${perms.map((p) => `<div class="row-item" style="margin-top:8px;">
            <div>
              <div class="row-title">${E.esc(p.jenisLabel)}</div>
              <div class="row-sub">${E.esc(p.alasan)} • ${E.esc(p.tanggal)}</div>
            </div>
            <div class="row-right">${badgeStatus(p.status)}</div>
          </div>`).join('')}
        </div>

        <div class="card">
          <div class="card-head"><h3 class="card-title">Pemanggilan &amp; Tindak Lanjut Sekolah</h3><span class="pill-note">Portal Ortu</span></div>
          ${sps.length === 0 ? '<p class="small muted">Tidak ada panggilan atau surat peringatan aktif untuk anak ini.</p>' : sps.map((sp) => `
            <div class="alert alert-warn" style="margin-bottom:8px;">
              <strong>${E.esc(sp.jenis)} • ${E.esc(sp.nomorSurat)}</strong><br>
              <span class="small">${E.esc(sp.alasan)}</span><br>
              <span class="xs">Jadwal Hadir: <b>${E.esc(sp.tanggalPanggil)}</b> (${E.esc(sp.lokasi)})</span>
              <div class="btn-group" style="margin-top:8px;">
                <button class="btn-primary btn-xs" data-act="ortu-sp-ok" data-id="${sp.id}">Konfirmasi Hadir</button>
                <button class="btn-outline btn-xs" data-act="ortu-sp-resched" data-id="${sp.id}">Ajukan Jadwal Ulang</button>
              </div>
              <div class="xs muted" style="margin-top:6px;">Status Konfirmasi: <b>${E.esc(sp.ortuResponStatus)}</b> ${sp.ortuResponCatatan ? '— ' + E.esc(sp.ortuResponCatatan) : ''}</div>
            </div>
          `).join('')}
          ${ptList.length > 0 ? `
            <div class="alert alert-ok" style="margin-top:8px;margin-bottom:0;">
              <strong>Kabar Prestasi Kelas XII — Penerimaan PT:</strong><br>
              ${ptList.map((pt) => `${E.esc(pt.jalur)} • <b>${E.esc(pt.namaKampus)}</b> (${E.esc(pt.prodi)}) ${pt.isFinal ? '• Pilihan Final' : ''}`).join('<br>')}
            </div>
          ` : ''}
        </div>
      </div>

      ${psi ? `
        <div class="card">
          <div class="card-head"><h3 class="card-title">Ringkasan Bakat &amp; Minat Belajar (Ramah Orang Tua)</h3><span class="badge b-violet">Skor IQ Mentah Disembunyikan</span></div>
          <p class="small">Gaya Belajar Dominan: <b>${E.esc(psi.gayaBelajar)}</b> • Rekomendasi Bidang Studi: <b>${E.esc(psi.rekomendasiJurusan)}</b>.</p>
          <p class="xs muted" style="margin:0;">Sesi konseling pribadi anak tetap menjadi privasi kode etik Bimbingan Konseling.</p>
        </div>` : ''}
    `;
  }

  function renderDashboardBk(snap) {
    if (!E.canViewBkSecret()) {
      return `${pageHead('Dashboard Guru BK / Konselor', 'Akses terbatas khusus Konselor BK berizin.')}
        ${privacyShieldBlock('Dashboard & Zona Privat Bimbingan Konseling', 'Tersedia 2 kasus aktif dalam pendampingan dan 1 agenda Home Visit minggu ini.')}`;
    }
    const cases = snap.state.bkCases;
    return `
      ${pageHead(
        'Dashboard Guru BK & Konselor (Zona Privat)',
        'Kelola Kelas Binaan BK, Rujukan Masuk, Sesi Konseling Rahasia, Home Visit, & Tindak Lanjut.',
        `<button class="btn-outline btn-xs" data-go="home_visit">Jadwal Home Visit</button>
         <button class="btn-violet btn-xs" data-go="bimbingan_konseling">Buka Semua Kasus BK</button>`
      )}
      <div class="kpi-grid-4">
        <div class="kpi-card kpi-violet">
          <div class="kpi-top"><span class="kpi-top-l"><span class="kpi-dot bg-violet"></span><span class="kpi-title">Kasus Aktif Ditangani</span></span>${icon3D('bk', 34)}</div>
          <div class="kpi-val tnum">${cases.length} Kasus</div>
          <div class="kpi-meta">${cases.filter((c) => c.prioritas === 'tinggi').length} prioritas tinggi</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-top-l"><span class="kpi-dot bg-emerald"></span><span class="kpi-title">Kelas Binaan BK</span></span>${icon3D('kelas', 34)}</div>
          <div class="kpi-val tnum">${snap.state.classes.length} Rombel</div>
          <div class="kpi-meta">Siti Aminah, S.Pd</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-top-l"><span class="kpi-dot bg-blue"></span><span class="kpi-title">Home Visit Tercatat</span></span>${icon3D('homeVisit', 34)}</div>
          <div class="kpi-val tnum">${snap.state.homeVisits.length} Laporan</div>
          <div class="kpi-meta">Foto &amp; catatan terenkripsi</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-top-l"><span class="kpi-dot bg-amber"></span><span class="kpi-title">Cakupan Psikotes</span></span>${icon3D('psikotes', 34)}</div>
          <div class="kpi-val tnum">${snap.state.psikotes.length} / ${snap.state.students.length}</div>
          <div class="kpi-meta">Siap dibaca konselor</div>
        </div>
      </div>

      <div class="screen-grid-2">
        <div class="card">
          <div class="card-head"><h3 class="card-title">Kasus &amp; Rujukan Aktif</h3><button class="btn-link" data-go="bimbingan_konseling">Kelola &rarr;</button></div>
          <div class="list-compact">
            ${cases.map((c) => {
              const stu = E.getStudentById(c.studentId);
              return `<div class="row-item clickable" data-open-case="${c.id}">
                <div>
                  <div class="row-title">${E.esc(stu.fullName)} (${E.esc(stu.className)})</div>
                  <div class="row-sub">${E.esc(c.judulUmum)} • Rujukan: ${E.esc(c.sumberRujukan)}</div>
                  <div class="xs txt-violet">${c.sesiList.length} sesi tercatat • ${E.esc(c.kerahasiaan)}</div>
                </div>
                <div class="row-right">${badgeStatus(c.status)}<span class="xs muted">Buka Sesi &rarr;</span></div>
              </div>`;
            }).join('')}
          </div>
        </div>

        <div class="card">
          <div class="card-head"><h3 class="card-title">Audit Log Akses Data Sensitif</h3><span class="badge b-violet">Terpantau Otomatis</span></div>
          <div class="list-compact">
            ${snap.state.auditSensitifLog.slice(0, 5).map((a) => `
              <div class="row-item">
                <div>
                  <div class="row-title">${E.esc(a.modul)} — ${E.esc(a.user)}</div>
                  <div class="row-sub">${E.esc(a.aksi)}</div>
                </div>
                <div class="row-right"><span class="xs tnum muted">${E.esc(a.waktu)}</span></div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  function renderDashboardPiket(snap) {
    const outList = snap.state.permissions.filter((p) => p.jenis !== 'tidak_masuk' && p.status !== 'kembali');
    const todaySlots = snap.state.piketSchedule.filter((p) => p.hariKe === 2); // Selasa
    return `
      ${pageHead(
        'Dashboard Guru Piket — Operasional Harian',
        `Shift aktif ${E.esc(snap.state.meta.hariLabel)} • Pencatatan izin keluar, keterlambatan gerbang & pantauan siswa kembali.`,
        `<button class="btn-outline btn-xs" data-go="form_pelanggaran">Catat Terlambat / Langgar</button>
         <button class="btn-primary btn-xs" data-go="form_perizinan">+ Izin Keluar / Jam KBM</button>`
      )}
      <div class="kpi-grid-3">
        <div class="kpi-card kpi-hero">
          <div class="kpi-top"><span class="kpi-top-l"><span class="kpi-dot" style="background:#A7F3D0"></span><span class="kpi-title">Petugas Piket Hari Ini</span></span>${icon3D('piket', 34)}</div>
          <div class="kpi-val">${todaySlots.length} Guru Shift</div>
          <div class="kpi-meta">${todaySlots.map((s) => `${E.esc(snap.state.teachers.find((t) => t.id === s.employeeId)?.name || '-')} (${E.esc(s.shift)})`).join(' • ')}</div>
        </div>
        <div class="kpi-card kpi-warn">
          <div class="kpi-top"><span class="kpi-top-l"><span class="kpi-dot bg-amber"></span><span class="kpi-title">Belum Kembali ke Kelas/Madrasah</span></span>${icon3D('izin', 34)}</div>
          <div class="kpi-val tnum">${outList.length} Siswa</div>
          <div class="kpi-meta">Klik "Tandai Kembali" saat siswa melapor masuk</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-top-l"><span class="kpi-dot bg-blue"></span><span class="kpi-title">Terlambat Gerbang Pagi</span></span>${icon3D('absensi', 34)}</div>
          <div class="kpi-val tnum">1 Tercatat</div>
          <div class="kpi-meta">Sinkron ke Log Piket &amp; LKH Harian</div>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <h3 class="card-title">Antrean Izin Keluar Madrasah &amp; Jam Pelajaran</h3>
          <button class="btn-link" data-go="perizinan">Semua Izin &rarr;</button>
        </div>
        <div class="list-compact">
          ${outList.length === 0 ? '<p class="small muted">Semua siswa izin keluar sudah kembali ke madrasah/kelas.</p>' : outList.map((p) => {
            const stu = E.getStudentById(p.studentId);
            return `<div class="row-item stack-xs">
              <div>
                <div class="row-title">${E.esc(stu.fullName)} (${E.esc(stu.className)})</div>
                <div class="row-sub">${E.esc(p.jenisLabel)} • Keluar ${E.esc(p.jamKeluar)} • Estimasi ${E.esc(p.estimasiKembali)}</div>
                <div class="xs muted">${E.esc(p.alasan)}</div>
              </div>
              <div class="row-right">
                ${badgeStatus(p.status)}
                <button class="btn-primary btn-xs" data-act="mark-return" data-id="${p.id}">Tandai Sudah Kembali</button>
              </div>
            </div>`;
          }).join('')}
        </div>
      </div>

      <div class="card">
        <div class="card-head"><h3 class="card-title">Jadwal Piket Terjadwal Hari Ini (Terintegrasi LKH)</h3><button class="btn-link" data-go="jadwal_piket">Lihat Mingguan &rarr;</button></div>
        <div class="list-compact">
          ${todaySlots.map((slot) => {
            const t = snap.state.teachers.find((x) => x.id === slot.employeeId);
            return `<div class="row-item">
              <div><div class="row-title">${E.esc(t ? t.name : '-')}</div><div class="row-sub">${E.esc(slot.shift)} • Pos: ${E.esc(slot.pos)}</div></div>
              <div class="row-right">${badgeStatus(slot.statusSyncLkh)}</div>
            </div>`;
          }).join('')}
        </div>
      </div>
    `;
  }

  function renderKelasBinaan(snap) {
    const ui = uiState();
    const classes = snap.activeRole.id === 'wali_kelas'
      ? snap.state.classes.filter((c) => c.id === snap.activeRole.classId)
      : snap.state.classes;
    const activeCls = ui.kelasFilter === 'semua' ? null : ui.kelasFilter;
    const list = snap.visibleStudents.filter((s) => !activeCls || s.classId === activeCls);

    return `
      ${pageHead(
        'Kelas Binaan & Direktori Siswa Terpadu',
        'Integrasi langsung dari Data Master Rombel & Wali Kelas (tanpa duplikasi tabel siswa).',
        `<button class="btn-outline btn-xs" data-go="riwayat_absensi">Cek Absensi</button>`
      )}
      <div class="stu-card-grid">
        ${classes.map((c) => `
          <div class="card" style="margin-bottom:0;cursor:pointer;${ui.kelasFilter === c.id ? 'border-color:var(--primary);background:var(--primary-soft);' : ''}" data-act="filter-kelas" data-id="${c.id}">
            <div class="card-head" style="margin-bottom:4px;">
              <h3 class="card-title">${E.esc(c.name)}</h3>
              <span class="badge b-ok">${c.totalSiswa} Siswa</span>
            </div>
            <div class="xs muted">Wali: <b>${E.esc(c.waliName)}</b></div>
            <div class="xs muted">BK Binaan: <b>${E.esc(c.bkName)}</b></div>
          </div>
        `).join('')}
      </div>

      <div class="card">
        <div class="card-head">
          <h3 class="card-title">Daftar Siswa ${activeCls ? 'Terfilter' : 'Sesuai Cakupan Peran'} (${list.length})</h3>
          ${activeCls ? '<button class="btn-outline btn-xs" data-act="filter-kelas" data-id="semua">Tampilkan Semua Kelas</button>' : ''}
        </div>
        <div class="tbl-scroll">
          <table class="data-tbl">
            <thead><tr><th>NIS / NISN</th><th>Nama Siswa</th><th>Kelas</th><th>Status Hari Ini</th><th class="num">Poin Disiplin</th><th>Risiko Pantau</th><th>Aksi</th></tr></thead>
            <tbody>
              ${list.map((s) => {
                const poin = E.getStudentPoints(s.id);
                const r = E.getStudentRisk(s);
                return `<tr>
                  <td class="tnum">${E.esc(s.nis)}<br><span class="xs muted">${E.esc(s.nisn)}</span></td>
                  <td><b>${E.esc(s.fullName)}</b><br><span class="xs muted">Wali: ${E.esc(s.parentName)}</span></td>
                  <td>${E.esc(s.className)}</td>
                  <td>${badgeStatus(s.statusHariIni)}</td>
                  <td class="num fw-800">${poin}</td>
                  <td><span class="badge ${r.badgeClass}">${E.esc(r.level)}</span></td>
                  <td><button class="btn-primary btn-xs" data-open-student="${s.id}">Profil &rarr;</button></td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderDetailSiswa(snap) {
    const stu = E.getStudentById(snap.state.selectedStudentId);
    const ui = uiState();
    const poin = E.getStudentPoints(stu.id);
    const risk = E.getStudentRisk(stu);
    const att = snap.state.attendanceLogs.filter((a) => a.studentId === stu.id);
    const perms = snap.state.permissions.filter((p) => p.studentId === stu.id);
    const viols = snap.state.violations.filter((v) => v.studentId === stu.id);
    const sps = snap.state.spList.filter((sp) => sp.studentId === stu.id);
    const cases = snap.state.bkCases.filter((c) => c.studentId === stu.id);
    const psi = snap.state.psikotes.find((p) => p.studentId === stu.id);
    const pts = snap.state.ptAcceptances.filter((p) => p.studentId === stu.id);

    let tabHtml = '';
    if (ui.stuTab === 'ringkasan') {
      tabHtml = `<div class="screen-grid-2">
        <div class="card" style="margin-bottom:0;">
          <h3 class="card-title" style="margin-bottom:8px;">Identitas &amp; Koordinasi Orang Tua</h3>
          <p class="small">Nama: <b>${E.esc(stu.fullName)}</b> • NISN: <code>${E.esc(stu.nisn)}</code></p>
          <p class="small">Wali Murid: <b>${E.esc(stu.parentName)}</b> • WA: <code>${E.esc(stu.parentWa)}</code></p>
          <p class="small">Telat 30h: <b>${stu.lateCount30d}x</b> • Alpa 30h: <b>${stu.alphaCount30d}x</b></p>
          <div class="btn-group">
            <button class="btn-outline btn-xs" data-go="form_koreksi_absensi">Koreksi Absensi</button>
            <button class="btn-outline btn-xs" data-go="form_perizinan">Buat Izin</button>
            <button class="btn-primary btn-xs" data-go="form_pelanggaran">Catat Pelanggaran</button>
          </div>
        </div>
        <div class="card" style="margin-bottom:0;">
          <h3 class="card-title" style="margin-bottom:8px;">Status Pendampingan Terpadu</h3>
          <p class="small">Indikator Risiko (Alat Bantu): <span class="badge ${risk.badgeClass}">${E.esc(risk.level)}</span></p>
          <p class="xs muted">${E.esc(risk.desc)}</p>
          <p class="small">Kasus BK: <b>${cases.length}</b> (${cases[0] ? E.esc(cases[0].statusKoordinasiPublik) : 'Belum ada rujukan'})</p>
        </div>
      </div>`;
    } else if (ui.stuTab === 'absensi') {
      tabHtml = `<div class="card"><h3 class="card-title" style="margin-bottom:8px;">Absensi Asli Guru vs Status Final Harian</h3>
        ${att.length === 0 ? '<p class="small muted">Belum ada riwayat log harian tambahan.</p>' : att.map((a) => `
          <div class="row-item">
            <div>
              <div class="row-title">${E.esc(a.tanggal)} • Asli: ${E.esc(a.statusAsli)} &rarr; Final: <b>${E.esc(a.statusFinal)}</b></div>
              <div class="row-sub">Scan Gerbang: ${E.esc(a.scanGerbangStatus)}</div>
              <div class="xs muted">Jurnal Asli (Immutable): ${E.esc(a.jurnalMapelAsli)}</div>
              ${a.alasanKoreksi ? `<div class="xs txt-ok">Koreksi (${E.esc(a.koreksiOleh)}): ${E.esc(a.alasanKoreksi)}</div>` : ''}
            </div>
            <div class="row-right">${badgeStatus(a.statusFinal)}</div>
          </div>
        `).join('')}
      </div>`;
    } else if (ui.stuTab === 'bk') {
      tabHtml = E.canViewBkSecret()
        ? `<div class="card"><h3 class="card-title" style="margin-bottom:8px;">Rekaman BK Pemilik Kasus (Terbuka Untuk Konselor)</h3>
          ${cases.length === 0 ? '<p class="small muted">Siswa ini belum memiliki rekaman kasus BK.</p>' : cases.map((c) => `
            <div class="row-item"><div><div class="row-title">${E.esc(c.judulUmum)}</div><div class="row-sub">${c.sesiList.length} sesi tercatat • ${E.esc(c.status)}</div></div>
            <button class="btn-violet btn-xs" data-open-case="${c.id}">Buka Sesi Privat</button></div>
          `).join('')}
        </div>`
        : privacyShieldBlock('Rincian Sesi Konseling BK', cases[0] ? cases[0].statusKoordinasiPublik : 'Siswa tidak sedang dalam kasus aktif.');
    } else {
      tabHtml = `<div class="card">
        <h3 class="card-title" style="margin-bottom:8px;">Disiplin (${viols.length}), SP (${sps.length}), Psikotes &amp; PT (${pts.length})</h3>
        <div class="list-compact">
          ${viols.map((v) => `<div class="row-item"><div><div class="row-title">${E.esc(v.namaPelanggaran)}</div><div class="row-sub">${E.esc(v.tanggal)} • ${E.esc(v.tindakLanjut)}</div></div><span class="badge b-err">+${v.poin} poin</span></div>`).join('')}
          ${psi ? `<div class="row-item"><div><div class="row-title">Psikotes &amp; Minat: ${E.esc(psi.gayaBelajar)}</div><div class="row-sub">Rekomendasi: ${E.esc(psi.rekomendasiJurusan)} ${E.canViewPsikotesRaw() ? `• IQ: ${psi.iqSkor} • MBTI: ${psi.mbti}` : '• [IQ Disembunyikan Sesuai Role]'}</div></div><button class="btn-outline btn-xs" data-act="open-psi" data-id="${stu.id}">Detail Psikotes</button></div>` : ''}
          ${pts.map((pt) => `<div class="row-item"><div><div class="row-title">Diterima PT: ${E.esc(pt.namaKampus)} (${E.esc(pt.jalur)})</div><div class="row-sub">${E.esc(pt.prodi)} • ${pt.isFinal ? 'Pilihan Final' : 'Opsi Lain'}</div></div>${badgeStatus(pt.status)}</div>`).join('')}
        </div>
      </div>`;
    }

    return `
      ${pageHead(
        `Detail Profil Siswa — ${E.esc(stu.fullName)}`,
        'Profil pembinaan terintegrasi dengan pemisahan ketat antara ringkasan koordinasi & zona privat BK/Psikotes.',
        `<select class="inp-sm" id="stuQuickPick" aria-label="Pilih Siswa Lain">
          ${snap.visibleStudents.map((s) => `<option value="${s.id}" ${s.id === stu.id ? 'selected' : ''}>${E.esc(s.fullName)} (${E.esc(s.className)})</option>`).join('')}
        </select>`
      )}
      <div class="card profile-banner">
        <div style="display:flex;align-items:center;gap:12px;">
          <div class="avatar-circle">${E.esc(stu.fullName.slice(0, 2).toUpperCase())}</div>
          <div>
            <h3 class="stu-name">${E.esc(stu.fullName)}</h3>
            <div class="small muted">Kelas <b>${E.esc(stu.className)}</b> • NIS ${E.esc(stu.nis)} • NISN ${E.esc(stu.nisn)}</div>
          </div>
        </div>
        <div class="btn-group">${badgeStatus(stu.statusHariIni)} <span class="badge ${poin >= 25 ? 'b-err' : 'b-ok'}">${poin} Poin</span></div>
      </div>
      <div class="seg-tabs">
        <button class="seg-btn ${ui.stuTab === 'ringkasan' ? 'active' : ''}" data-stutab="ringkasan">Ringkasan</button>
        <button class="seg-btn ${ui.stuTab === 'absensi' ? 'active' : ''}" data-stutab="absensi">Absensi (${att.length})</button>
        <button class="seg-btn ${ui.stuTab === 'bk' ? 'active' : ''}" data-stutab="bk">Status BK (${cases.length})</button>
        <button class="seg-btn ${ui.stuTab === 'lain' ? 'active' : ''}" data-stutab="lain">Disiplin, Psikotes &amp; PT</button>
      </div>
      ${tabHtml}
    `;
  }

  function renderRiwayatAbsensi(snap) {
    const visIds = new Set(snap.visibleStudents.map((s) => s.id));
    const logs = snap.state.attendanceLogs.filter((a) => visIds.has(a.studentId));
    return `
      ${pageHead(
        'Riwayat & Koreksi Absensi (Non-Destructive)',
        'Menampilkan catatan asli scan gerbang & jurnal guru mapel secara utuh bersisian dengan status final harian hasil koreksi wali kelas.',
        `<button class="btn-primary btn-xs" data-go="form_koreksi_absensi">+ Ajukan Koreksi Absensi</button>`
      )}
      <div class="alert alert-ok">
        <strong>Prinsip Integritas Data:</strong> Jurnal asli guru mata pelajaran &amp; waktu scan gerbang bersifat <em>immutable</em> (tidak pernah dihapus atau ditimpa saat wali kelas memperbarui status akhir harian).
      </div>
      <div class="card">
        <div class="tbl-scroll">
          <table class="data-tbl">
            <thead><tr><th>Tanggal &amp; Siswa</th><th>Sumber Asli (Immutable)</th><th>Status Asli</th><th>Status Final Harian</th><th>Keterangan Koreksi</th><th>Aksi</th></tr></thead>
            <tbody>
              ${logs.map((a) => {
                const stu = E.getStudentById(a.studentId);
                return `<tr>
                  <td><b>${E.esc(stu.fullName)}</b><br><span class="xs muted">${E.esc(stu.className)} • ${E.esc(a.tanggal)}</span></td>
                  <td><div class="xs">${E.esc(a.scanGerbangStatus)}</div><div class="xs muted">${E.esc(a.jurnalMapelAsli)}</div></td>
                  <td>${badgeStatus(a.statusAsli)}</td>
                  <td>${badgeStatus(a.statusFinal)}<br><span class="xs muted">${E.esc(a.sumberFinal)}</span></td>
                  <td>${a.alasanKoreksi ? `<span class="xs">${E.esc(a.alasanKoreksi)}<br><i>Oleh: ${E.esc(a.koreksiOleh)}</i></span>` : '<span class="xs muted">Sesuai rekaman awal</span>'}</td>
                  <td><button class="btn-outline btn-xs" data-act="prep-koreksi" data-id="${stu.id}">Koreksi</button></td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderFormKoreksiAbsensi(snap) {
    const stu = E.getStudentById(snap.state.selectedStudentId);
    const existing = snap.state.attendanceLogs.find((a) => a.studentId === stu.id);
    return `
      ${pageHead('Form Koreksi Absensi Harian', 'Wali kelas mengoreksi status akhir harian disertai alasan & bukti tanpa mengubah rekam asli guru mapel.', `<button class="btn-outline btn-xs" data-go="riwayat_absensi">&larr; Riwayat Absensi</button>`)}
      <div class="card">
        <div class="alert alert-info">
          <strong>Rekam Asli Yang Akan Dipertahankan:</strong><br>
          ${existing ? `${E.esc(existing.scanGerbangStatus)} | ${E.esc(existing.jurnalMapelAsli)} (Status Asli: <b>${E.esc(existing.statusAsli)}</b>)` : 'Siswa belum tercatat scan gerbang pagi.'}
        </div>
        <form id="formKoreksiAbsensi">
          <div class="form-grid-2">
            <div><label class="lbl-xs">Siswa</label><select class="inp" name="studentId">${snap.visibleStudents.map((s) => `<option value="${s.id}" ${s.id === stu.id ? 'selected' : ''}>${E.esc(s.fullName)} (${E.esc(s.className)})</option>`).join('')}</select></div>
            <div><label class="lbl-xs">Tanggal</label><input class="inp" type="date" name="tanggal" value="${E.esc(snap.state.meta.tanggalHariIni)}" required /></div>
            <div><label class="lbl-xs">Status Final Harian Baru</label><select class="inp" name="statusSesudah"><option value="Sakit">Sakit (Surat Dokter / Ortu)</option><option value="Izin">Izin Resmi</option><option value="Hadir">Hadir (Scan Bermasalah)</option><option value="Dispensasi">Dispensasi Tugas Sekolah</option></select></div>
            <div><label class="lbl-xs">Lampiran Bukti (Simulasi)</label><input class="inp" type="text" name="lampiran" value="Surat_Keterangan_Ortu.jpg" /></div>
          </div>
          <div style="margin-top:10px;"><label class="lbl-xs">Alasan &amp; Catatan Koreksi Resmi *</label><textarea class="inp" name="alasan" required placeholder="Contoh: Surat keterangan sakit diterima wali kelas via WA orang tua pukul 08:10..."></textarea></div>
          <div class="btn-group" style="margin-top:12px;">
            <button type="submit" class="btn-primary">Simpan Status Final &amp; Catat Audit</button>
            <button type="button" class="btn-outline" data-go="riwayat_absensi">Batal</button>
          </div>
        </form>
      </div>
    `;
  }

  function renderJadwalPiket(snap) {
    return `
      ${pageHead('Jadwal Guru Piket', 'Penjadwalan guru piket harian per hari & shift dengan deteksi bentrok KBM & sinkronisasi tugas LKH.', `<button class="btn-outline btn-xs" data-go="dashboard_piket">Dashboard Piket</button>`)}
      <div class="grid-2-uneven">
        <div class="card">
          <h3 class="card-title" style="margin-bottom:10px;">Matriks Jadwal Guru Piket (TA 2026/2027)</h3>
          <div class="tbl-scroll">
            <table class="data-tbl">
              <thead><tr><th>Hari</th><th>Shift</th><th>Guru Bertugas</th><th>Pos Jaga</th><th>Status LKH / Bentrok</th></tr></thead>
              <tbody>
                ${snap.state.piketSchedule.map((p) => {
                  const t = snap.state.teachers.find((x) => x.id === p.employeeId);
                  return `<tr>
                    <td><b>${E.esc(p.hariNama)}</b></td>
                    <td>${E.esc(p.shift)}</td>
                    <td>${E.esc(t ? t.name : '-')}</td>
                    <td>${E.esc(p.pos)}</td>
                    <td>${badgeStatus(p.statusSyncLkh)}</td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
        <div class="card">
          <h3 class="card-title" style="margin-bottom:10px;">Tambah Slot Guru Piket + Cek Bentrok KBM</h3>
          <form id="formAddPiket">
            <div style="margin-bottom:10px;"><label class="lbl-xs">Hari Operasional</label><select class="inp" name="hariKe"><option value="1">Senin</option><option value="2">Selasa</option><option value="3">Rabu</option><option value="4">Kamis</option><option value="5">Jumat</option><option value="6">Sabtu</option></select></div>
            <div style="margin-bottom:10px;"><label class="lbl-xs">Shift</label><select class="inp" name="shift"><option value="Pagi (06:30–09:30)">Pagi (06:30–09:30)</option><option value="Siang (09:30–14:30)">Siang (09:30–14:30)</option></select></div>
            <div style="margin-bottom:10px;"><label class="lbl-xs">Guru / GTK (Dari Master Pegawai)</label><select class="inp" name="employeeId">${snap.state.teachers.map((t) => `<option value="${t.id}">${E.esc(t.name)} — KBM: ${E.esc(t.kbmSlots)}</option>`).join('')}</select></div>
            <div style="margin-bottom:12px;"><label class="lbl-xs">Pos Jaga / Tugas</label><input class="inp" name="pos" value="Gerbang Utama &amp; Perizinan" required /></div>
            <button type="submit" class="btn-primary btn-block">Simpan Jadwal Piket</button>
          </form>
        </div>
      </div>
    `;
  }

  function renderPerizinan(snap) {
    const ui = uiState();
    const visIds = new Set(snap.visibleStudents.map((s) => s.id));
    const list = snap.state.permissions.filter((p) => visIds.has(p.studentId) && (ui.izinFilter === 'semua' || p.jenis === ui.izinFilter));
    return `
      ${pageHead('Perizinan Siswa', 'Mendukung 3 jenis izin (Tidak Masuk, Keluar Lingkungan Madrasah, Meninggalkan Jam Pelajaran) lengkap dengan status kembali.', `<button class="btn-primary btn-xs" data-go="form_perizinan">+ Catat Perizinan Baru</button>`)}
      <div class="seg-tabs">
        <button class="seg-btn ${ui.izinFilter === 'semua' ? 'active' : ''}" data-izinfilter="semua">Semua (${snap.state.permissions.filter((p) => visIds.has(p.studentId)).length})</button>
        <button class="seg-btn ${ui.izinFilter === 'tidak_masuk' ? 'active' : ''}" data-izinfilter="tidak_masuk">Tidak Masuk</button>
        <button class="seg-btn ${ui.izinFilter === 'keluar_madrasah' ? 'active' : ''}" data-izinfilter="keluar_madrasah">Keluar Madrasah</button>
        <button class="seg-btn ${ui.izinFilter === 'tinggalkan_jam_pelajaran' ? 'active' : ''}" data-izinfilter="tinggalkan_jam_pelajaran">Jam Pelajaran</button>
      </div>
      <div class="card">
        <div class="list-compact">
          ${list.length === 0 ? '<p class="small muted">Belum ada data izin untuk filter ini.</p>' : list.map((p) => {
            const stu = E.getStudentById(p.studentId);
            const canReturn = p.jenis !== 'tidak_masuk' && p.status !== 'kembali';
            return `<div class="row-item stack-xs">
              <div>
                <div class="row-title">${E.esc(stu.fullName)} (${E.esc(stu.className)}) • <span class="badge b-info">${E.esc(p.jenisLabel)}</span></div>
                <div class="row-sub">${E.esc(p.alasan)}</div>
                <div class="xs muted">Tanggal: ${E.esc(p.tanggal)} • Keluar: ${E.esc(p.jamKeluar)} • Est. Kembali: ${E.esc(p.estimasiKembali)} ${p.jamKembaliAktual ? `• <b>Kembali: ${E.esc(p.jamKembaliAktual)}</b>` : ''} • Penyetuju: ${E.esc(p.penyetuju)}</div>
              </div>
              <div class="row-right">
                ${badgeStatus(p.status)}
                ${canReturn ? `<button class="btn-primary btn-xs" data-act="mark-return" data-id="${p.id}">Tandai Sudah Kembali</button>` : ''}
              </div>
            </div>`;
          }).join('')}
        </div>
      </div>
    `;
  }

  function renderFormPerizinan(snap) {
    return `
      ${pageHead('Form Perizinan Siswa', 'Pencatatan izin tidak masuk, izin keluar lingkungan madrasah, atau izin meninggalkan jam pelajaran.', `<button class="btn-outline btn-xs" data-go="perizinan">&larr; Daftar Izin</button>`)}
      <div class="card">
        <form id="formAddPermission">
          <div class="form-grid-2">
            <div><label class="lbl-xs">Siswa</label><select class="inp" name="studentId">${snap.visibleStudents.map((s) => `<option value="${s.id}" ${s.id === snap.state.selectedStudentId ? 'selected' : ''}>${E.esc(s.fullName)} (${E.esc(s.className)})</option>`).join('')}</select></div>
            <div><label class="lbl-xs">Jenis Perizinan *</label><select class="inp" name="jenis"><option value="keluar_madrasah">Izin Keluar Lingkungan Madrasah</option><option value="tinggalkan_jam_pelajaran">Izin Meninggalkan Jam Pelajaran</option><option value="tidak_masuk">Izin Tidak Masuk Madrasah</option></select></div>
            <div><label class="lbl-xs">Jam Keluar / Mulai Izin</label><input class="inp" type="time" name="jamKeluar" value="10:30" /></div>
            <div><label class="lbl-xs">Estimasi Kembali</label><input class="inp" type="time" name="estimasiKembali" value="12:00" /></div>
          </div>
          <div style="margin-top:10px;"><label class="lbl-xs">Alasan &amp; Lampiran Bukti *</label><textarea class="inp" name="alasan" required placeholder="Contoh: Menghadiri seleksi olimpiade tingkat kabupaten / perlu pulang lebih awal dengan jemputan orang tua..."></textarea></div>
          <div class="btn-group" style="margin-top:12px;">
            <button type="submit" class="btn-primary">Setujui &amp; Catat Izin</button>
            <button type="button" class="btn-outline" data-go="perizinan">Batal</button>
          </div>
        </form>
      </div>
    `;
  }

  function renderKedisiplinan(snap) {
    const scored = snap.visibleStudents.map((s) => ({ s, poin: E.getStudentPoints(s.id), risk: E.getStudentRisk(s) })).sort((a, b) => b.poin - a.poin);
    return `
      ${pageHead('Kedisiplinan & Kamus Pelanggaran', 'Pemantauan poin pelanggaran, kamus aturan terstandar, dan analitik risiko pendampingan (assistive).', `<button class="btn-outline btn-xs" data-go="riwayat_pelanggaran">Riwayat Lengkap</button><button class="btn-primary btn-xs" data-go="form_pelanggaran">+ Catat Pelanggaran</button>`)}
      <div class="screen-grid-2">
        <div class="card">
          <h3 class="card-title" style="margin-bottom:8px;">Analitik Risiko &amp; Poin Siswa (Alat Bantu)</h3>
          <div class="list-compact">
            ${scored.map((x) => `
              <div class="row-item clickable" data-open-student="${x.s.id}">
                <div><div class="row-title">${E.esc(x.s.fullName)} (${E.esc(x.s.className)})</div><div class="row-sub">Telat: ${x.s.lateCount30d}x • Alpa: ${x.s.alphaCount30d}x</div></div>
                <div class="row-right"><span class="badge ${x.risk.badgeClass}">${x.poin} Poin • ${E.esc(x.risk.level)}</span></div>
              </div>
            `).join('')}
          </div>
        </div>
        <div class="card">
          <h3 class="card-title" style="margin-bottom:8px;">Kamus Pelanggaran Madrasah</h3>
          <div class="tbl-scroll">
            <table class="data-tbl">
              <thead><tr><th>Kode</th><th>Kategori &amp; Jenis Pelanggaran</th><th>Tingkat</th><th class="num">Poin</th></tr></thead>
              <tbody>
                ${snap.state.violationDict.map((d) => `<tr><td><code>${E.esc(d.kode)}</code></td><td><b>${E.esc(d.kategori)}</b><br><span class="xs">${E.esc(d.nama)}</span></td><td>${badgeStatus(d.tingkat)}</td><td class="num fw-800">${d.poin}</td></tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  function renderRiwayatPelanggaran(snap) {
    const ui = uiState();
    const visIds = new Set(snap.visibleStudents.map((s) => s.id));
    const list = snap.state.violations.filter((v) => visIds.has(v.studentId) && (ui.pelanggaranFilter === 'semua' || v.tingkat === ui.pelanggaranFilter));
    return `
      ${pageHead('Riwayat Pelanggaran & Tindak Lanjut', 'Seluruh catatan kejadian pelanggaran dengan snapshot poin historis.', `<button class="btn-primary btn-xs" data-go="form_pelanggaran">+ Catat Pelanggaran</button>`)}
      <div class="seg-tabs">
        <button class="seg-btn ${ui.pelanggaranFilter === 'semua' ? 'active' : ''}" data-pelfilter="semua">Semua</button>
        <button class="seg-btn ${ui.pelanggaranFilter === 'ringan' ? 'active' : ''}" data-pelfilter="ringan">Ringan</button>
        <button class="seg-btn ${ui.pelanggaranFilter === 'sedang' ? 'active' : ''}" data-pelfilter="sedang">Sedang</button>
        <button class="seg-btn ${ui.pelanggaranFilter === 'berat' ? 'active' : ''}" data-pelfilter="berat">Berat</button>
      </div>
      <div class="card">
        <div class="tbl-scroll">
          <table class="data-tbl">
            <thead><tr><th>Tanggal</th><th>Siswa</th><th>Pelanggaran</th><th>Tingkat</th><th class="num">Poin</th><th>Pelapor &amp; Tindak Lanjut</th></tr></thead>
            <tbody>
              ${list.map((v) => {
                const stu = E.getStudentById(v.studentId);
                return `<tr>
                  <td class="tnum">${E.esc(v.tanggal)}</td>
                  <td><b>${E.esc(stu.fullName)}</b><br><span class="xs muted">${E.esc(stu.className)}</span></td>
                  <td>${E.esc(v.namaPelanggaran)}<br><span class="xs muted">Lokasi: ${E.esc(v.lokasi)}</span></td>
                  <td>${badgeStatus(v.tingkat)}</td>
                  <td class="num fw-800">+${v.poin}</td>
                  <td>${E.esc(v.pelapor)}<br><span class="xs">${E.esc(v.tindakLanjut)}</span> ${badgeStatus(v.status)}</td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderFormPelanggaran(snap) {
    return `
      ${pageHead('Form Pencatatan Pelanggaran', 'Catat pelanggaran berdasarkan Kamus Pelanggaran dengan opsi langsung rujuk ke Bimbingan Konseling.', `<button class="btn-outline btn-xs" data-go="riwayat_pelanggaran">&larr; Riwayat Pelanggaran</button>`)}
      <div class="card">
        <form id="formAddViolation">
          <div class="form-grid-2">
            <div><label class="lbl-xs">Siswa</label><select class="inp" name="studentId">${snap.visibleStudents.map((s) => `<option value="${s.id}" ${s.id === snap.state.selectedStudentId ? 'selected' : ''}>${E.esc(s.fullName)} (${E.esc(s.className)})</option>`).join('')}</select></div>
            <div><label class="lbl-xs">Jenis Pelanggaran (Dari Kamus)</label><select class="inp" name="dictId">${snap.state.violationDict.map((d) => `<option value="${d.id}">[${E.esc(d.tingkat.toUpperCase())} +${d.poin}] ${E.esc(d.nama)}</option>`).join('')}</select></div>
            <div><label class="lbl-xs">Lokasi Kejadian</label><input class="inp" name="lokasi" value="Area Madrasah / Gerbang" required /></div>
            <div><label class="lbl-xs">Tindak Lanjut Awal</label><input class="inp" name="tindakLanjut" value="Pembinaan persuasif & pemberitahuan wali kelas" /></div>
          </div>
          <label style="display:flex;align-items:center;gap:8px;margin-top:12px;font-size:13px;font-weight:700;cursor:pointer;">
            <input type="checkbox" name="rujukBk" style="width:18px;height:18px;accent-color:var(--primary);" /> Sekaligus ajukan Rujukan Pembinaan ke Guru BK
          </label>
          <div class="btn-group" style="margin-top:12px;"><button type="submit" class="btn-primary">Simpan Catatan Pelanggaran</button></div>
        </form>
      </div>
    `;
  }

  function renderSuratPeringatan(snap) {
    const ui = uiState();
    const visIds = new Set(snap.visibleStudents.map((s) => s.id));
    const list = snap.state.spList.filter((sp) => visIds.has(sp.studentId));
    const previewSp = list.find((s) => s.id === ui.selectedSpId) || list[0];
    const pStu = previewSp ? E.getStudentById(previewSp.studentId) : null;
    const canApprove = ['wakamad_kesiswaan', 'kepala_madrasah', 'admin'].includes(snap.activeRole.id);
    const canCreate = !['orang_tua', 'guru_mapel', 'guru_piket'].includes(snap.activeRole.id);

    return `
      ${pageHead('Surat Peringatan (SP) & Pemanggilan Orang Tua', 'Penerbitan surat resmi terintegrasi nomor E-Office, kop madrasah, persetujuan pimpinan, dan konfirmasi orang tua.', `<button class="btn-outline btn-xs no-print" onclick="window.print()">Cetak Surat</button>`)}
      <div class="grid-2-uneven">
        <div>
          <div class="card">
            <h3 class="card-title" style="margin-bottom:8px;">Daftar SP &amp; Pemanggilan (${list.length})</h3>
            <div class="list-compact">
              ${list.map((sp) => {
                const stu = E.getStudentById(sp.studentId);
                return `<div class="row-item clickable" data-act="select-sp" data-id="${sp.id}">
                  <div>
                    <div class="row-title">${E.esc(stu.fullName)} (${E.esc(stu.className)}) • <span class="badge b-err">${E.esc(sp.jenis)}</span></div>
                    <div class="row-sub tnum">${E.esc(sp.nomorSurat)}</div>
                    <div class="xs muted">${E.esc(sp.alasan)}</div>
                  </div>
                  <div class="row-right">
                    ${badgeStatus(sp.status)}
                    ${canApprove && sp.status === 'menunggu_ttd' ? `<button class="btn-primary btn-xs" data-act="approve-sp" data-id="${sp.id}">Setujui &amp; Terbitkan</button>` : ''}
                  </div>
                </div>`;
              }).join('')}
            </div>
          </div>

          ${canCreate ? `
          <div class="card">
            <h3 class="card-title" style="margin-bottom:8px;">Terbitkan / Usulkan SP Baru</h3>
            <form id="formCreateSp">
              <div class="form-grid-2">
                <div><label class="lbl-xs">Siswa</label><select class="inp" name="studentId">${snap.visibleStudents.map((s) => `<option value="${s.id}">${E.esc(s.fullName)} (${E.esc(s.className)})</option>`).join('')}</select></div>
                <div><label class="lbl-xs">Jenis Surat</label><select class="inp" name="jenis"><option value="SP1">Surat Peringatan 1 (SP1)</option><option value="SP2">Surat Peringatan 2 (SP2)</option><option value="SP3">Surat Peringatan 3 (SP3)</option><option value="Pemanggilan_Ortu">Surat Pemanggilan Orang Tua</option></select></div>
              </div>
              <div style="margin-top:8px;"><label class="lbl-xs">Jadwal Kehadiran Orang Tua</label><input class="inp" name="tanggalPanggil" value="2026-12-14 • 09:00 WITA" /></div>
              <div style="margin-top:8px;"><label class="lbl-xs">Dasar Pertimbangan &amp; Ringkasan Alasan *</label><textarea class="inp" name="alasan" required placeholder="Alasan penerbitan SP / agenda koordinasi pembinaan..."></textarea></div>
              <button type="submit" class="btn-primary btn-block" style="margin-top:10px;">Buat Draft &amp; Ambil Nomor E-Office</button>
            </form>
          </div>` : ''}
        </div>

        <div>
          ${previewSp && pStu ? `
          <div class="letter-paper">
            <div class="letter-kop">
              <img src="../../assets/logo.png" alt="Logo Madrasah" />
              <div class="letter-kop-text">
                <h4>Kementerian Agama Kabupaten Lombok Timur<br>MADRASAH ALIYAH NEGERI 2 LOMBOK TIMUR</h4>
                <p>Jl. Pendidikan Waringin, Kec. Selong • Portal Terpadu MANDALOTIM App</p>
              </div>
            </div>
            <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;margin-bottom:10px;">
              <div class="small">Nomor: <b class="tnum">${E.esc(previewSp.nomorSurat)}</b><br>Hal: <b>${E.esc(previewSp.jenis)} &amp; Koordinasi Pembinaan</b></div>
              <div>${badgeStatus(previewSp.status)}</div>
            </div>
            <p class="small">Kepada Yth.<br><b>Bapak/Ibu ${E.esc(pStu.parentName)}</b> (Orang Tua/Wali dari <b>${E.esc(pStu.fullName)}</b> / Kelas <b>${E.esc(pStu.className)}</b>)</p>
            <p class="small" style="line-height:1.55;">Dengan hormat, mengharapkan kehadiran Bapak/Ibu dalam rangka pembinaan peserta didik sehubungan dengan: <i>${E.esc(previewSp.alasan)}</i>.</p>
            <div class="alert alert-info" style="margin:10px 0;">
              <strong>Jadwal Pertemuan:</strong> ${E.esc(previewSp.tanggalPanggil)}<br>
              <strong>Lokasi:</strong> ${E.esc(previewSp.lokasi)}<br>
              <strong>Penandatangan:</strong> ${E.esc(previewSp.penandatangan)}
            </div>
            <div class="xs muted">Respons Orang Tua di Portal Ortu: <b>${E.esc(previewSp.ortuResponStatus)}</b></div>
          </div>` : ''}
        </div>
      </div>
    `;
  }

  function renderBimbinganKonseling(snap) {
    const ui = uiState();
    const isBk = E.canViewBkSecret();
    return `
      ${pageHead('Bimbingan Konseling (BK)', 'Mengelola Kelas Binaan BK, Topik Bimbingan, Rekaman Masalah Siswa, serta akses ke Sesi Konseling & Home Visit.', `<button class="btn-outline btn-xs" data-go="home_visit">Home Visit</button>`)}
      ${!isBk ? `<div class="alert alert-violet"><strong>Mode Koordinasi Terbatas (${E.esc(snap.activeRole.label)}):</strong> Anda hanya melihat status koordinasi umum. Catatan sesi konseling pribadi terkunci khusus Guru BK.</div>` : ''}
      <div class="seg-tabs">
        <button class="seg-btn ${ui.bkTab === 'kasus' ? 'active' : ''}" data-bktab="kasus">Kasus &amp; Rujukan (${snap.state.bkCases.length})</button>
        <button class="seg-btn ${ui.bkTab === 'kelas' ? 'active' : ''}" data-bktab="kelas">Kelas Binaan BK (${snap.state.classes.length})</button>
        <button class="seg-btn ${ui.bkTab === 'topik' ? 'active' : ''}" data-bktab="topik">Topik Bimbingan (${snap.state.bkTopics.length})</button>
      </div>
      ${ui.bkTab === 'kelas' ? `<div class="stu-card-grid">${snap.state.classes.map((c) => `
        <div class="card"><h3 class="card-title">${E.esc(c.name)}</h3><div class="small muted">Konselor BK: <b>${E.esc(c.bkName)}</b></div><div class="xs muted">Wali Kelas: ${E.esc(c.waliName)}</div></div>
      `).join('')}</div>` : ui.bkTab === 'topik' ? `<div class="card"><div class="list-compact">${snap.state.bkTopics.map((t) => `
        <div class="row-item"><div><div class="row-title">${E.esc(t.judul)} <span class="badge b-violet">${E.esc(t.bidang)}</span></div><div class="row-sub">Sasaran: ${E.esc(t.kelas)} • ${E.esc(t.materi)}</div></div></div>
      `).join('')}</div></div>` : `<div class="card"><div class="list-compact">${snap.state.bkCases.map((c) => {
        const stu = E.getStudentById(c.studentId);
        return `<div class="row-item stack-xs clickable" data-open-case="${c.id}">
          <div>
            <div class="row-title">${E.esc(stu.fullName)} (${E.esc(stu.className)}) • <span class="badge b-violet">${E.esc(c.kerahasiaan)}</span></div>
            <div class="row-sub">${E.esc(c.judulUmum)} • Rujukan: ${E.esc(c.sumberRujukan)}</div>
            <div class="xs muted">Status Koordinasi Aman: ${E.esc(c.statusKoordinasiPublik)}</div>
          </div>
          <div class="row-right">${badgeStatus(c.status)}<button class="btn-violet btn-xs">${isBk ? 'Buka Sesi Privat' : 'Uji Akses Terkunci'}</button></div>
        </div>`;
      }).join('')}</div></div>`}
    `;
  }

  function renderDetailKonseling(snap) {
    const c = snap.state.bkCases.find((x) => x.id === snap.state.selectedCaseId) || snap.state.bkCases[0];
    const stu = E.getStudentById(c.studentId);
    if (!E.canViewBkSecret()) {
      return `${pageHead(`Detail Sesi Konseling — ${E.esc(stu.fullName)}`, 'Halaman ini menerapkan isolasi tingkat tinggi untuk menjaga kerahasiaan kode etik Bimbingan Konseling.', `<button class="btn-outline btn-xs" data-go="bimbingan_konseling">&larr; Kembali ke BK</button>`)}
        ${privacyShieldBlock('Catatan Privat Sesi Konseling BK', c.statusKoordinasiPublik)}`;
    }
    return `
      ${pageHead(`Detail Sesi Konseling — ${E.esc(stu.fullName)} (${E.esc(stu.className)})`, `Rekaman Konselor: ${E.esc(c.konselorName)} • Setiap pembukaan tercatat dalam Audit Log.`, `<button class="btn-outline btn-xs" data-go="bimbingan_konseling">&larr; Semua Kasus BK</button>`)}
      <div class="alert alert-violet"><strong>Zona Aman Konselor Aktif:</strong> Catatan di bawah ini hanya didekripsi &amp; dibuka untuk akun Guru BK berizin (${E.esc(snap.activeRole.userName)}).</div>
      <div class="grid-2-uneven">
        <div class="card">
          <h3 class="card-title" style="margin-bottom:10px;">Riwayat Sesi Konseling (${c.sesiList.length})</h3>
          <div class="list-compact">
            ${c.sesiList.map((s) => `<div class="row-item">
              <div>
                <div class="row-title">${E.esc(s.tanggal)} • <span class="badge b-violet">${E.esc(s.metode)}</span></div>
                <div class="row-sub" style="color:#1E1B4B;background:#FAF5FF;padding:8px;border-radius:8px;margin-top:6px;">${E.esc(s.catatanPrivat)}</div>
                <div class="xs txt-ok" style="margin-top:5px;">Rencana Tindak Lanjut: ${E.esc(s.rencanaTindakLanjutUmum)}</div>
              </div>
            </div>`).join('')}
          </div>
        </div>
        <div class="card">
          <h3 class="card-title" style="margin-bottom:10px;">Tambah Sesi Konseling Baru</h3>
          <form id="formAddBkSession">
            <input type="hidden" name="caseId" value="${c.id}" />
            <div style="margin-bottom:8px;"><label class="lbl-xs">Metode Sesi</label><select class="inp" name="metode"><option value="Tatap Muka Individual">Tatap Muka Individual</option><option value="Konseling Keluarga">Konseling Keluarga</option><option value="Pemantauan Berkala">Pemantauan Berkala</option></select></div>
            <div style="margin-bottom:8px;"><label class="lbl-xs">Catatan Klinis / Privat (Hanya Konselor) *</label><textarea class="inp" name="catatanPrivat" required placeholder="Tulis hasil penggalian masalah secara objektif & rahasia..."></textarea></div>
            <div style="margin-bottom:8px;"><label class="lbl-xs">Status Koordinasi Aman (Untuk Wali/Wakamad) *</label><input class="inp" name="statusKoordinasiPublik" value="Lanjut pemantauan rutin minggu depan; kondisi siswa stabil." required /></div>
            <div style="margin-bottom:10px;"><label class="lbl-xs">Rencana Tindak Lanjut</label><input class="inp" name="rencanaTindakLanjutUmum" value="Evaluasi kehadiran & refleksi siswa pekan depan" required /></div>
            <button type="submit" class="btn-violet btn-block">Simpan Sesi Terproteksi</button>
          </form>
        </div>
      </div>
    `;
  }

  function renderHomeVisit(snap) {
    if (!E.canViewBkSecret()) {
      return `${pageHead('Home Visit Bimbingan Konseling', 'Laporan kunjungan rumah dan dokumentasi keluarga siswa dilindungi pembatasan akses BK.', `<button class="btn-outline btn-xs" data-go="bimbingan_konseling">&larr; Kembali</button>`)}
        ${privacyShieldBlock('Laporan & Dokumentasi Home Visit', snap.state.homeVisits[0]?.rekomendasiUmum)}`;
    }
    return `
      ${pageHead('Home Visit Bimbingan Konseling', 'Pencatatan kunjungan rumah bersama wali kelas, laporan rahasia, dan lampiran terproteksi.', `<button class="btn-outline btn-xs" data-go="bimbingan_konseling">&larr; Kembali ke BK</button>`)}
      <div class="grid-2-uneven">
        <div class="card">
          <h3 class="card-title" style="margin-bottom:8px;">Arsip Kunjungan Rumah (${snap.state.homeVisits.length})</h3>
          <div class="list-compact">
            ${snap.state.homeVisits.map((hv) => {
              const stu = E.getStudentById(hv.studentId);
              return `<div class="row-item">
                <div>
                  <div class="row-title">${E.esc(stu.fullName)} (${E.esc(stu.className)}) • ${E.esc(hv.tanggal)}</div>
                  <div class="row-sub">Tim: ${E.esc(hv.tim)} • Bertemu: ${E.esc(hv.pihakDitemui)}</div>
                  <div class="xs" style="background:#FAF5FF;padding:7px;border-radius:8px;margin-top:5px;">${E.esc(hv.laporanPrivat)}</div>
                  <div class="xs txt-ok" style="margin-top:4px;">Rekomendasi Koordinasi: ${E.esc(hv.rekomendasiUmum)} • Berkas: <code>${E.esc(hv.lampiranTerproteksi)}</code></div>
                </div>
              </div>`;
            }).join('')}
          </div>
        </div>
        <div class="card">
          <h3 class="card-title" style="margin-bottom:8px;">Catat Home Visit Baru</h3>
          <form id="formAddHomeVisit">
            <div style="margin-bottom:8px;"><label class="lbl-xs">Siswa</label><select class="inp" name="studentId">${snap.state.students.map((s) => `<option value="${s.id}" ${s.id === 'stu-2' ? 'selected' : ''}>${E.esc(s.fullName)} (${E.esc(s.className)})</option>`).join('')}</select></div>
            <div style="margin-bottom:8px;"><label class="lbl-xs">Pihak Ditemui</label><input class="inp" name="pihakDitemui" value="Orang Tua / Wali Siswa" required /></div>
            <div style="margin-bottom:8px;"><label class="lbl-xs">Laporan Rahasia Kunjungan *</label><textarea class="inp" name="laporanPrivat" required placeholder="Catatan observasi kondisi rumah & wawancara keluarga..."></textarea></div>
            <div style="margin-bottom:10px;"><label class="lbl-xs">Rekomendasi Umum</label><input class="inp" name="rekomendasiUmum" value="Pendampingan jadwal belajar & komunikasi rutin orang tua" required /></div>
            <button type="submit" class="btn-violet btn-block">Simpan Laporan Home Visit</button>
          </form>
        </div>
      </div>
    `;
  }

  function renderPsikotesMinat(snap) {
    if (!E.canViewPsikotesSummary()) {
      return `${pageHead('Psikotes & Minat Siswa', 'Akses hasil asesmen psikotes dibatasi berdasarkan peran.', `<button class="btn-outline btn-xs" data-go="dashboard_kesiswaan">&larr; Kembali</button>`)}
        ${privacyShieldBlock('Hasil Psikotes & Minat', 'Hasil IQ, Gaya Belajar, RIASEC & MBTI dikelola khusus Guru BK & Petugas Psikotes.')}`;
    }
    const showRaw = E.canViewPsikotesRaw();
    return `
      ${pageHead('Psikotes & Minat Siswa', 'Pemetaan IQ, Gaya Belajar, Bakat-Minat, RIASEC, MBTI & Rekomendasi Jurusan (sebagai bahan bimbingan, bukan label kaku).', `<button class="btn-outline btn-xs" data-go="form_import">Import Excel Psikotes</button>`)}
      ${!showRaw ? `<div class="alert alert-info"><strong>Mode Terfilter (${E.esc(snap.activeRole.label)}):</strong> Anda dapat melihat Gaya Belajar &amp; Rekomendasi Jurusan untuk pendampingan akademik, sedangkan skor angka IQ &amp; catatan klinis psikologis dibatasi khusus Guru BK / Petugas Psikotes.</div>` : ''}
      <div class="card">
        <div class="tbl-scroll">
          <table class="data-tbl">
            <thead><tr><th>Siswa</th><th>Gaya Belajar</th><th>RIASEC &amp; MBTI</th><th>Skor IQ</th><th>Rekomendasi Jurusan</th><th>Aksi</th></tr></thead>
            <tbody>
              ${snap.state.psikotes.map((p) => {
                const stu = E.getStudentById(p.studentId);
                return `<tr>
                  <td><b>${E.esc(stu.fullName)}</b><br><span class="xs muted">${E.esc(stu.className)}</span></td>
                  <td><span class="badge b-info">${E.esc(p.gayaBelajar)}</span></td>
                  <td>${showRaw ? `<b>${E.esc(p.riasec)}</b> • <code>${E.esc(p.mbti)}</code>` : `<span class="badge b-muted">Khusus BK</span>`}</td>
                  <td class="tnum">${showRaw ? `<b>${p.iqSkor}</b> (${E.esc(p.iqKategori)})` : '<span class="badge b-violet">Terproteksi</span>'}</td>
                  <td>${E.esc(p.rekomendasiJurusan)}</td>
                  <td><button class="btn-primary btn-xs" data-act="open-psi" data-id="${stu.id}">Detail &rarr;</button></td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderDetailPsikotes(snap) {
    const stu = E.getStudentById(snap.state.selectedPsikotesStudentId);
    const p = snap.state.psikotes.find((x) => x.studentId === stu.id) || snap.state.psikotes[0];
    const pStu = E.getStudentById(p.studentId);
    const showRaw = E.canViewPsikotesRaw();
    return `
      ${pageHead(`Detail Hasil Psikotes — ${E.esc(pStu.fullName)}`, `Kelas ${E.esc(pStu.className)} • Penyelenggara: ${E.esc(p.lembaga)} (${E.esc(p.tanggalTes)})`, `<button class="btn-outline btn-xs" data-go="psikotes_minat">&larr; Daftar Psikotes</button>`)}
      <div class="kpi-grid-4">
        <div class="kpi-card kpi-hero"><div class="kpi-top"><span class="kpi-title">Gaya Belajar</span>${icon3D('psikotes', 30)}</div><div class="kpi-val">${E.esc(p.gayaBelajar)}</div><div class="kpi-meta">Strategi belajar optimal</div></div>
        <div class="kpi-card kpi-violet"><div class="kpi-top"><span class="kpi-title">Klasifikasi IQ</span>${icon3D('lock', 30)}</div><div class="kpi-val tnum">${showRaw ? `${p.iqSkor} (${E.esc(p.iqKategori)})` : 'Terproteksi'}</div><div class="kpi-meta">${showRaw ? 'Khusus BK & Petugas' : 'Disembunyikan sesuai hak akses'}</div></div>
        <div class="kpi-card"><div class="kpi-top"><span class="kpi-title">Kode Minat RIASEC</span>${icon3D('chart', 30)}</div><div class="kpi-val">${showRaw ? E.esc(p.riasec) : 'Terbatas'}</div><div class="kpi-meta">MBTI: ${showRaw ? E.esc(p.mbti) : '***'}</div></div>
        <div class="kpi-card"><div class="kpi-top"><span class="kpi-title">Rekomendasi Studi</span>${icon3D('pt', 30)}</div><div class="kpi-val" style="font-size:15px;">${E.esc(p.rekomendasiJurusan)}</div><div class="kpi-meta">Bahan pertimbangan studi</div></div>
      </div>
      <div class="card">
        <h3 class="card-title" style="margin-bottom:8px;">Bakat Utama &amp; Interpretasi Pembimbingan</h3>
        <p class="small"><b>Bakat Menonjol:</b> ${E.esc(p.bakat)}</p>
        ${showRaw ? `<div class="alert alert-violet"><strong>Catatan Konselor Psikotes:</strong> ${E.esc(p.catatanKonselor)}</div>` : privacyShieldBlock('Catatan Diagnostik Konselor', 'Gunakan gaya belajar dan rekomendasi studi di atas untuk mendukung pendampingan positif siswa.')}
      </div>
    `;
  }

  function renderPenerimaanPt(snap) {
    const ui = uiState();
    const list = snap.state.ptAcceptances.filter((p) => ui.ptJalurFilter === 'semua' || p.jalur === ui.ptJalurFilter);
    const byJalur = {};
    snap.state.ptAcceptances.forEach((p) => { byJalur[p.jalur] = (byJalur[p.jalur] || 0) + 1; });
    const maxCount = Math.max(1, ...Object.values(byJalur));

    return `
      ${pageHead('Penerimaan Perguruan Tinggi (Kelas XII)', 'Pelacakan siswa kelas XII diterima PTN/PTKIN/PTS/Kedinasan dengan dukungan multi-kelulusan per siswa.', `<button class="btn-outline btn-xs" data-go="form_import">Import Excel PT</button>`)}
      <div class="kpi-grid-3">
        <div class="kpi-card kpi-hero"><div class="kpi-top"><span class="kpi-title">Siswa Unik Diterima PT</span>${icon3D('pt', 34)}</div><div class="kpi-val tnum">${snap.metrics.ptUniqueStudentCount} / ${snap.metrics.totalXiiCount}</div><div class="kpi-meta">Tanpa hitung ganda siswa multi-lulus</div></div>
        <div class="kpi-card"><div class="kpi-top"><span class="kpi-title">Total Kursi Kelulusan Tercatat</span>${icon3D('detailPt', 34)}</div><div class="kpi-val tnum">${snap.metrics.ptOfferCount} Tawaran</div><div class="kpi-meta">SNBP, SNBT, SPAN-PTKIN &amp; Mandiri</div></div>
        <div class="kpi-card"><div class="kpi-top"><span class="kpi-title">Final / Registrasi Ulang</span>${icon3D('absensi', 34)}</div><div class="kpi-val tnum">${snap.state.ptAcceptances.filter((x) => x.isFinal).length} Siswa</div><div class="kpi-meta">Siap sinkron ke Direktori Alumni saat lulus</div></div>
      </div>

      <div class="grid-2-uneven">
        <div class="card">
          <div class="card-head">
            <h3 class="card-title">Daftar Penerimaan PT Kelas XII</h3>
            <select class="inp-sm" id="ptJalurSelect" aria-label="Filter Jalur">
              <option value="semua">Semua Jalur</option>
              <option value="SNBP" ${ui.ptJalurFilter === 'SNBP' ? 'selected' : ''}>SNBP</option>
              <option value="SNBT" ${ui.ptJalurFilter === 'SNBT' ? 'selected' : ''}>SNBT</option>
              <option value="SPAN-PTKIN" ${ui.ptJalurFilter === 'SPAN-PTKIN' ? 'selected' : ''}>SPAN-PTKIN</option>
              <option value="Mandiri PTS" ${ui.ptJalurFilter === 'Mandiri PTS' ? 'selected' : ''}>Mandiri / PTS</option>
            </select>
          </div>
          <div class="tbl-scroll">
            <table class="data-tbl">
              <thead><tr><th>Siswa</th><th>Jalur</th><th>Kampus &amp; Prodi</th><th>Status</th><th>Aksi</th></tr></thead>
              <tbody>
                ${list.map((p) => {
                  const stu = E.getStudentById(p.studentId);
                  return `<tr>
                    <td><b>${E.esc(stu.fullName)}</b><br><span class="xs muted">${E.esc(stu.className)}</span></td>
                    <td><span class="badge b-info">${E.esc(p.jalur)}</span></td>
                    <td><b>${E.esc(p.namaKampus)}</b><br><span class="xs">${E.esc(p.prodi)} ${p.isFinal ? '• <b class="txt-ok">Pilihan Final</b>' : ''}</span></td>
                    <td>${badgeStatus(p.status)}</td>
                    <td><button class="btn-primary btn-xs" data-act="open-pt" data-id="${stu.id}">Kelola &rarr;</button></td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
        <div class="card">
          <h3 class="card-title" style="margin-bottom:10px;">Statistik Sebaran Jalur Masuk</h3>
          <div class="chart-bars">
            ${Object.entries(byJalur).map(([j, c]) => `
              <div>
                <div class="bar-head"><span class="bar-lbl">${E.esc(j)}</span><span class="tnum">${c} kelulusan</span></div>
                <div class="bar-track"><div class="bar-fill" style="width:${Math.round((c / maxCount) * 100)}%;background:var(--primary);"></div></div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  function renderDetailPenerimaanPt(snap) {
    const stu = E.getStudentById(snap.state.selectedPtStudentId);
    const list = snap.state.ptAcceptances.filter((p) => p.studentId === stu.id);
    const xiiList = snap.state.students.filter((s) => s.className.startsWith('XII'));
    return `
      ${pageHead(`Detail Penerimaan PT — ${E.esc(stu.fullName)}`, 'Satu siswa dapat memiliki beberapa jalur kelulusan dan menentukan 1 pilihan registrasi final.', `<button class="btn-outline btn-xs" data-go="penerimaan_pt">&larr; Semua PT</button>`)}
      <div class="grid-2-uneven">
        <div class="card">
          <div class="card-head">
            <h3 class="card-title">Kelulusan Tercatat (${list.length} Tawaran)</h3>
            <select class="inp-sm" id="ptStudentPick">
              ${xiiList.map((s) => `<option value="${s.id}" ${s.id === stu.id ? 'selected' : ''}>${E.esc(s.fullName)} (${E.esc(s.className)})</option>`).join('')}
            </select>
          </div>
          <div class="list-compact">
            ${list.length === 0 ? '<p class="small muted">Belum ada kelulusan tercatat untuk siswa ini.</p>' : list.map((p) => `
              <div class="row-item stack-xs">
                <div>
                  <div class="row-title">${E.esc(p.namaKampus)} (${E.esc(p.jenisKampus)}) • <span class="badge b-info">${E.esc(p.jalur)}</span></div>
                  <div class="row-sub">Prodi: <b>${E.esc(p.prodi)}</b> • Info: ${E.esc(p.beasiswa)}</div>
                </div>
                <div class="row-right">
                  ${p.isFinal ? '<span class="badge b-ok">Pilihan Final</span>' : `<button class="btn-outline btn-xs" data-act="set-pt-final" data-id="${p.id}">Jadikan Pilihan Final</button>`}
                </div>
              </div>
            `).join('')}
          </div>
        </div>
        <div class="card">
          <h3 class="card-title" style="margin-bottom:8px;">Tambah Catatan Diterima PT</h3>
          <form id="formAddPt">
            <input type="hidden" name="studentId" value="${stu.id}" />
            <div style="margin-bottom:8px;"><label class="lbl-xs">Jalur Masuk</label><select class="inp" name="jalur"><option value="SNBT">SNBT</option><option value="SNBP">SNBP</option><option value="SPAN-PTKIN">SPAN-PTKIN</option><option value="UM-PTKIN">UM-PTKIN</option><option value="Mandiri PTN">Mandiri PTN</option></select></div>
            <div style="margin-bottom:8px;"><label class="lbl-xs">Nama Perguruan Tinggi *</label><input class="inp" name="namaKampus" placeholder="Mis. Universitas Mataram" required /></div>
            <div style="margin-bottom:8px;"><label class="lbl-xs">Program Studi *</label><input class="inp" name="prodi" placeholder="Mis. Kedokteran (S1)" required /></div>
            <label style="display:flex;align-items:center;gap:8px;margin-bottom:10px;font-size:12.5px;font-weight:700;"><input type="checkbox" name="isFinal" checked style="width:18px;height:18px;accent-color:var(--primary);" /> Jadikan Pilihan Registrasi Final</label>
            <button type="submit" class="btn-primary btn-block">Simpan Penerimaan PT</button>
          </form>
        </div>
      </div>
    `;
  }

  function renderFormImport(snap) {
    const pv = snap.state.importPreview;
    return `
      ${pageHead('Form Import Data Excel (Psikotes & Penerimaan PT)', 'Alur aman 3 langkah: Pilih Berkas -> Pratinjau & Pencocokan NISN Otomatis -> Simpan Hanya Baris Valid.', `<button class="btn-outline btn-xs" data-go="psikotes_minat">Ke Psikotes</button><button class="btn-outline btn-xs" data-go="penerimaan_pt">Ke PT</button>`)}
      <div class="card">
        <div class="btn-group" style="margin-bottom:12px;">
          <button class="btn-primary btn-xs" data-act="load-import" data-kind="psikotes">1A. Simulasikan Upload Excel Psikotes</button>
          <button class="btn-outline btn-xs" data-act="load-import" data-kind="penerimaan_pt">1B. Simulasikan Upload Excel Penerimaan PT</button>
        </div>
        ${!pv ? `<div class="alert alert-info" style="margin-bottom:0;">Klik salah satu tombol simulasi unggah berkas Excel di atas untuk menguji pencocokan otomatis NISN/Nama &amp; deteksi baris gagal sebelum disimpan ke database.</div>` : `
          <div class="alert alert-warn"><strong>Pratinjau File:</strong> <code>${E.esc(pv.fileName)}</code> • ${pv.rows.filter((r) => r.valid).length} baris cocok &amp; valid, ${pv.rows.filter((r) => !r.valid).length} baris error ditolak sebelum simpan.</div>
          <div class="tbl-scroll" style="margin-bottom:12px;">
            <table class="data-tbl">
              <thead><tr><th>Baris</th><th>NISN di Excel</th><th>Nama di Excel</th><th>Hasil Pencocokan</th><th>Data</th><th>Status Validasi</th></tr></thead>
              <tbody>
                ${pv.rows.map((r) => `
                  <tr style="${r.valid ? '' : 'background:#FEF2F2;'}">
                    <td class="tnum">#${r.rowNo}</td>
                    <td class="tnum"><code>${E.esc(r.nisn)}</code></td>
                    <td><b>${E.esc(r.namaFile)}</b></td>
                    <td>${E.esc(r.matchedClass)}</td>
                    <td class="xs">${pv.kind === 'psikotes' ? `IQ ${r.iq} • ${E.esc(r.gayaBelajar)} • ${E.esc(r.rekomendasi)}` : `${E.esc(r.jalur)} • ${E.esc(r.kampus)} (${E.esc(r.prodi)})`}</td>
                    <td>${r.valid ? `<span class="badge b-ok">${E.esc(r.note)}</span>` : `<span class="badge b-err">${E.esc(r.note)}</span>`}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
          <button class="btn-primary" data-act="commit-import">Konfirmasi &amp; Simpan ${pv.rows.filter((r) => r.valid).length} Baris Valid</button>
        `}
      </div>
    `;
  }

  const RENDERERS = {
    dashboard_kesiswaan: renderDashboardKesiswaan,
    dashboard_wali: renderDashboardWali,
    dashboard_bk: renderDashboardBk,
    dashboard_piket: renderDashboardPiket,
    kelas_binaan: renderKelasBinaan,
    detail_siswa: renderDetailSiswa,
    riwayat_absensi: renderRiwayatAbsensi,
    form_koreksi_absensi: renderFormKoreksiAbsensi,
    jadwal_piket: renderJadwalPiket,
    perizinan: renderPerizinan,
    form_perizinan: renderFormPerizinan,
    kedisiplinan: renderKedisiplinan,
    riwayat_pelanggaran: renderRiwayatPelanggaran,
    form_pelanggaran: renderFormPelanggaran,
    surat_peringatan: renderSuratPeringatan,
    bimbingan_konseling: renderBimbinganKonseling,
    detail_konseling: renderDetailKonseling,
    home_visit: renderHomeVisit,
    psikotes_minat: renderPsikotesMinat,
    detail_psikotes: renderDetailPsikotes,
    penerimaan_pt: renderPenerimaanPt,
    detail_penerimaan_pt: renderDetailPenerimaanPt,
    form_import: renderFormImport,
  };

  function renderScreen(screenId, snap) {
    const fn = RENDERERS[screenId] || renderDashboardKesiswaan;
    return fn(snap);
  }

  function showToast(toastRoot, msg) {
    if (!toastRoot) return;
    toastRoot.innerHTML = `<div class="toast-msg">${E.esc(msg)}</div>`;
    setTimeout(() => { if (toastRoot) toastRoot.innerHTML = ''; }, 2800);
  }

  function bindEvents(container, navigate, toastRoot, refresh) {
    container.onclick = function (e) {
      const target = e.target;
      const goBtn = target.closest('[data-go]');
      if (goBtn) { navigate(goBtn.getAttribute('data-go')); return; }

      const switchBtn = target.closest('[data-switch-role]');
      if (switchBtn) {
        const rid = switchBtn.getAttribute('data-switch-role');
        E.setRole(rid);
        showToast(toastRoot, `Peran simulasi diubah ke: ${E.getActiveRole().label}`);
        refresh();
        return;
      }

      const stuOpen = target.closest('[data-open-student]');
      if (stuOpen) {
        E.selectStudent(stuOpen.getAttribute('data-open-student'));
        navigate('detail_siswa');
        return;
      }

      const caseOpen = target.closest('[data-open-case]');
      if (caseOpen) {
        E.selectCase(caseOpen.getAttribute('data-open-case'));
        navigate('detail_konseling');
        return;
      }

      const stuTab = target.closest('[data-stutab]');
      if (stuTab) { uiState().stuTab = stuTab.getAttribute('data-stutab'); refresh(); return; }

      const izinTab = target.closest('[data-izinfilter]');
      if (izinTab) { uiState().izinFilter = izinTab.getAttribute('data-izinfilter'); refresh(); return; }

      const bkTab = target.closest('[data-bktab]');
      if (bkTab) { uiState().bkTab = bkTab.getAttribute('data-bktab'); refresh(); return; }

      const pelTab = target.closest('[data-pelfilter]');
      if (pelTab) { uiState().pelanggaranFilter = pelTab.getAttribute('data-pelfilter'); refresh(); return; }

      const actEl = target.closest('[data-act]');
      if (actEl) {
        const act = actEl.getAttribute('data-act');
        const id = actEl.getAttribute('data-id');
        if (act === 'mark-return') {
          E.markPermissionReturned(id);
          showToast(toastRoot, 'Status siswa ditandai Sudah Kembali ke madrasah/kelas.');
          refresh();
        } else if (act === 'filter-kelas') {
          uiState().kelasFilter = id;
          refresh();
        } else if (act === 'prep-koreksi') {
          E.selectStudent(id);
          navigate('form_koreksi_absensi');
        } else if (act === 'select-sp') {
          uiState().selectedSpId = id;
          refresh();
        } else if (act === 'approve-sp') {
          E.approveSp(id);
          showToast(toastRoot, 'Surat Peringatan disetujui & siap tayang ke Portal Ortu.');
          refresh();
        } else if (act === 'ortu-sp-ok') {
          E.respondSpOrtu(id, 'akan_hadir', 'InsyaAllah hadir sesuai jadwal.');
          showToast(toastRoot, 'Konfirmasi hadir orang tua terkirim ke sekolah.');
          refresh();
        } else if (act === 'ortu-sp-resched') {
          E.respondSpOrtu(id, 'minta_reschedule', 'Mohon penjadwalan ulang hari berikutnya.');
          showToast(toastRoot, 'Permintaan jadwal ulang terkirim.');
          refresh();
        } else if (act === 'parent-kid') {
          E.getSnapshot().state.selectedParentStudentId = id;
          E.selectStudent(id);
          refresh();
        } else if (act === 'open-psi') {
          E.selectPsikotesStudent(id);
          navigate('detail_psikotes');
        } else if (act === 'open-pt') {
          E.selectPtStudent(id);
          navigate('detail_penerimaan_pt');
        } else if (act === 'set-pt-final') {
          E.setPtFinalChoice(id);
          showToast(toastRoot, 'Pilihan PT final diperbarui tanpa hitung ganda.');
          refresh();
        } else if (act === 'load-import') {
          E.loadImportPreview(actEl.getAttribute('data-kind'));
          showToast(toastRoot, 'Pratinjau Excel selesai diproses & dicocokkan NISN.');
          refresh();
        } else if (act === 'commit-import') {
          const n = E.commitImportPreview();
          showToast(toastRoot, `${n} baris valid berhasil diimpor!`);
          refresh();
        }
      }
    };

    container.onchange = function (e) {
      const t = e.target;
      if (t.id === 'stuQuickPick') { E.selectStudent(t.value); refresh(); }
      else if (t.id === 'ptJalurSelect') { uiState().ptJalurFilter = t.value; refresh(); }
      else if (t.id === 'ptStudentPick') { E.selectPtStudent(t.value); refresh(); }
    };

    container.onsubmit = function (e) {
      e.preventDefault();
      const f = e.target;
      const fd = new FormData(f);
      if (f.id === 'formKoreksiAbsensi') {
        E.submitKoreksiAbsensi({ studentId: fd.get('studentId'), tanggal: fd.get('tanggal'), statusSesudah: fd.get('statusSesudah'), alasan: fd.get('alasan') });
        showToast(toastRoot, 'Status final harian dikoreksi; rekam asli guru tetap utuh!');
        navigate('riwayat_absensi');
      } else if (f.id === 'formAddPiket') {
        const res = E.addPiketSlot({ hariKe: fd.get('hariKe'), shift: fd.get('shift'), employeeId: fd.get('employeeId'), pos: fd.get('pos') });
        showToast(toastRoot, res.ok ? (res.warning || 'Jadwal piket tersimpan.') : res.error);
        refresh();
      } else if (f.id === 'formAddPermission') {
        E.addPermission({ studentId: fd.get('studentId'), jenis: fd.get('jenis'), jamKeluar: fd.get('jamKeluar'), estimasiKembali: fd.get('estimasiKembali'), alasan: fd.get('alasan') });
        showToast(toastRoot, 'Perizinan berhasil dicatat & disetujui.');
        navigate('perizinan');
      } else if (f.id === 'formAddViolation') {
        const res = E.addViolation({ studentId: fd.get('studentId'), dictId: fd.get('dictId'), lokasi: fd.get('lokasi'), tindakLanjut: fd.get('tindakLanjut'), rujukBk: Boolean(fd.get('rujukBk')) });
        showToast(toastRoot, `Pelanggaran untuk ${res.studentName} berhasil dicatat.`);
        navigate('riwayat_pelanggaran');
      } else if (f.id === 'formCreateSp') {
        E.createSp({ studentId: fd.get('studentId'), jenis: fd.get('jenis'), tanggalPanggil: fd.get('tanggalPanggil'), alasan: fd.get('alasan') });
        showToast(toastRoot, 'Draft SP dibuat & nomor E-Office disematkan.');
        refresh();
      } else if (f.id === 'formAddBkSession') {
        const r = E.addBkSession({ caseId: fd.get('caseId'), metode: fd.get('metode'), catatanPrivat: fd.get('catatanPrivat'), statusKoordinasiPublik: fd.get('statusKoordinasiPublik'), rencanaTindakLanjutUmum: fd.get('rencanaTindakLanjutUmum') });
        showToast(toastRoot, r.ok ? 'Sesi konseling privat disimpan & tercatat di Audit Log.' : r.error);
        refresh();
      } else if (f.id === 'formAddHomeVisit') {
        const r = E.addHomeVisit({ studentId: fd.get('studentId'), pihakDitemui: fd.get('pihakDitemui'), laporanPrivat: fd.get('laporanPrivat'), rekomendasiUmum: fd.get('rekomendasiUmum') });
        showToast(toastRoot, r.ok ? 'Laporan Home Visit terproteksi tersimpan.' : r.error);
        refresh();
      } else if (f.id === 'formAddPt') {
        const r = E.addPtAcceptance({ studentId: fd.get('studentId'), jalur: fd.get('jalur'), namaKampus: fd.get('namaKampus'), prodi: fd.get('prodi'), isFinal: Boolean(fd.get('isFinal')) });
        showToast(toastRoot, `Kelulusan PT untuk ${r.studentName} tersimpan.`);
        refresh();
      }
    };
  }

  global.KbkViews = {
    SCREEN_META: E.SCREENS_23,
    icon3D,
    iconSvg,
    renderScreen,
    bindEvents,
  };
})(window);
