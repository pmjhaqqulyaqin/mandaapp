/**
 * Komite MandaApp - Shared Screen Renderers, 3D Tactile Icons, Modals & Interactions
 * Melayani 3 alternatif UI/UX (A: Minimalist, B: Mobile Finance 3D, C: Pro Dashboard)
 * dengan 12 layar Komite + Simulasi Portal Orang Tua terintegrasi.
 */
(function (global) {
  'use strict';

  const E = global.KomiteEngine;

  const SCREEN_META = [
    { id: 'dashboard', label: 'Dashboard Komite', short: 'Dashboard', group: 'Ringkasan', icon: 'home', color: 'emerald' },
    { id: 'tagihan', label: 'Tagihan DSPT & SPP', short: 'Tagihan', group: 'Tagihan', icon: 'wallet', color: 'amber' },
    { id: 'detail_siswa', label: 'Detail Siswa & Tagihan', short: 'Detail Siswa', group: 'Tagihan', icon: 'student', color: 'teal' },
    { id: 'kasir', label: 'Kasir Daftar Ulang', short: 'Kasir', group: 'Penerimaan', icon: 'cashier', color: 'blue' },
    { id: 'wali_form', label: 'Bayar via Wali Kelas', short: 'Form Wali', group: 'Wali Kelas', icon: 'waliPay', color: 'orange' },
    { id: 'wali_riwayat', label: 'Riwayat Wali Kelas', short: 'Riw. Wali', group: 'Wali Kelas', icon: 'history', color: 'amber' },
    { id: 'wali_setor', label: 'Penyetoran Wali Kelas', short: 'Setor Wali', group: 'Wali Kelas', icon: 'transfer', color: 'indigo' },
    { id: 'transaksi', label: 'Pembayaran Siswa', short: 'Transaksi', group: 'Penerimaan', icon: 'receipt', color: 'emerald' },
    { id: 'verifikasi_ortu', label: 'Verifikasi Ortu', short: 'Verifikasi', group: 'Penerimaan', icon: 'verify', color: 'violet' },
    { id: 'arus_kas', label: 'Arus Kas & SNP', short: 'Arus Kas', group: 'Keuangan', icon: 'cashflow', color: 'teal' },
    { id: 'laporan', label: 'Laporan & BKU', short: 'Laporan/BKU', group: 'Keuangan', icon: 'report', color: 'sky' },
    { id: 'pengaturan', label: 'Pengaturan Komite', short: 'Pengaturan', group: 'Sistem', icon: 'settings', color: 'slate' },
    { id: 'portal_ortu', label: 'Portal Orang Tua', short: 'Portal Ortu', group: 'Portal Ortu', icon: 'parent', color: 'violet' }
  ];

  // Tactile 3D SVG Icon System (Profesional, bersih, aksen kedalaman lembut ala Manda Pocket)
  function icon3D(name, size) {
    const px = size || 38;
    const palettes = {
      home: ['#10B981', '#047857', '#A7F3D0'],
      wallet: ['#F59E0B', '#B45309', '#FDE68A'],
      student: ['#14B8A6', '#0F766E', '#99F6E4'],
      cashier: ['#3B82F6', '#1D4ED8', '#BFDBFE'],
      waliPay: ['#FB923C', '#C2410C', '#FED7AA'],
      history: ['#F59E0B', '#D97706', '#FEF3C7'],
      transfer: ['#6366F1', '#4338CA', '#C7D2FE'],
      receipt: ['#10B981', '#065F46', '#D1FAE5'],
      verify: ['#8B5CF6', '#6D28D9', '#DDD6FE'],
      cashflow: ['#0D9488', '#115E59', '#99F6E4'],
      report: ['#0EA5E9', '#0369A1', '#BAE6FD'],
      settings: ['#64748B', '#334155', '#E2E8F0'],
      parent: ['#EC4899', '#BE185D', '#FBCFE8']
    };
    const [c1, c2, c3] = palettes[name] || palettes.home;
    const gid = 'g3d_' + name + '_' + px;

    const glyphs = {
      home: '<path d="M9 19v-5.5a1.5 1.5 0 0 1 1.5-1.5h3a1.5 1.5 0 0 1 1.5 1.5V19h3.5a.8.8 0 0 0 .8-.8V10.6a1 1 0 0 0-.34-.75l-6.46-5.5a1 1 0 0 0-1.32 0L4.84 9.85a1 1 0 0 0-.34.75v7.6a.8.8 0 0 0 .8.8H9z" fill="#fff"/>',
      wallet: '<rect x="5" y="7" width="14" height="10" rx="2.5" fill="#fff"/><rect x="13" y="10.5" width="7" height="3.5" rx="1.2" fill="' + c2 + '"/><circle cx="15" cy="12.2" r="0.9" fill="#fff"/>',
      student: '<circle cx="12" cy="8.5" r="3.2" fill="#fff"/><path d="M6.5 18.2c0-2.7 2.5-4.4 5.5-4.4s5.5 1.7 5.5 4.4v.6H6.5v-.6z" fill="#fff"/>',
      cashier: '<rect x="5.5" y="6" width="13" height="12" rx="2" fill="#fff"/><rect x="7.5" y="8" width="9" height="3" rx="0.8" fill="' + c2 + '"/><circle cx="8.5" cy="13.5" r="1" fill="' + c1 + '"/><circle cx="12" cy="13.5" r="1" fill="' + c1 + '"/><circle cx="15.5" cy="13.5" r="1" fill="' + c1 + '"/>',
      waliPay: '<rect x="5" y="6.5" width="14" height="11" rx="2" fill="#fff"/><path d="M8.5 12h7M12 8.5v7" stroke="' + c2 + '" stroke-width="2.1" stroke-linecap="round"/>',
      history: '<circle cx="12" cy="12" r="6.5" fill="#fff"/><path d="M12 8.5v3.8l2.6 1.5" stroke="' + c2 + '" stroke-width="2" stroke-linecap="round"/>',
      transfer: '<path d="M6.5 9.5h11l-2.8-2.8M17.5 14.5h-11l2.8 2.8" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
      receipt: '<path d="M7 5.5h10v13l-2.2-1.4-2.8 1.4-2.8-1.4L7 18.5v-13z" fill="#fff"/><path d="M9.5 9.5h5M9.5 12.5h3.5" stroke="' + c2 + '" stroke-width="1.8" stroke-linecap="round"/>',
      verify: '<path d="M12 4.8l6 2.4v4.4c0 3.7-2.6 6.8-6 7.8-3.4-1-6-4.1-6-7.8V7.2l6-2.4z" fill="#fff"/><path d="M9.5 12.1l1.8 1.8 3.6-3.7" stroke="' + c2 + '" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
      cashflow: '<rect x="5.5" y="12.5" width="3" height="5.5" rx="1" fill="#fff"/><rect x="10.5" y="9" width="3" height="9" rx="1" fill="#fff"/><rect x="15.5" y="6" width="3" height="12" rx="1" fill="#fff"/>',
      report: '<rect x="6" y="5.5" width="12" height="13" rx="2" fill="#fff"/><path d="M9 9.5h6M9 12.5h6M9 15.5h4" stroke="' + c2 + '" stroke-width="1.8" stroke-linecap="round"/>',
      settings: '<circle cx="12" cy="12" r="5.5" fill="#fff"/><circle cx="12" cy="12" r="2.2" fill="' + c2 + '"/>',
      parent: '<circle cx="9.2" cy="9" r="2.5" fill="#fff"/><circle cx="15.2" cy="10" r="2" fill="' + c3 + '"/><path d="M5 17.8c0-2.3 1.9-3.6 4.2-3.6s4.2 1.3 4.2 3.6H5z" fill="#fff"/><path d="M12.5 17.8c.2-1.8 1.5-2.8 3-2.8s2.7 1 2.7 2.8h-5.7z" fill="' + c3 + '"/>'
    };

    return `
      <span class="ico-3d-wrap" style="width:${px}px;height:${px}px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;position:relative;">
        <svg viewBox="0 0 24 24" width="${px}" height="${px}" style="filter:drop-shadow(0 4px 8px ${c2}33);">
          <defs>
            <linearGradient id="${gid}" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="${c1}" />
              <stop offset="100%" stop-color="${c2}" />
            </linearGradient>
          </defs>
          <rect x="1" y="1" width="22" height="22" rx="7" fill="url(#${gid})" />
          <path d="M3 4.5C3 2.8 4.4 2 6.5 2h11C19.6 2 21 2.8 21 4.5v2.2C18 8.2 14.5 9 12 9S6 8.2 3 6.7V4.5z" fill="#ffffff" opacity="0.22" />
          ${glyphs[name] || glyphs.home}
        </svg>
      </span>`;
  }

  function iconFlat(name, size) {
    const px = size || 18;
    const svgPaths = {
      home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
      wallet: '<path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/>',
      student: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
      cashier: '<rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/>',
      waliPay: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M12 8v8"/><path d="M8 12h8"/>',
      history: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
      transfer: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
      receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M8 7h8"/><path d="M8 11h8"/><path d="M8 15h5"/>',
      verify: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
      cashflow: '<line x1="12" x2="12" y1="20" y2="10"/><line x1="18" x2="18" y1="20" y2="4"/><line x1="6" x2="6" y1="20" y2="16"/>',
      report: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" x2="8" y1="13" y2="13"/><line x1="16" x2="8" y1="17" y2="17"/>',
      settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1Z"/>',
      parent: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>'
    };
    return `<svg viewBox="0 0 24 24" width="${px}" height="${px}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${svgPaths[name] || svgPaths.home}</svg>`;
  }

  function renderIcon(name, opts) {
    const mode = opts && opts.themeMode;
    const size = (opts && opts.size) || (mode === 'mobile_fintech' ? 38 : 18);
    if (mode === 'mobile_fintech') return icon3D(name, size);
    return iconFlat(name, size);
  }

  // UI Local View State (search queries, filters, active sub-tabs, open receipt/modal)
  const ui = {
    tagihanTab: 'DSPT', // 'DSPT' | 'SPP' | 'DAFTAR_ULANG'
    tagihanSearch: '',
    tagihanClass: 'ALL',
    tagihanStatus: 'ALL',
    kasirSearch: '',
    kasirStudentId: 'stu-02',
    kasirMetode: 'Tunai',
    kasirInputs: {}, // tagihanId -> { nominal, diskon }
    kasirAlasanDiskon: '',
    waliStudentId: 'stu-01',
    waliBillId: '',
    waliNominal: '',
    waliCatatan: '',
    setorSelectedIds: ['tx-011', 'tx-012'],
    setorMetode: 'Tunai',
    setorBukti: 'bukti_setor_hari_ini.jpg',
    setorCatatan: '',
    txSearch: '',
    txSumber: 'ALL',
    txStatus: 'ALL',
    txKategori: 'ALL',
    txClass: 'ALL',
    arusKategori: 'ALL',
    laporanTab: 'BKU', // 'BKU' | 'REKAP_JENIS' | 'REKAP_KELAS' | 'REKAP_WALI' | 'REKAP_SNP'
    portalMetode: 'qris',
    portalRekeningId: 'rek-bsi',
    portalQrisId: 'qris-utama',
    portalInputs: {},
    portalNamaPengirim: 'H. ABDULLAH',
    portalBuktiName: 'bukti_qris_07122026.jpg',
    modal: null, // { type: 'kuitansi'|'detail_tx'|'bukti'|'koreksi'|'add_tagihan'|'kas_keluar'|'pemasukan_manual'|'add_rekening'|'qris_preview', payload }
    toast: null,
    mobileAccordion: { receivables: true, recent: true, summary: true }
  };

  function badgeStatus(status) {
    const map = {
      lunas: ['Lunas', 'b-ok'],
      sah: ['Sah / Lunas', 'b-ok'],
      diterima: ['Dikonfirmasi', 'b-ok'],
      sebagian: ['Sebagian', 'b-warn'],
      menunggu_verifikasi: ['Menunggu Verifikasi', 'b-warn'],
      menunggu_konfirmasi: ['Menunggu Konfirmasi', 'b-warn'],
      menunggu_setoran: ['Diajukan Setor', 'b-info'],
      di_wali_kelas: ['Belum Disetor', 'b-warn'],
      disetor_bendahara: ['Sudah Disetor', 'b-ok'],
      belum_lunas: ['Belum Lunas', 'b-err'],
      ditolak: ['Ditolak', 'b-err'],
      dikoreksi: ['Dikoreksi (Reversal)', 'b-muted'],
      tidak_relevan: ['Langsung Bendahara', 'b-muted']
    };
    const [text, cls] = map[status] || [status, 'b-muted'];
    return `<span class="badge ${cls}">${E.esc(text)}</span>`;
  }

  function sourceLabel(sumber) {
    const map = {
      wali_kelas: 'Wali Kelas',
      kasir: 'Kasir Komite',
      portal_ortu: 'Portal Orang Tua',
      pemasukan_manual: 'Manual Komite'
    };
    return map[sumber] || sumber;
  }

  function showToast(msg, isErr) {
    ui.toast = { msg, isErr: Boolean(isErr), id: Date.now() };
    setTimeout(() => {
      if (ui.toast && Date.now() - ui.toast.id >= 3400) {
        ui.toast = null;
        if (global.__KOMITE_RERENDER) global.__KOMITE_RERENDER();
      }
    }, 3600);
  }

  function renderBannerGuard(themeMode) {
    const snap = E.getSnapshot();
    const role = snap.activeRole;
    const enabled = snap.state.pengaturan.modulAktif;
    let html = '';
    if (!enabled) {
      html += `<div class="alert alert-err"><strong>Modul Komite Dinonaktifkan Sementara oleh Admin Sistem.</strong> Mengaktifkan kembali hanya dapat dilakukan di menu Pengaturan oleh Administrator.</div>`;
    }
    if (role.id === 'wali_kelas') {
      const w = E.getWaliKelasSummary();
      html += `<div class="alert alert-info"><strong>Mode Terbatas Wali Kelas (${E.esc(w.employee ? w.employee.name : '')}):</strong> Anda hanya melihat siswa kelas <strong>${w.classes.map((c) => E.esc(c.name)).join(', ')}</strong>. Pembayaran langsung diakui sah pada tagihan siswa, lalu wajib disetor ke Bendahara.</div>`;
    } else if (role.id === 'kepala_madrasah') {
      html += `<div class="alert alert-info"><strong>Mode Monitoring Pimpinan (Read-Only):</strong> Seluruh data keuangan konsolidasi & BKU dapat dipantau, dicetak, dan diekspor tanpa hak ubah.</div>`;
    } else if (role.id === 'admin') {
      html += `<div class="alert alert-warn"><strong>Mode Administrator Sistem:</strong> Anda mengatur aktivasi modul, hak petugas, & mengaudit log aktivitas. Perubahan nominal/verifikasi keuangan dibatasi khusus Bendahara Komite.</div>`;
    }
    return html;
  }

  // --- SVG Financial Chart (Offline, Pure SVG, Responsive) ---
  function renderCashflowChartSvg(metrics) {
    const m = metrics;
    const bars = [
      { label: 'DSPT', val: m.dspt.terbayar, max: Math.max(m.dspt.tagihan, 1), col: '#059669' },
      { label: 'SPP', val: m.spp.terbayar, max: Math.max(m.spp.tagihan, 1), col: '#0284C7' },
      { label: 'Daftar Ulang', val: m.du.terbayar, max: Math.max(m.du.tagihan, 1), col: '#7C3AED' }
    ];
    return `
      <div class="chart-bars">
        ${bars.map((b) => {
          const pct = Math.min(100, Math.round((b.val / b.max) * 100));
          return `
            <div class="bar-item">
              <div class="bar-head">
                <span class="bar-lbl">${b.label}</span>
                <span class="bar-num tnum">${E.formatRp(b.val)} <small class="muted">/ ${E.formatRp(b.max)} (${pct}%)</small></span>
              </div>
              <div class="bar-track">
                <div class="bar-fill" style="width:${pct}%;background:${b.col};"></div>
              </div>
            </div>`;
        }).join('')}
      </div>`;
  }

  // =========================================================================
  // 12 SCREENS + PORTAL ORANG TUA RENDERERS
  // =========================================================================

  function renderDashboard(ctx) {
    const snap = E.getSnapshot();
    const m = snap.metrics;
    const txs = snap.state.transaksi.slice(0, 6);
    const isFintech = ctx.themeMode === 'mobile_fintech';

    return `
      ${renderBannerGuard(ctx.themeMode)}
      <div class="page-head-row">
        <div>
          <h2 class="page-h2">Dashboard Keuangan Komite</h2>
          <p class="page-sub">${E.esc(snap.state.meta.madrasah)} &bull; Tahun Pelajaran ${E.esc(snap.state.meta.activeAcademicYearLabel)} (${E.esc(snap.state.meta.activeSemester)})</p>
        </div>
        <div class="filter-inline">
          <select class="inp-sm" data-change="filter-ay" aria-label="Filter Tahun Pelajaran">
            <option value="ALL" ${snap.activeAcademicYearFilter === 'ALL' ? 'selected' : ''}>Semua Th. Pelajaran</option>
            ${snap.state.academicYears.map((ay) => `<option value="${ay.id}" ${snap.activeAcademicYearFilter === ay.id ? 'selected' : ''}>TP ${ay.tahunAjaran}</option>`).join('')}
          </select>
          <select class="inp-sm" data-change="filter-period" aria-label="Filter Periode Bulan">
            <option value="ALL" ${snap.activePeriodFilter === 'ALL' ? 'selected' : ''}>Semua Periode</option>
            <option value="2026-12" ${snap.activePeriodFilter === '2026-12' ? 'selected' : ''}>Desember 2026</option>
            <option value="2026-11" ${snap.activePeriodFilter === '2026-11' ? 'selected' : ''}>November 2026</option>
          </select>
        </div>
      </div>

      <!-- BLOK A: POSISI KAS RIIL (PEMISAHAN KAS BENDAHARA VS WALI KELAS) -->
      <div class="section-label-bar">
        <span>1. Posisi Kas Riil &amp; Pengawasan Uang</span>
        <span class="pill-note">Kas Riil Dipisahkan Menurut Penguasaan Dana</span>
      </div>
      <div class="kpi-grid-4">
        <div class="kpi-card kpi-hero">
          <div class="kpi-top">
            ${isFintech ? icon3D('wallet', 34) : '<span class="kpi-dot bg-emerald"></span>'}
            <span class="kpi-title">Total Saldo Kas Komite</span>
          </div>
          <div class="kpi-val tnum">${E.formatRp(m.saldoKasTotal)}</div>
          <div class="kpi-meta">Bendahara: <strong>${E.formatRp(m.kasBendahara)}</strong> &bull; Wali Kelas: <strong>${E.formatRp(m.kasWaliTotal)}</strong></div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top">
            ${isFintech ? icon3D('cashflow', 34) : '<span class="kpi-dot bg-blue"></span>'}
            <span class="kpi-title">Penerimaan Riil &amp; Pengeluaran</span>
          </div>
          <div class="kpi-val tnum">${E.formatRp(m.totalPemasukan)}</div>
          <div class="kpi-meta">Keluar (SNP): <strong class="txt-err">${E.formatRp(m.totalPengeluaran)}</strong></div>
        </div>
        <div class="kpi-card ${m.kasWaliBelumDisetor > 0 ? 'kpi-warn' : ''}">
          <div class="kpi-top">
            ${isFintech ? icon3D('transfer', 34) : '<span class="kpi-dot bg-amber"></span>'}
            <span class="kpi-title">Kas di Wali Kelas</span>
          </div>
          <div class="kpi-val tnum">${E.formatRp(m.kasWaliTotal)}</div>
          <div class="kpi-meta">Belum Disetor: <strong>${E.formatRp(m.kasWaliBelumDisetor)}</strong> &bull; Sudah Disetor: ${E.formatRp(m.totalSetoranDikonfirmasi)}</div>
        </div>
        <div class="kpi-card ${m.pendingOnlineCount > 0 ? 'kpi-purple' : ''}">
          <div class="kpi-top">
            ${isFintech ? icon3D('verify', 34) : '<span class="kpi-dot bg-purple"></span>'}
            <span class="kpi-title">Antrean Verifikasi &amp; Setoran</span>
          </div>
          <div class="kpi-val tnum">${m.pendingOnlineCount} Bukti Ortu</div>
          <div class="kpi-meta">Nilai Pending: <strong>${E.formatRp(m.pendingOnlineNominal)}</strong> &bull; Setoran Wali: <strong>${m.pendingSetoranCount} batch</strong></div>
        </div>
      </div>

      <!-- BLOK B: POSISI TAGIHAN / PIUTANG (BUKAN KAS) -->
      <div class="section-label-bar">
        <span>2. Ringkasan Tagihan DSPT &amp; SPP (Piutang Siswa — Bukan Saldo Kas)</span>
        <button class="btn-link" data-nav="tagihan">Kelola Tagihan &rarr;</button>
      </div>
      <div class="kpi-grid-2">
        <div class="card card-split">
          <div class="card-head">
            <div class="card-head-title">
              ${isFintech ? icon3D('wallet', 32) : ''}
              <div><strong>DSPT (Dana Sumbangan Pendidikan)</strong><div class="muted small">Item tagihan terpisah dari SPP</div></div>
            </div>
            <span class="badge b-info">${m.dspt.countLunas}/${m.dspt.countTotal} Siswa Lunas</span>
          </div>
          <div class="tri-metric">
            <div><span class="muted">Total Tagihan</span><strong class="tnum">${E.formatRp(m.dspt.tagihan)}</strong></div>
            <div><span class="muted">Terbayar Sah</span><strong class="tnum txt-ok">${E.formatRp(m.dspt.terbayar)}</strong></div>
            <div><span class="muted">Tunggakan</span><strong class="tnum txt-err">${E.formatRp(m.dspt.tunggakan)}</strong></div>
          </div>
        </div>
        <div class="card card-split">
          <div class="card-head">
            <div class="card-head-title">
              ${isFintech ? icon3D('receipt', 32) : ''}
              <div><strong>SPP &amp; Tunggakan Terdahulu</strong><div class="muted small">Termasuk tunggakan TP sebelumnya</div></div>
            </div>
            <span class="badge b-info">${m.spp.countLunas}/${m.spp.countTotal} Item Lunas</span>
          </div>
          <div class="tri-metric">
            <div><span class="muted">Total Tagihan</span><strong class="tnum">${E.formatRp(m.spp.tagihan)}</strong></div>
            <div><span class="muted">Terbayar Sah</span><strong class="tnum txt-ok">${E.formatRp(m.spp.terbayar)}</strong></div>
            <div><span class="muted">Tunggakan</span><strong class="tnum txt-err">${E.formatRp(m.spp.tunggakan)}</strong></div>
          </div>
        </div>
      </div>

      <!-- ANALITIK & TRANSAKSI TERBARU -->
      <div class="grid-2-uneven">
        <div class="card">
          <div class="card-head">
            <strong>Realisasi Penerimaan per Kategori</strong>
            ${E.can('view_laporan') ? `<button class="btn-outline btn-xs" data-nav="laporan">Buka BKU</button>` : ''}
          </div>
          ${renderCashflowChartSvg(m)}
          <div class="quick-actions-row">
            ${E.can('use_kasir') ? `<button class="btn-primary btn-sm" data-nav="kasir">+ Kasir Daftar Ulang</button>` : ''}
            ${E.can('use_wali_payment') ? `<button class="btn-outline btn-sm" data-nav="wali_form">+ Catat Bayar Wali Kelas</button>` : ''}
            ${E.can('verify_online') ? `<button class="btn-outline btn-sm" data-nav="verifikasi_ortu">Verifikasi Ortu (${m.pendingOnlineCount})</button>` : ''}
            ${E.can('confirm_setoran_wali') ? `<button class="btn-outline btn-sm" data-nav="wali_setor">Konfirmasi Setoran (${m.pendingSetoranCount})</button>` : ''}
          </div>
        </div>
        <div class="card">
          <div class="card-head">
            <strong>Transaksi Terbaru (Lintas Jalur)</strong>
            <button class="btn-link" data-nav="transaksi">Semua &rarr;</button>
          </div>
          <div class="list-compact">
            ${txs.map((tx) => `
              <div class="tx-row-item" data-action="open-tx" data-id="${tx.id}" role="button" tabindex="0">
                <div class="tx-row-main">
                  <div class="tx-row-title">${E.esc(tx.studentName)} <span class="muted">(${E.esc(tx.className)})</span></div>
                  <div class="tx-row-sub">${E.esc(tx.kategoriUtama)} &bull; ${E.esc(sourceLabel(tx.sumber))} &bull; ${E.esc(tx.tanggal)}</div>
                </div>
                <div class="tx-row-right">
                  <div class="tnum tx-amt">${E.formatRp(tx.totalBayar)}</div>
                  ${badgeStatus(tx.statusPembayaran)}
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>`;
  }

  function renderTagihan(ctx) {
    const snap = E.getSnapshot();
    const scopedStudents = E.getScopedStudents();
    const scopedStudentIds = new Set(scopedStudents.map((s) => s.id));
    const q = ui.tagihanSearch.trim().toLowerCase();

    const bills = snap.state.tagihanSiswa.filter((b) => {
      if (!scopedStudentIds.has(b.studentId)) return false;
      if (b.kategori !== ui.tagihanTab) return false;
      if (snap.activeAcademicYearFilter !== 'ALL' && b.academicYearId !== snap.activeAcademicYearFilter) return false;
      if (ui.tagihanStatus !== 'ALL' && b.status !== ui.tagihanStatus) return false;
      const stu = snap.state.studentProfiles.find((s) => s.id === b.studentId);
      if (!stu) return false;
      if (ui.tagihanClass !== 'ALL' && stu.classId !== ui.tagihanClass) return false;
      if (q && !(stu.fullName.toLowerCase().includes(q) || stu.nis.includes(q) || b.labelTagihan.toLowerCase().includes(q))) return false;
      return true;
    });

    const sumNetto = bills.reduce((s, b) => s + b.nominalNetto, 0);
    const sumBayar = bills.reduce((s, b) => s + b.nominalTerbayar, 0);
    const sumSisa = bills.reduce((s, b) => s + b.sisaTagihan, 0);
    const rekapKelas = E.getRekapKelas();

    return `
      ${renderBannerGuard(ctx.themeMode)}
      <div class="page-head-row">
        <div>
          <h2 class="page-h2">Tagihan DSPT, SPP &amp; Tunggakan</h2>
          <p class="page-sub">Pengelolaan item DSPT dan SPP/tunggakan terdahulu secara terpisah tanpa pencampuran saldo.</p>
        </div>
        <div class="btn-group">
          ${E.can('edit_tagihan') ? `<button class="btn-primary btn-sm" data-action="open-add-tagihan">+ Tambah Tagihan</button>` : ''}
          ${E.can('export_excel') ? `<button class="btn-outline btn-sm" data-action="export-tagihan">Export Excel</button>` : ''}
        </div>
      </div>

      <div class="seg-tabs">
        <button class="seg-btn ${ui.tagihanTab === 'DSPT' ? 'active' : ''}" data-action="tab-tagihan" data-val="DSPT">DSPT (Sumbangan Pengembangan)</button>
        <button class="seg-btn ${ui.tagihanTab === 'SPP' ? 'active' : ''}" data-action="tab-tagihan" data-val="SPP">SPP &amp; Tunggakan Terdahulu</button>
        <button class="seg-btn ${ui.tagihanTab === 'DAFTAR_ULANG' ? 'active' : ''}" data-action="tab-tagihan" data-val="DAFTAR_ULANG">Tagihan Daftar Ulang</button>
      </div>

      <div class="kpi-grid-3">
        <div class="kpi-card"><span class="kpi-title">Total Tagihan (${ui.tagihanTab})</span><div class="kpi-val tnum">${E.formatRp(sumNetto)}</div></div>
        <div class="kpi-card"><span class="kpi-title">Sudah Terbayar</span><div class="kpi-val tnum txt-ok">${E.formatRp(sumBayar)}</div></div>
        <div class="kpi-card"><span class="kpi-title">Sisa Tunggakan</span><div class="kpi-val tnum txt-err">${E.formatRp(sumSisa)}</div></div>
      </div>

      <div class="card">
        <div class="filter-bar">
          <input type="search" class="inp" placeholder="Cari nama siswa / NIS / nama tagihan..." value="${E.esc(ui.tagihanSearch)}" data-input="tagihan-search" />
          <select class="inp" data-change="tagihan-class">
            <option value="ALL">Semua Kelas</option>
            ${E.getScopedClasses().map((c) => `<option value="${c.id}" ${ui.tagihanClass === c.id ? 'selected' : ''}>${E.esc(c.name)}</option>`).join('')}
          </select>
          <select class="inp" data-change="tagihan-status">
            <option value="ALL" ${ui.tagihanStatus === 'ALL' ? 'selected' : ''}>Semua Status</option>
            <option value="belum_lunas" ${ui.tagihanStatus === 'belum_lunas' ? 'selected' : ''}>Belum Lunas</option>
            <option value="sebagian" ${ui.tagihanStatus === 'sebagian' ? 'selected' : ''}>Sebagian</option>
            <option value="lunas" ${ui.tagihanStatus === 'lunas' ? 'selected' : ''}>Lunas</option>
          </select>
        </div>

        <div class="tbl-scroll">
          <table class="data-tbl">
            <thead>
              <tr>
                <th>Siswa &amp; NIS</th>
                <th>Kelas</th>
                <th>Item Tagihan (${ui.tagihanTab})</th>
                <th>TP</th>
                <th class="num">Netto</th>
                <th class="num">Terbayar</th>
                <th class="num">Sisa</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${bills.map((b) => {
                const stu = snap.state.studentProfiles.find((s) => s.id === b.studentId);
                return `
                  <tr>
                    <td><strong>${E.esc(stu.fullName)}</strong><div class="small muted tnum">NIS ${E.esc(stu.nis)}</div></td>
                    <td>${E.esc(stu.className)}</td>
                    <td>${E.esc(b.labelTagihan)} ${b.jenisSub === 'TUNGGAKAN_LALU' ? '<span class="badge b-err">Tunggakan Lalu</span>' : ''}</td>
                    <td class="tnum">${E.esc(b.tahunAjaran)}</td>
                    <td class="num tnum">${E.formatRp(b.nominalNetto)}</td>
                    <td class="num tnum txt-ok">${E.formatRp(b.nominalTerbayar)}</td>
                    <td class="num tnum txt-err"><strong>${E.formatRp(b.sisaTagihan)}</strong></td>
                    <td>${badgeStatus(b.status)}</td>
                    <td><button class="btn-outline btn-xs" data-action="view-student" data-id="${stu.id}">Detail</button></td>
                  </tr>`;
              }).join('') || `<tr><td colspan="9" class="empty-td">Tidak ada data tagihan sesuai filter.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>

      ${E.getActiveRole ? '' : ''}
      <div class="card">
        <div class="card-head"><strong>Rekap Tunggakan per Kelas</strong></div>
        <div class="tbl-scroll">
          <table class="data-tbl">
            <thead>
              <tr><th>Kelas</th><th>Wali Kelas</th><th class="num">Siswa</th><th class="num">Sisa DSPT</th><th class="num">Sisa SPP</th><th class="num">Sisa Daftar Ulang</th></tr>
            </thead>
            <tbody>
              ${rekapKelas.filter((rk) => E.getScopedClasses().some((sc) => sc.id === rk.classObj.id)).map((rk) => `
                <tr>
                  <td><strong>${E.esc(rk.classObj.name)}</strong></td>
                  <td>${E.esc(rk.waliName)}</td>
                  <td class="num tnum">${rk.jumlahSiswa}</td>
                  <td class="num tnum">${E.formatRp(rk.dsptSisa)}</td>
                  <td class="num tnum">${E.formatRp(rk.sppSisa)}</td>
                  <td class="num tnum">${E.formatRp(rk.duSisa)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>`;
  }

  function renderDetailSiswa(ctx) {
    const snap = E.getSnapshot();
    const scopedStudents = E.getScopedStudents();
    const currentId = scopedStudents.some((s) => s.id === snap.selectedStudentDetailId)
      ? snap.selectedStudentDetailId
      : (scopedStudents[0] ? scopedStudents[0].id : null);

    if (!currentId) return `<div class="card">Tidak ada siswa yang dapat diakses oleh role Anda.</div>`;
    const detail = E.getStudentSummary(currentId);
    const s = detail.student;

    const renderGroupCard = (title, items, badgeClass) => `
      <div class="card">
        <div class="card-head">
          <strong>${title}</strong>
          <span class="badge ${badgeClass}">${items.length} item</span>
        </div>
        ${items.map((b) => `
          <div class="bill-mini-row">
            <div>
              <strong>${E.esc(b.labelTagihan)}</strong>
              <div class="small muted">TP ${E.esc(b.tahunAjaran)} &bull; Terbayar: <span class="tnum">${E.formatRp(b.nominalTerbayar)}</span>${b.nominalDiskon ? ` &bull; Diskon: ${E.formatRp(b.nominalDiskon)}` : ''}</div>
            </div>
            <div class="bill-mini-right">
              <div class="tnum">Sisa: <strong class="${b.sisaTagihan > 0 ? 'txt-err' : 'txt-ok'}">${E.formatRp(b.sisaTagihan)}</strong></div>
              ${badgeStatus(b.status)}
            </div>
          </div>
        `).join('') || `<p class="muted small">Tidak ada item pada kategori ini.</p>`}
      </div>`;

    return `
      ${renderBannerGuard(ctx.themeMode)}
      <div class="page-head-row">
        <div>
          <h2 class="page-h2">Detail Siswa &amp; Tagihan</h2>
          <p class="page-sub">Terhubung langsung ke tabel <code>student_profiles</code>, <code>classes</code>, dan <code>parent_links</code> MandaApp.</p>
        </div>
        <select class="inp" data-change="select-detail-student" aria-label="Pilih Siswa">
          ${scopedStudents.map((st) => `<option value="${st.id}" ${st.id === s.id ? 'selected' : ''}>${E.esc(st.fullName)} (${E.esc(st.className)} - ${st.nis})</option>`).join('')}
        </select>
      </div>

      <div class="card profile-banner">
        <div class="profile-id">
          <div class="avatar-circle">${E.esc(s.fullName.slice(0, 2).toUpperCase())}</div>
          <div>
            <h3 class="stu-name">${E.esc(s.fullName)}</h3>
            <div class="muted small">NIS <span class="tnum">${E.esc(s.nis)}</span> &bull; NISN <span class="tnum">${E.esc(s.nisn)}</span> &bull; Kelas <strong>${E.esc(s.className)}</strong></div>
            <div class="muted small">Wali Kelas: <strong>${E.esc(detail.waliKelas ? detail.waliKelas.name : '-')}</strong> &bull; Wali Murid: <strong>${E.esc(detail.parentLink ? `${detail.parentLink.parentName} (${detail.parentLink.phone})` : s.parentName)}</strong></div>
          </div>
        </div>
        <div class="profile-totals">
          <div><span class="muted small">Total Sisa Tagihan</span><div class="kpi-val tnum txt-err">${E.formatRp(detail.totalSisa)}</div></div>
          ${detail.pendingNominal > 0 ? `<div class="badge b-warn">Pending Verifikasi: ${E.formatRp(detail.pendingNominal)}</div>` : ''}
          <div class="btn-group">
            ${E.can('use_kasir') ? `<button class="btn-primary btn-sm" data-action="go-kasir-stu" data-id="${s.id}">Bayar di Kasir</button>` : ''}
            ${E.can('use_wali_payment') ? `<button class="btn-primary btn-sm" data-action="go-wali-stu" data-id="${s.id}">Catat via Wali Kelas</button>` : ''}
            ${E.can('use_portal_ortu') ? `<button class="btn-outline btn-sm" data-nav="portal_ortu">Bayar di Portal Ortu</button>` : ''}
          </div>
        </div>
      </div>

      <div class="kpi-grid-3">
        ${renderGroupCard('A. Tagihan DSPT', detail.dsptBills, 'b-info')}
        ${renderGroupCard('B. Tagihan SPP & Tunggakan', detail.sppBills, 'b-warn')}
        ${renderGroupCard('C. Daftar Ulang', detail.duBills, 'b-ok')}
      </div>

      <div class="card">
        <div class="card-head"><strong>Riwayat Pembayaran Siswa Ini (Semua Jalur)</strong></div>
        <div class="tbl-scroll">
          <table class="data-tbl">
            <thead><tr><th>No. Transaksi</th><th>Tanggal</th><th>Item</th><th>Jalur &amp; Petugas</th><th class="num">Nominal</th><th>Status</th><th>Kuitansi</th></tr></thead>
            <tbody>
              ${detail.transactions.map((t) => `
                <tr>
                  <td class="tnum"><strong>${E.esc(t.nomorTransaksi)}</strong></td>
                  <td class="tnum">${E.esc(t.tanggal)}</td>
                  <td>${E.esc(t.kategoriUtama)}</td>
                  <td>${E.esc(sourceLabel(t.sumber))} &bull; <span class="small muted">${E.esc(t.petugasNama)}</span></td>
                  <td class="num tnum"><strong>${E.formatRp(t.totalBayar)}</strong></td>
                  <td>${badgeStatus(t.statusPembayaran)}</td>
                  <td>${t.kuitansiUnlocked ? `<button class="btn-outline btn-xs" data-action="open-kuitansi" data-id="${t.id}">Kuitansi</button>` : '<span class="small muted">Terkunci</span>'}</td>
                </tr>
              `).join('') || `<tr><td colspan="7" class="empty-td">Belum ada riwayat transaksi.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>`;
  }

  function renderKasir(ctx) {
    if (!E.can('use_kasir')) {
      return `<div class="card alert-err">Akses ditolak: Halaman <strong>Kasir Daftar Ulang</strong> hanya untuk Petugas Kasir atau Bendahara Komite.</div>`;
    }
    const snap = E.getSnapshot();
    const students = snap.state.studentProfiles;
    const q = ui.kasirSearch.trim().toLowerCase();
    const matched = students.filter((s) => !q || s.fullName.toLowerCase().includes(q) || s.nis.includes(q) || s.className.toLowerCase().includes(q));
    const sel = students.find((s) => s.id === ui.kasirStudentId) || matched[0] || students[0];
    const summary = E.getStudentSummary(sel.id);
    const openBills = summary.bills.filter((b) => b.sisaTagihan > 0);
    const allowDisc = E.can('give_discount');
    const maxDiscPct = E.can('max_discount_pct');

    let draftBruto = 0;
    let draftDiskon = 0;
    openBills.forEach((b) => {
      const inp = ui.kasirInputs[b.id] || {};
      draftBruto += Number(inp.nominal) || 0;
      draftDiskon += Number(inp.diskon) || 0;
    });

    const todayKasir = snap.state.transaksi.filter((t) => t.sumber === 'kasir').slice(0, 5);

    return `
      <div class="page-head-row">
        <div>
          <h2 class="page-h2">Kasir Daftar Ulang, DSPT &amp; SPP</h2>
          <p class="page-sub">Pencarian siswa cepat, input pembayaran terklasifikasi, diskon berwenang (maks ${maxDiscPct}%), dan cetak kuitansi seketika.</p>
        </div>
      </div>

      <div class="kasir-grid">
        <div class="card">
          <div class="card-head"><strong>1. Cari Siswa (Nama / NIS / Kelas)</strong></div>
          <input type="search" class="inp" placeholder="Ketik NIS atau nama siswa..." value="${E.esc(ui.kasirSearch)}" data-input="kasir-search" />
          <div class="stu-chip-list">
            ${matched.slice(0, 6).map((s) => `
              <button class="stu-chip ${s.id === sel.id ? 'active' : ''}" data-action="kasir-pick" data-id="${s.id}">
                <strong>${E.esc(s.fullName)}</strong>
                <span>${E.esc(s.className)} &bull; NIS ${E.esc(s.nis)}</span>
              </button>
            `).join('')}
          </div>

          <div class="kasir-student-box">
            <div>
              <div class="small muted">Siswa Terpilih</div>
              <strong>${E.esc(sel.fullName)}</strong> (${E.esc(sel.className)} &bull; NIS ${E.esc(sel.nis)})
            </div>
            <button class="btn-outline btn-xs" data-action="view-student" data-id="${sel.id}">Lihat Profil Lengkap</button>
          </div>

          <div class="card-head" style="margin-top:14px;"><strong>2. Rincian Tagihan Terklasifikasi</strong></div>
          ${openBills.length ? openBills.map((b) => {
            const cur = ui.kasirInputs[b.id] || { nominal: '', diskon: '' };
            const curPay = Number(cur.nominal) || 0;
            const curDisc = Number(cur.diskon) || 0;
            const afterRem = Math.max(0, b.sisaTagihan - curPay - curDisc);
            return `
              <div class="kasir-bill-item">
                <div class="kasir-bill-top">
                  <div>
                    <span class="badge ${b.kategori === 'DSPT' ? 'b-info' : b.kategori === 'SPP' ? 'b-warn' : 'b-ok'}">${E.esc(b.kategori)}</span>
                    <strong>${E.esc(b.labelTagihan)}</strong>
                  </div>
                  <div class="tnum small">Sisa: <strong class="txt-err">${E.formatRp(b.sisaTagihan)}</strong> &rarr; Sisa Akhir: <strong class="txt-ok">${E.formatRp(afterRem)}</strong></div>
                </div>
                <div class="kasir-bill-inputs">
                  <div>
                    <label class="lbl-xs">Nominal Bayar (Rp)</label>
                    <div class="inp-fill-row">
                      <input type="number" class="inp" min="0" max="${b.sisaTagihan}" placeholder="0" value="${E.esc(cur.nominal)}" data-kasir-nom="${b.id}" />
                      <button type="button" class="btn-outline btn-xs" data-action="kasir-lunas" data-id="${b.id}" data-max="${b.sisaTagihan}">Lunas</button>
                    </div>
                  </div>
                  <div>
                    <label class="lbl-xs">Diskon ${allowDisc ? `(Maks ${maxDiscPct}%)` : '(Terkunci)'}</label>
                    <input type="number" class="inp" min="0" max="${Math.floor(b.sisaTagihan * maxDiscPct / 100)}" placeholder="0" value="${E.esc(cur.diskon)}" ${allowDisc ? '' : 'disabled'} data-kasir-disc="${b.id}" />
                  </div>
                </div>
              </div>`;
          }).join('') : `<div class="alert alert-ok">Seluruh tagihan siswa ini sudah <strong>LUNAS</strong>.</div>`}
        </div>

        <div class="card kasir-checkout">
          <div class="card-head"><strong>3. Ringkasan &amp; Pembayaran</strong></div>
          <div class="sum-line"><span>Total Pembayaran Tagihan</span><strong class="tnum" id="kasirSumBruto">${E.formatRp(draftBruto)}</strong></div>
          <div class="sum-line"><span>Potongan / Diskon</span><strong class="tnum txt-warn" id="kasirSumDisc">- ${E.formatRp(draftDiskon)}</strong></div>
          <div class="sum-line sum-total"><span>Total Uang Diterima Kasir</span><strong class="tnum txt-ok" id="kasirSumNet">${E.formatRp(draftBruto)}</strong></div>
          <div class="small muted" style="margin-bottom:10px;">Catatan: Nilai bayar di atas langsung mengurangi sisa tagihan setelah dikurangi diskon item.</div>

          <label class="lbl-xs">Metode Pembayaran</label>
          <div class="seg-tabs" style="margin-bottom:10px;">
            ${['Tunai', 'QRIS', 'Transfer'].map((m) => `<button type="button" class="seg-btn ${ui.kasirMetode === m ? 'active' : ''}" data-action="kasir-metode" data-val="${m}">${m}</button>`).join('')}
          </div>

          <div id="kasirAlasanWrap" style="display:${draftDiskon > 0 ? 'block' : 'none'};margin-bottom:10px;">
            <label class="lbl-xs">Alasan Diskon / Keringanan (Tercatat di Audit Log)</label>
            <input type="text" class="inp" placeholder="Contoh: Keringanan Yatim / Prestasi KSM" value="${E.esc(ui.kasirAlasanDiskon)}" data-input="kasir-alasan" />
          </div>

          <button class="btn-primary btn-block" id="btnKasirSubmit" style="margin-top:12px;" data-action="kasir-submit" data-stu="${sel.id}">
            Simpan Transaksi &amp; Terbitkan Kuitansi
          </button>

          <hr class="sep" />
          <div class="card-head"><strong>Transaksi Kasir Terbaru</strong></div>
          ${todayKasir.map((t) => `
            <div class="tx-row-item" data-action="open-kuitansi" data-id="${t.id}" role="button">
              <div class="tx-row-main">
                <div class="tx-row-title">${E.esc(t.studentName)}</div>
                <div class="tx-row-sub">${E.esc(t.nomorTransaksi)} &bull; ${E.esc(t.kategoriUtama)}</div>
              </div>
              <div class="tx-row-right">
                <div class="tnum tx-amt">${E.formatRp(t.totalBayar)}</div>
                <span class="small txt-ok">Cetak &rarr;</span>
              </div>
            </div>
          `).join('')}
        </div>
      </div>`;
  }

  function renderWaliForm(ctx) {
    if (!E.can('use_wali_payment')) {
      return `<div class="card alert-err">Hanya Wali Kelas (atau Bendahara Komite untuk simulasi kelas) yang dapat mengakses Form Penerimaan Wali Kelas.</div>`;
    }
    const snap = E.getSnapshot();
    const wSum = E.getWaliKelasSummary();
    const students = wSum.students;
    const stu = students.find((s) => s.id === ui.waliStudentId) || students[0];
    const stuSummary = stu ? E.getStudentSummary(stu.id) : null;
    const openBills = stuSummary ? stuSummary.bills.filter((b) => b.sisaTagihan > 0) : [];
    const selectedBill = openBills.find((b) => b.id === ui.waliBillId) || openBills[0] || null;

    return `
      ${renderBannerGuard(ctx.themeMode)}
      <div class="page-head-row">
        <div>
          <h2 class="page-h2">Form Penerimaan Melalui Wali Kelas</h2>
          <p class="page-sub">Kelas Perwalian: <strong>${wSum.classes.map((c) => E.esc(c.name)).join(', ')}</strong> &bull; Pembayaran siswa langsung diakui SAH &amp; masuk daftar Belum Disetor.</p>
        </div>
        ${snap.activeRoleId === 'bendahara_komite' ? `
          <select class="inp-sm" data-change="switch-wali-emp">
            ${snap.state.employees.filter((e) => e.id.startsWith('emp-wali')).map((e) => `<option value="${e.id}" ${e.id === snap.activeWaliEmployeeId ? 'selected' : ''}>Simulasi: ${E.esc(e.name)}</option>`).join('')}
          </select>` : ''}
      </div>

      <div class="kpi-grid-3">
        <div class="kpi-card"><span class="kpi-title">Total Diterima Wali Kelas</span><div class="kpi-val tnum">${E.formatRp(wSum.totalDiterima)}</div></div>
        <div class="kpi-card kpi-warn"><span class="kpi-title">Kas Belum Disetor ke Bendahara</span><div class="kpi-val tnum txt-warn">${E.formatRp(wSum.totalBelumDisetor)}</div><div class="kpi-meta">${wSum.belumDisetorTx.length} transaksi siap setor</div></div>
        <div class="kpi-card"><span class="kpi-title">Sudah Dikonfirmasi Bendahara</span><div class="kpi-val tnum txt-ok">${E.formatRp(wSum.totalSudahDisetor)}</div></div>
      </div>

      <div class="card">
        <div class="form-grid-2">
          <div>
            <label class="lbl-xs">1. Pilih Siswa di Kelas Anda</label>
            <select class="inp" data-change="wali-pick-stu">
              ${students.map((st) => `<option value="${st.id}" ${stu && st.id === stu.id ? 'selected' : ''}>${E.esc(st.fullName)} (NIS ${st.nis})</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="lbl-xs">2. Pilih Jenis Tagihan Siswa</label>
            <select class="inp" data-change="wali-pick-bill">
              ${openBills.map((b) => `<option value="${b.id}" ${selectedBill && b.id === selectedBill.id ? 'selected' : ''}>[${b.kategori}] ${E.esc(b.labelTagihan)} — Sisa ${E.formatRp(b.sisaTagihan)}</option>`).join('') || '<option value="">Semua tagihan siswa sudah lunas</option>'}
            </select>
          </div>
          <div>
            <label class="lbl-xs">3. Nominal Diterima (Boleh Bertahap / Cicil)</label>
            <div class="inp-fill-row">
              <input type="number" class="inp" placeholder="Masukkan nominal (Rp)" value="${E.esc(ui.waliNominal)}" max="${selectedBill ? selectedBill.sisaTagihan : 0}" data-input="wali-nominal" />
              ${selectedBill ? `<button type="button" class="btn-outline btn-xs" data-action="wali-fill-max" data-val="${selectedBill.sisaTagihan}">Penuh (${E.formatRp(selectedBill.sisaTagihan)})</button>` : ''}
            </div>
            ${selectedBill ? `<div class="small muted" style="margin-top:4px;">Sisa setelah dicatat: <strong class="tnum">${E.formatRp(Math.max(0, selectedBill.sisaTagihan - (Number(ui.waliNominal) || 0)))}</strong></div>` : ''}
          </div>
          <div>
            <label class="lbl-xs">4. Catatan Penerimaan (Opsional)</label>
            <input type="text" class="inp" placeholder="Misal: Diterima tunai pagi hari dari siswa" value="${E.esc(ui.waliCatatan)}" data-input="wali-catatan" />
          </div>
        </div>
        <div class="alert alert-info" style="margin-top:12px;">
          <strong>Jaminan Sistem:</strong> Setelah disimpan, sisa tagihan siswa <strong>langsung berkurang</strong> dan bukti penerimaan siap dibagikan ke orang tua tanpa menunggu Bendahara menerima setoran fisik.
        </div>
        <div class="btn-group" style="margin-top:10px;">
          <button class="btn-primary" data-action="wali-submit" ${!selectedBill ? 'disabled' : ''}>Catat Penerimaan &amp; Terbitkan Bukti</button>
          <button class="btn-outline" data-nav="wali_setor">Lanjut ke Halaman Penyetoran (${wSum.belumDisetorTx.length}) &rarr;</button>
        </div>
      </div>`;
  }

  function renderWaliRiwayat(ctx) {
    const wSum = E.getWaliKelasSummary();
    return `
      ${renderBannerGuard(ctx.themeMode)}
      <div class="page-head-row">
        <div>
          <h2 class="page-h2">Riwayat Penerimaan Wali Kelas</h2>
          <p class="page-sub">Memisahkan secara tegas <strong>Status Pembayaran Siswa</strong> vs <strong>Status Penyetoran ke Bendahara</strong>.</p>
        </div>
        ${E.can('submit_setoran_wali') ? `<button class="btn-primary btn-sm" data-nav="wali_setor">Setor Uang ke Bendahara (${E.formatRp(wSum.totalBelumDisetor)})</button>` : ''}
      </div>
      <div class="kpi-grid-3">
        <div class="kpi-card"><span class="kpi-title">Total Uang Diterima dari Siswa</span><div class="kpi-val tnum">${E.formatRp(wSum.totalDiterima)}</div></div>
        <div class="kpi-card kpi-warn"><span class="kpi-title">Belum Disetor (Di Tangan Wali)</span><div class="kpi-val tnum txt-warn">${E.formatRp(wSum.totalBelumDisetor)}</div></div>
        <div class="kpi-card"><span class="kpi-title">Menunggu Konfirmasi / Sudah Disetor</span><div class="kpi-val tnum txt-ok">${E.formatRp(wSum.totalMenungguKonfirmasi + wSum.totalSudahDisetor)}</div></div>
      </div>
      <div class="card">
        <div class="tbl-scroll">
          <table class="data-tbl">
            <thead>
              <tr><th>No. Transaksi</th><th>Tanggal</th><th>Siswa</th><th>Item</th><th class="num">Nominal</th><th>Status Bayar Siswa</th><th>Status Setoran ke Bendahara</th><th>Bukti</th></tr>
            </thead>
            <tbody>
              ${wSum.transactions.map((t) => `
                <tr>
                  <td class="tnum"><strong>${E.esc(t.nomorTransaksi)}</strong></td>
                  <td class="tnum">${E.esc(t.tanggal)}</td>
                  <td><strong>${E.esc(t.studentName)}</strong></td>
                  <td>${E.esc(t.kategoriUtama)}</td>
                  <td class="num tnum"><strong>${E.formatRp(t.totalBayar)}</strong></td>
                  <td>${badgeStatus(t.statusPembayaran)}</td>
                  <td>${badgeStatus(t.custodyStatus)}</td>
                  <td><button class="btn-outline btn-xs" data-action="open-kuitansi" data-id="${t.id}">Bukti Terima</button></td>
                </tr>
              `).join('') || `<tr><td colspan="8" class="empty-td">Belum ada penerimaan melalui wali kelas ini.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>`;
  }

  function renderWaliSetor(ctx) {
    const snap = E.getSnapshot();
    const wSum = E.getWaliKelasSummary();
    const isBendahara = E.can('confirm_setoran_wali');
    const canSubmit = E.can('submit_setoran_wali');

    const eligibleIds = new Set(wSum.belumDisetorTx.map((t) => t.id));
    const picked = wSum.belumDisetorTx.filter((t) => ui.setorSelectedIds.includes(t.id));
    const totalPicked = picked.reduce((s, t) => s + t.totalBayar, 0);

    return `
      ${renderBannerGuard(ctx.themeMode)}
      <div class="page-head-row">
        <div>
          <h2 class="page-h2">Penyetoran Wali Kelas ke Bendahara</h2>
          <p class="page-sub">Pemindahan penguasaan uang dari Wali Kelas ke Bendahara — <strong>tidak pernah dihitung sebagai pemasukan baru</strong>.</p>
        </div>
      </div>

      ${canSubmit ? `
      <div class="card">
        <div class="card-head">
          <strong>Ajukan Setoran Uang (${E.esc(wSum.employee ? wSum.employee.name : '')})</strong>
          <button class="btn-outline btn-xs" data-action="setor-pick-all">Pilih Semua Belum Disetor</button>
        </div>
        ${wSum.belumDisetorTx.length ? `
          <div class="list-check">
            ${wSum.belumDisetorTx.map((t) => {
              const checked = ui.setorSelectedIds.includes(t.id);
              return `
                <label class="check-item">
                  <input type="checkbox" ${checked ? 'checked' : ''} data-toggle-setor="${t.id}" />
                  <span class="check-main"><strong>${E.esc(t.studentName)}</strong> &bull; ${E.esc(t.kategoriUtama)} <span class="small muted">(${E.esc(t.nomorTransaksi)}, ${E.esc(t.tanggal)})</span></span>
                  <strong class="tnum">${E.formatRp(t.totalBayar)}</strong>
                </label>`;
            }).join('')}
          </div>
          <div class="form-grid-3" style="margin-top:12px;">
            <div>
              <label class="lbl-xs">Metode Penyerahan</label>
              <select class="inp" data-change="setor-metode">
                <option value="Tunai" ${ui.setorMetode === 'Tunai' ? 'selected' : ''}>Tunai Langsung ke Bendahara</option>
                <option value="Transfer" ${ui.setorMetode === 'Transfer' ? 'selected' : ''}>Transfer ke Rekening Komite</option>
              </select>
            </div>
            <div>
              <label class="lbl-xs">Bukti / Catatan Serah Terima</label>
              <input type="text" class="inp" value="${E.esc(ui.setorBukti)}" data-input="setor-bukti" placeholder="Nama file bukti setor" />
            </div>
            <div>
              <label class="lbl-xs">Total Siap Disetor</label>
              <div class="total-box-lg tnum">${E.formatRp(totalPicked)}</div>
            </div>
          </div>
          <button class="btn-primary" style="margin-top:12px;" data-action="setor-submit" ${totalPicked <= 0 ? 'disabled' : ''}>Kirim Pengajuan Setoran (${picked.length} Transaksi)</button>
        ` : `<div class="alert alert-ok">Seluruh penerimaan Anda sudah diajukan atau dikonfirmasi oleh Bendahara.</div>`}
      </div>` : ''}

      <div class="card">
        <div class="card-head">
          <strong>Daftar Batch Setoran Wali Kelas ${isBendahara ? '(Antrean Konfirmasi Bendahara)' : ''}</strong>
          <span class="pill-note">Konfirmasi = Perpindahan Kas (Rp0 Tambahan Pendapatan)</span>
        </div>
        <div class="tbl-scroll">
          <table class="data-tbl">
            <thead>
              <tr><th>Kode Setor</th><th>Wali Kelas</th><th>Tanggal</th><th>Metode &amp; Bukti</th><th class="num">Total Nominal</th><th>Jml Nota</th><th>Status</th><th>Aksi Bendahara</th></tr>
            </thead>
            <tbody>
              ${snap.state.setoranWali.filter((b) => snap.activeRoleId !== 'wali_kelas' || b.waliKelasId === snap.activeWaliEmployeeId).map((b) => `
                <tr>
                  <td class="tnum"><strong>${E.esc(b.kodeSetoran)}</strong></td>
                  <td><strong>${E.esc(b.waliKelasNama)}</strong><div class="small muted">Kelas ${E.esc(b.className)}</div></td>
                  <td class="tnum">${E.esc(b.tanggalSetor)}</td>
                  <td>${E.esc(b.metodeSetor)}<div class="small muted">${E.esc(b.catatanWali || b.buktiUrl || '-')}</div></td>
                  <td class="num tnum"><strong>${E.formatRp(b.totalNominal)}</strong></td>
                  <td class="tnum">${b.transaksiIds.length} transaksi</td>
                  <td>${badgeStatus(b.status)} ${b.catatanBendahara ? `<div class="small muted">${E.esc(b.catatanBendahara)}</div>` : ''}</td>
                  <td>
                    ${isBendahara && b.status === 'menunggu_konfirmasi' ? `
                      <div class="btn-group">
                        <button class="btn-primary btn-xs" data-action="confirm-setoran" data-id="${b.id}">Konfirmasi Terima</button>
                        <button class="btn-danger btn-xs" data-action="reject-setoran" data-id="${b.id}">Tolak</button>
                      </div>` : `<span class="small muted">${b.penerimaNama ? 'Oleh ' + E.esc(b.penerimaNama) : '-'}</span>`}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>`;
  }

  function renderTransaksi(ctx) {
    const snap = E.getSnapshot();
    const scopedStudents = new Set(E.getScopedStudents().map((s) => s.id));
    const q = ui.txSearch.trim().toLowerCase();

    const rows = snap.state.transaksi.filter((t) => {
      if (!scopedStudents.has(t.studentId)) return false;
      if (snap.activeAcademicYearFilter !== 'ALL' && t.academicYearId !== snap.activeAcademicYearFilter) return false;
      if (snap.activePeriodFilter !== 'ALL' && !t.tanggal.startsWith(snap.activePeriodFilter)) return false;
      if (ui.txSumber !== 'ALL' && t.sumber !== ui.txSumber) return false;
      if (ui.txStatus !== 'ALL' && t.statusPembayaran !== ui.txStatus) return false;
      if (ui.txClass !== 'ALL' && t.classId !== ui.txClass) return false;
      if (ui.txKategori !== 'ALL' && !t.kategoriUtama.toUpperCase().includes(ui.txKategori)) return false;
      if (q && !(t.studentName.toLowerCase().includes(q) || t.nis.includes(q) || t.nomorTransaksi.toLowerCase().includes(q) || t.petugasNama.toLowerCase().includes(q))) return false;
      return true;
    });

    return `
      ${renderBannerGuard(ctx.themeMode)}
      <div class="page-head-row">
        <div>
          <h2 class="page-h2">Pembayaran Siswa (Buku Besar Transaksi Terpusat)</h2>
          <p class="page-sub">Seluruh transaksi dari Kasir, Wali Kelas, dan Portal Orang Tua terurut terbaru.</p>
        </div>
        ${E.can('export_excel') ? `<button class="btn-outline btn-sm" data-action="export-transaksi">Export Excel</button>` : ''}
      </div>
      <div class="card">
        <div class="filter-bar">
          <input type="search" class="inp" placeholder="Cari No.Tx / Siswa / NIS / Petugas..." value="${E.esc(ui.txSearch)}" data-input="tx-search" />
          <select class="inp" data-change="tx-sumber">
            <option value="ALL">Semua Sumber</option>
            <option value="wali_kelas" ${ui.txSumber === 'wali_kelas' ? 'selected' : ''}>Wali Kelas</option>
            <option value="kasir" ${ui.txSumber === 'kasir' ? 'selected' : ''}>Kasir</option>
            <option value="portal_ortu" ${ui.txSumber === 'portal_ortu' ? 'selected' : ''}>Portal Orang Tua</option>
          </select>
          <select class="inp" data-change="tx-status">
            <option value="ALL">Semua Status</option>
            <option value="sah" ${ui.txStatus === 'sah' ? 'selected' : ''}>Sah / Terverifikasi</option>
            <option value="menunggu_verifikasi" ${ui.txStatus === 'menunggu_verifikasi' ? 'selected' : ''}>Menunggu Verifikasi</option>
            <option value="ditolak" ${ui.txStatus === 'ditolak' ? 'selected' : ''}>Ditolak</option>
            <option value="dikoreksi" ${ui.txStatus === 'dikoreksi' ? 'selected' : ''}>Dikoreksi</option>
          </select>
        </div>
        <div class="tbl-scroll">
          <table class="data-tbl">
            <thead>
              <tr><th>No. Transaksi</th><th>Tanggal</th><th>Siswa &amp; Kelas</th><th>Pembayaran</th><th class="num">Nominal</th><th>Metode &amp; Sumber</th><th>Petugas</th><th>Status Bayar &amp; Setoran</th><th>Aksi</th></tr>
            </thead>
            <tbody>
              ${rows.map((t) => `
                <tr>
                  <td class="tnum"><strong>${E.esc(t.nomorTransaksi)}</strong></td>
                  <td class="tnum">${E.esc(t.tanggal)}</td>
                  <td><strong>${E.esc(t.studentName)}</strong><div class="small muted">${E.esc(t.className)} &bull; ${t.nis}</div></td>
                  <td>${E.esc(t.kategoriUtama)} ${t.totalDiskon ? `<div class="small txt-warn">Diskon ${E.formatRp(t.totalDiskon)}</div>` : ''}</td>
                  <td class="num tnum"><strong>${E.formatRp(t.totalBayar)}</strong></td>
                  <td><strong>${E.esc(t.metode)}</strong><div class="small muted">${E.esc(sourceLabel(t.sumber))}</div></td>
                  <td>${E.esc(t.petugasNama)}</td>
                  <td>${badgeStatus(t.statusPembayaran)} ${t.sumber === 'wali_kelas' ? `<div style="margin-top:4px;">${badgeStatus(t.custodyStatus)}</div>` : ''}</td>
                  <td>
                    <div class="btn-group">
                      ${t.kuitansiUnlocked ? `<button class="btn-outline btn-xs" data-action="open-kuitansi" data-id="${t.id}">Kuitansi</button>` : `<button class="btn-outline btn-xs" data-action="open-tx" data-id="${t.id}">Detail</button>`}
                      ${E.can('koreksi_transaksi') && t.statusPembayaran === 'sah' ? `<button class="btn-danger btn-xs" data-action="open-koreksi" data-id="${t.id}">Koreksi</button>` : ''}
                    </div>
                  </td>
                </tr>
              `).join('') || `<tr><td colspan="9" class="empty-td">Tidak ada transaksi sesuai filter.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>`;
  }

  function renderVerifikasiOrtu(ctx) {
    const snap = E.getSnapshot();
    const onlineList = snap.state.transaksi.filter((t) => t.sumber === 'portal_ortu');
    const pending = onlineList.filter((t) => t.statusPembayaran === 'menunggu_verifikasi');
    const processed = onlineList.filter((t) => t.statusPembayaran !== 'menunggu_verifikasi');
    const canVerify = E.can('verify_online');

    return `
      ${renderBannerGuard(ctx.themeMode)}
      <div class="page-head-row">
        <div>
          <h2 class="page-h2">Verifikasi Pembayaran Portal Orang Tua</h2>
          <p class="page-sub">Bukti unggahan orang tua <strong>belum melunasi tagihan</strong> sampai petugas memverifikasi dana masuk &amp; membuka kunci kuitansi.</p>
        </div>
        <span class="badge b-warn">${pending.length} Menunggu Pemeriksaan</span>
      </div>

      <div class="verify-grid">
        ${pending.map((t) => `
          <div class="card verify-card">
            <div class="card-head">
              <div>
                <strong>${E.esc(t.studentName)}</strong> <span class="muted">(${E.esc(t.className)})</span>
                <div class="small muted tnum">${E.esc(t.nomorTransaksi)} &bull; ${E.esc(t.tanggal)}</div>
              </div>
              <div class="tnum tx-amt-lg">${E.formatRp(t.totalBayar)}</div>
            </div>
            <div class="verify-proof-box">
              <div class="proof-thumb">
                <div class="proof-badge">${E.esc(t.metode)}</div>
                <div class="small">Bukti: <strong>${E.esc(t.onlineInfo ? t.onlineInfo.buktiNama : '-')}</strong></div>
                <div class="small muted">Pengirim: ${E.esc(t.onlineInfo ? t.onlineInfo.namaPengirim : '-')}</div>
              </div>
              <div class="verify-items">
                <div class="small muted">Rincian yang dibayar:</div>
                ${t.items.map((it) => `<div>&bull; ${E.esc(it.label)}: <strong class="tnum">${E.formatRp(it.nominal)}</strong></div>`).join('')}
              </div>
            </div>
            ${canVerify ? `
              <div class="btn-group" style="margin-top:12px;">
                <button class="btn-primary" data-action="approve-online" data-id="${t.id}">Verifikasi Sah &amp; Buka Kuitansi</button>
                <button class="btn-danger" data-action="reject-online" data-id="${t.id}">Tolak (+ Alasan)</button>
              </div>` : `<div class="small muted" style="margin-top:10px;">Menunggu pemeriksaan Petugas Komite.</div>`}
          </div>
        `).join('') || `<div class="card alert-ok">Tidak ada antrean bukti pembayaran Portal Orang Tua yang menunggu verifikasi.</div>`}
      </div>

      <div class="card" style="margin-top:14px;">
        <div class="card-head"><strong>Riwayat Bukti Portal Orang Tua Terproses</strong></div>
        <div class="tbl-scroll">
          <table class="data-tbl">
            <thead><tr><th>No. Tx</th><th>Siswa</th><th>Metode &amp; Bukti</th><th class="num">Nominal</th><th>Status</th><th>Keterangan / Verifikator</th></tr></thead>
            <tbody>
              ${processed.map((t) => `
                <tr>
                  <td class="tnum"><strong>${E.esc(t.nomorTransaksi)}</strong></td>
                  <td>${E.esc(t.studentName)}</td>
                  <td>${E.esc(t.metode)} (${E.esc(t.onlineInfo ? t.onlineInfo.buktiNama : '-')})</td>
                  <td class="num tnum">${E.formatRp(t.totalBayar)}</td>
                  <td>${badgeStatus(t.statusPembayaran)}</td>
                  <td class="small">${t.statusPembayaran === 'ditolak' ? `<span class="txt-err">${E.esc(t.onlineInfo.alasanPenolakan)}</span>` : `Terverifikasi oleh ${E.esc(t.petugasNama)} (${E.esc(t.kuitansiNomor || '')})`}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>`;
  }

  function renderArusKas(ctx) {
    if (!E.can('view_arus_kas')) {
      return `<div class="card alert-err">Akses ditolak: Rincian <strong>Arus Kas Komite</strong> tidak dibuka untuk role Anda.</div>`;
    }
    const snap = E.getSnapshot();
    const m = snap.metrics;
    const canEdit = E.can('edit_arus_kas');
    const entries = [...snap.state.arusKas].reverse().filter((a) => ui.arusKategori === 'ALL' || a.kategoriArus === ui.arusKategori);

    return `
      ${renderBannerGuard(ctx.themeMode)}
      <div class="page-head-row">
        <div>
          <h2 class="page-h2">Detail Arus Kas &amp; Pengeluaran SNP</h2>
          <p class="page-sub">Konsistensi mutlak: Penyetoran Wali Kelas tampil sebagai <strong>Perpindahan Kas (Rp0 Pendapatan Baru)</strong>.</p>
        </div>
        ${canEdit ? `
          <div class="btn-group">
            <button class="btn-primary btn-sm" data-action="open-kas-keluar">+ Catat Kas Keluar (SNP)</button>
            <button class="btn-outline btn-sm" data-action="open-pemasukan-manual">+ Pemasukan Manual</button>
          </div>` : ''}
      </div>

      <div class="kpi-grid-4">
        <div class="kpi-card"><span class="kpi-title">Saldo Awal Periode</span><div class="kpi-val tnum">${E.formatRp(m.saldoAwal)}</div></div>
        <div class="kpi-card"><span class="kpi-title">Total Pemasukan Riil</span><div class="kpi-val tnum txt-ok">+ ${E.formatRp(m.totalPemasukan)}</div></div>
        <div class="kpi-card"><span class="kpi-title">Total Pengeluaran SNP &amp; Koreksi</span><div class="kpi-val tnum txt-err">- ${E.formatRp(m.totalPengeluaran + m.totalKoreksiOut)}</div></div>
        <div class="kpi-card kpi-hero"><span class="kpi-title">Saldo Akhir Terpadu</span><div class="kpi-val tnum">${E.formatRp(m.saldoKasTotal)}</div><div class="kpi-meta">Bendahara ${E.formatRp(m.kasBendahara)} &bull; Wali ${E.formatRp(m.kasWaliTotal)}</div></div>
      </div>

      <div class="card">
        <div class="filter-bar">
          <select class="inp" data-change="arus-kat">
            <option value="ALL">Semua Kategori Arus Kas</option>
            <option value="DSPT" ${ui.arusKategori === 'DSPT' ? 'selected' : ''}>Penerimaan DSPT</option>
            <option value="SPP" ${ui.arusKategori === 'SPP' ? 'selected' : ''}>Penerimaan SPP</option>
            <option value="DAFTAR_ULANG" ${ui.arusKategori === 'DAFTAR_ULANG' ? 'selected' : ''}>Daftar Ulang</option>
            <option value="PENGELUARAN_SNP" ${ui.arusKategori === 'PENGELUARAN_SNP' ? 'selected' : ''}>Pengeluaran SNP (Kas Keluar)</option>
            <option value="PENYETORAN_WALI" ${ui.arusKategori === 'PENYETORAN_WALI' ? 'selected' : ''}>Perpindahan Kas Setoran Wali Kelas</option>
            <option value="PEMASUKAN_MANUAL" ${ui.arusKategori === 'PEMASUKAN_MANUAL' ? 'selected' : ''}>Pemasukan Manual</option>
          </select>
        </div>
        <div class="tbl-scroll">
          <table class="data-tbl">
            <thead><tr><th>No. Jurnal</th><th>Tanggal</th><th>Jenis &amp; Kategori</th><th>Akun Kas</th><th>Uraian Transaksi</th><th class="num">Nominal</th></tr></thead>
            <tbody>
              ${entries.map((a) => `
                <tr>
                  <td class="tnum"><strong>${E.esc(a.nomorJurnal)}</strong></td>
                  <td class="tnum">${E.esc(a.tanggal)}</td>
                  <td>
                    ${a.jenisMutasi === 'perpindahan_kas'
                      ? '<span class="badge b-info">Perpindahan Kas (Non-Pendapatan)</span>'
                      : a.jenisMutasi === 'pengeluaran'
                      ? `<span class="badge b-err">Kas Keluar (${E.esc(a.snpKode || 'SNP')})</span>`
                      : a.jenisMutasi === 'koreksi'
                      ? '<span class="badge b-muted">Koreksi Reversal</span>'
                      : `<span class="badge b-ok">Masuk (${E.esc(a.kategoriArus)})</span>`}
                  </td>
                  <td>${a.akunKas === 'kas_wali_kelas' ? 'Kas Wali Kelas' : a.akunKas === 'bank_komite' ? 'Bank/QRIS Komite' : 'Tunai Bendahara'}</td>
                  <td>${E.esc(a.keterangan)} <div class="small muted">Oleh: ${E.esc(a.dibuatOleh)}</div></td>
                  <td class="num tnum">
                    ${a.jenisMutasi === 'perpindahan_kas'
                      ? `<span class="muted"><strong>(${E.formatRp(a.nominal)})</strong> <small>Net Rp0</small></span>`
                      : `<strong class="${a.arah === 'masuk' ? 'txt-ok' : 'txt-err'}">${a.arah === 'masuk' ? '+' : '-'} ${E.formatRp(a.nominal)}</strong>`}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>`;
  }

  function renderLaporan(ctx) {
    if (!E.can('view_laporan')) {
      return `<div class="card alert-err">Laporan &amp; BKU hanya tersedia bagi Bendahara Komite, Kepala Madrasah, dan Rekap Kelas bagi Wali Kelas.</div>`;
    }
    const snap = E.getSnapshot();
    const isWaliOnly = snap.activeRoleId === 'wali_kelas';
    const bku = E.getBkuLedger();
    const m = snap.metrics;
    const rekapKelas = E.getRekapKelas();
    const rekapSnp = E.getRekapSnp();

    if (isWaliOnly) ui.laporanTab = 'REKAP_WALI';

    return `
      ${renderBannerGuard(ctx.themeMode)}
      <div class="page-head-row">
        <div>
          <h2 class="page-h2">Laporan Keuangan &amp; BKU (Buku Kas Umum)</h2>
          <p class="page-sub">Sumber data langsung dari Buku Besar Transaksi &amp; Arus Kas — 100% rekonsiliasi saldo akhir <strong>${E.formatRp(m.saldoKasTotal)}</strong>.</p>
        </div>
        <div class="btn-group">
          <button class="btn-outline btn-sm" data-action="print-page">Cetak Laporan</button>
          ${E.can('export_excel') ? `<button class="btn-primary btn-sm" data-action="export-bku">Export Excel BKU</button>` : ''}
        </div>
      </div>

      ${!isWaliOnly ? `
        <div class="seg-tabs">
          <button class="seg-btn ${ui.laporanTab === 'BKU' ? 'active' : ''}" data-action="tab-lap" data-val="BKU">Buku Kas Umum (BKU)</button>
          <button class="seg-btn ${ui.laporanTab === 'REKAP_KELAS' ? 'active' : ''}" data-action="tab-lap" data-val="REKAP_KELAS">Rekap DSPT &amp; SPP per Kelas</button>
          <button class="seg-btn ${ui.laporanTab === 'REKAP_WALI' ? 'active' : ''}" data-action="tab-lap" data-val="REKAP_WALI">Rekap Penerimaan &amp; Setoran Wali Kelas</button>
          <button class="seg-btn ${ui.laporanTab === 'REKAP_SNP' ? 'active' : ''}" data-action="tab-lap" data-val="REKAP_SNP">Rekap Pengeluaran 8 SNP</button>
        </div>` : ''}

      <div class="card">
        ${ui.laporanTab === 'BKU' ? `
          <div class="card-head"><strong>Buku Kas Umum (BKU) Kronologis — MAN 2 Lombok Timur</strong><span class="badge b-ok">Saldo Akhir Cocok: ${E.formatRp(bku.length ? bku[bku.length - 1].saldoBerjalan : m.saldoAwal)}</span></div>
          <div class="tbl-scroll">
            <table class="data-tbl">
              <thead><tr><th>Tanggal</th><th>No. Bukti</th><th>Uraian / Keterangan</th><th class="num">Debit (Masuk)</th><th class="num">Kredit (Keluar)</th><th class="num">Saldo Berjalan</th></tr></thead>
              <tbody>
                <tr><td><em>Saldo Awal</em></td><td>-</td><td>Saldo Awal Periode Berjalan</td><td class="num tnum">-</td><td class="num tnum">-</td><td class="num tnum"><strong>${E.formatRp(m.saldoAwal)}</strong></td></tr>
                ${bku.map((r) => `
                  <tr class="${r.jenisMutasi === 'perpindahan_kas' ? 'row-transfer' : ''}">
                    <td class="tnum">${E.esc(r.tanggal)}</td>
                    <td class="tnum">${E.esc(r.nomorJurnal)}</td>
                    <td>${E.esc(r.keterangan)}</td>
                    <td class="num tnum txt-ok">${r.debit ? E.formatRp(r.debit) : (r.jenisMutasi === 'perpindahan_kas' ? 'Mutasi (0)' : '-')}</td>
                    <td class="num tnum txt-err">${r.kredit ? E.formatRp(r.kredit) : '-'}</td>
                    <td class="num tnum"><strong>${E.formatRp(r.saldoBerjalan)}</strong></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>` : ''}

        ${ui.laporanTab === 'REKAP_KELAS' ? `
          <div class="card-head"><strong>Rekap Tagihan vs Penerimaan DSPT, SPP &amp; Daftar Ulang per Kelas</strong></div>
          <div class="tbl-scroll">
            <table class="data-tbl">
              <thead><tr><th>Kelas &amp; Wali</th><th class="num">DSPT Tagihan</th><th class="num">DSPT Bayar</th><th class="num">DSPT Sisa</th><th class="num">SPP Bayar</th><th class="num">SPP Sisa</th><th class="num">DU Bayar</th></tr></thead>
              <tbody>
                ${rekapKelas.map((rk) => `
                  <tr>
                    <td><strong>${E.esc(rk.classObj.name)}</strong><div class="small muted">${E.esc(rk.waliName)}</div></td>
                    <td class="num tnum">${E.formatRp(rk.dsptTagihan)}</td>
                    <td class="num tnum txt-ok">${E.formatRp(rk.dsptBayar)}</td>
                    <td class="num tnum txt-err">${E.formatRp(rk.dsptSisa)}</td>
                    <td class="num tnum txt-ok">${E.formatRp(rk.sppBayar)}</td>
                    <td class="num tnum txt-err">${E.formatRp(rk.sppSisa)}</td>
                    <td class="num tnum txt-ok">${E.formatRp(rk.duBayar)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>` : ''}

        ${ui.laporanTab === 'REKAP_WALI' ? `
          <div class="card-head"><strong>Rekap Penerimaan &amp; Kepatuhan Setoran per Wali Kelas</strong></div>
          <div class="tbl-scroll">
            <table class="data-tbl">
              <thead><tr><th>Wali Kelas</th><th>Kelas</th><th class="num">Total Diterima</th><th class="num">Sudah Disetor</th><th class="num">Menunggu Konfirmasi</th><th class="num">Masih Belum Disetor</th></tr></thead>
              <tbody>
                ${snap.state.employees.filter((e) => e.id.startsWith('emp-wali')).map((e) => {
                  const ws = E.getWaliKelasSummary(e.id);
                  return `
                    <tr>
                      <td><strong>${E.esc(e.name)}</strong></td>
                      <td>${ws.classes.map((c) => E.esc(c.name)).join(', ')}</td>
                      <td class="num tnum">${E.formatRp(ws.totalDiterima)}</td>
                      <td class="num tnum txt-ok">${E.formatRp(ws.totalSudahDisetor)}</td>
                      <td class="num tnum">${E.formatRp(ws.totalMenungguKonfirmasi)}</td>
                      <td class="num tnum ${ws.totalBelumDisetor > 0 ? 'txt-err' : 'txt-ok'}"><strong>${E.formatRp(ws.totalBelumDisetor)}</strong></td>
                    </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>` : ''}

        ${ui.laporanTab === 'REKAP_SNP' ? `
          <div class="card-head"><strong>Rekapitulasi Realisasi Pengeluaran Komite per Standar Nasional Pendidikan (8 SNP)</strong></div>
          <div class="tbl-scroll">
            <table class="data-tbl">
              <thead><tr><th>Kode</th><th>Kategori Pengeluaran SNP</th><th class="num">Jumlah Transaksi</th><th class="num">Total Realisasi</th></tr></thead>
              <tbody>
                ${rekapSnp.map((s) => `
                  <tr>
                    <td class="tnum"><strong>${E.esc(s.kode)}</strong></td>
                    <td>${E.esc(s.nama)}</td>
                    <td class="num tnum">${s.count}</td>
                    <td class="num tnum"><strong>${E.formatRp(s.total)}</strong></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>` : ''}
      </div>`;
  }

  function renderPengaturan(ctx) {
    if (!E.can('view_pengaturan')) {
      return `<div class="card alert-err">Halaman <strong>Pengaturan Komite</strong> tidak dapat diakses oleh role ini.</div>`;
    }
    const snap = E.getSnapshot();
    const cfg = snap.state.pengaturan;
    const isBendahara = E.can('edit_pengaturan_keuangan');
    const isAdmin = E.can('toggle_modul_admin');

    return `
      ${renderBannerGuard(ctx.themeMode)}
      <div class="page-head-row">
        <div>
          <h2 class="page-h2">Pengaturan Komite, Rekening, QRIS &amp; Audit Trail</h2>
          <p class="page-sub">Konfigurasi metode pembayaran yang otomatis tampil di Portal Orang Tua &amp; kontrol akses modul.</p>
        </div>
      </div>

      <div class="grid-2-uneven">
        <div class="card">
          <div class="card-head">
            <strong>Rekening Bank Komite</strong>
            ${isBendahara ? `<button class="btn-primary btn-xs" data-action="open-add-rek">+ Tambah Rekening</button>` : ''}
          </div>
          ${snap.state.rekeningList.map((r) => `
            <div class="setting-row">
              <div>
                <strong>${E.esc(r.namaBank)}</strong> &bull; <span class="tnum">${E.esc(r.nomorRekening)}</span>
                <div class="small muted">a.n. ${E.esc(r.atasNama)} (${E.esc(r.cabang)})</div>
              </div>
              <div class="btn-group">
                ${r.isActive ? '<span class="badge b-ok">Aktif di Portal Ortu</span>' : '<span class="badge b-muted">Nonaktif</span>'}
                ${isBendahara ? `<button class="btn-outline btn-xs" data-action="toggle-rek" data-id="${r.id}">${r.isActive ? 'Nonaktifkan' : 'Aktifkan'}</button>` : ''}
              </div>
            </div>
          `).join('')}

          <hr class="sep" />
          <div class="card-head"><strong>Pengaturan QRIS Komite</strong></div>
          ${snap.state.qrisList.map((q) => `
            <div class="setting-row">
              <div>
                <strong>${E.esc(q.label)}</strong>
                <div class="small muted">Merchant: ${E.esc(q.merchantName)} &bull; NMID: <span class="tnum">${E.esc(q.nmid)}</span></div>
              </div>
              <span class="badge ${q.isActive ? 'b-ok' : 'b-muted'}">${q.isActive ? 'Aktif di Portal Ortu' : 'Cadangan'}</span>
            </div>
          `).join('')}
        </div>

        <div class="card">
          <div class="card-head"><strong>Kontrol Modul, WhatsApp Fonnte &amp; Kebijakan</strong></div>
          <div class="setting-row">
            <div><strong>Status Modul Komite (Kewenangan Admin)</strong><div class="small muted">Aktif/nonaktif global pada sidebar &amp; Portal Ortu</div></div>
            <button class="btn-outline btn-xs" data-action="toggle-modul" ${isAdmin ? '' : 'disabled'}>${cfg.modulAktif ? 'AKTIF (Klik Nonaktifkan)' : 'NONAKTIF'}</button>
          </div>
          <div class="setting-row">
            <div><strong>Metode Kontan di Portal Orang Tua</strong><div class="small muted">Izinkan orang tua mencatat rencana pembayaran kontan</div></div>
            <button class="btn-outline btn-xs" data-action="toggle-kontan" ${isBendahara ? '' : 'disabled'}>${cfg.kontanPortalAktif ? 'Tampil di Portal' : 'Disembunyikan'}</button>
          </div>
          <div class="setting-row">
            <div><strong>Notifikasi Otomatis WhatsApp (Fonnte)</strong><div class="small muted">WA Konfirmasi: ${E.esc(cfg.waKonfirmasi)}</div></div>
            <button class="btn-outline btn-xs" data-action="toggle-wa" ${isBendahara ? '' : 'disabled'}>${cfg.waNotifOtomatis ? 'Otomatis Aktif' : 'Manual'}</button>
          </div>
          <div class="setting-row">
            <div><strong>Kewenangan Diskon Petugas Kasir</strong><div class="small muted">Plafon Kasir saat ini: Maks ${cfg.maksDiskonKasirPersen}%</div></div>
            <button class="btn-outline btn-xs" data-action="toggle-diskon-kasir" ${isBendahara ? '' : 'disabled'}>${cfg.kasirBolehDiskon ? 'Diizinkan' : 'Dilarang'}</button>
          </div>
        </div>
      </div>

      <div class="grid-2-uneven">
        <div class="card">
          <div class="card-head"><strong>Audit Log Aktivitas Keuangan (Immutable)</strong></div>
          <div class="list-compact">
            ${snap.state.auditLogs.slice(0, 6).map((a) => `
              <div class="audit-row">
                <span class="badge b-info">${E.esc(a.aksi)}</span>
                <div class="small"><strong>${E.esc(a.aktor)}</strong> &bull; <span class="tnum muted">${E.esc(a.waktu)}</span></div>
                <div class="small muted">${E.esc(a.detail)}</div>
              </div>
            `).join('')}
          </div>
        </div>
        <div class="card">
          <div class="card-head"><strong>Log Notifikasi WhatsApp (Gateway Fonnte MandaApp)</strong></div>
          <div class="list-compact">
            ${snap.state.waLogs.slice(0, 5).map((w) => `
              <div class="audit-row">
                <div class="small"><strong class="tnum">${E.esc(w.tujuan)}</strong> &bull; <span class="badge b-ok">${E.esc(w.status)}</span> &bull; <span class="muted">${E.esc(w.waktu)}</span></div>
                <div class="small muted">${E.esc(w.pesan)}</div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>`;
  }

  function renderPortalOrtu(ctx) {
    const snap = E.getSnapshot();
    const linked = E.getLinkedStudentsForParent();
    const stu = linked.find((s) => s.id === snap.activeParentStudentId) || linked[0];
    if (!stu) return `<div class="card">Akun orang tua belum terhubung ke data siswa.</div>`;

    const summary = E.getStudentSummary(stu.id);
    const activeRek = snap.state.rekeningList.filter((r) => r.isActive && r.tampilPortalOrtu);
    const activeQris = snap.state.qrisList.find((q) => q.isActive && q.tampilPortalOrtu);
    const dsptOpen = summary.dsptBills.find((b) => b.sisaTagihan > 0);
    const sppOpen = summary.sppBills.filter((b) => b.sisaTagihan > 0);
    const duOpen = summary.duBills.filter((b) => b.sisaTagihan > 0);

    let totalDraft = 0;
    summary.bills.filter((b) => b.sisaTagihan > 0).forEach((b) => {
      totalDraft += Number(ui.portalInputs[b.id] || 0);
    });

    return `
      <div class="portal-banner">
        <div>
          <span class="badge b-ok">Terintegrasi di /portal-ortu MandaApp</span>
          <h2 class="page-h2" style="margin-top:6px;">Keuangan Komite — Portal Orang Tua / Wali</h2>
          <p class="page-sub">Pilih anak tertaut, tentukan nominal DSPT / SPP, unggah bukti, pantau status, dan unduh kuitansi setelah diverifikasi Komite.</p>
        </div>
        <div class="child-pills">
          ${linked.map((c) => `
            <button class="child-pill ${c.id === stu.id ? 'active' : ''}" data-action="portal-pick-child" data-id="${c.id}">
              <strong>${E.esc(c.fullName)}</strong><span>${E.esc(c.className)}</span>
            </button>
          `).join('')}
        </div>
      </div>

      <div class="kpi-grid-3">
        <div class="kpi-card"><span class="kpi-title">Sisa DSPT (${E.esc(stu.fullName)})</span><div class="kpi-val tnum">${E.formatRp(summary.dsptBills.reduce((s, b) => s + b.sisaTagihan, 0))}</div></div>
        <div class="kpi-card"><span class="kpi-title">Tunggakan SPP</span><div class="kpi-val tnum">${E.formatRp(summary.sppBills.reduce((s, b) => s + b.sisaTagihan, 0))}</div></div>
        <div class="kpi-card kpi-warn"><span class="kpi-title">Menunggu Verifikasi Komite</span><div class="kpi-val tnum">${E.formatRp(summary.pendingNominal)}</div><div class="kpi-meta">Kuitansi terbuka setelah sah</div></div>
      </div>

      <div class="kasir-grid">
        <div class="card">
          <div class="card-head"><strong>1. Pilih Tagihan &amp; Nominal DSPT / SPP</strong></div>
          ${dsptOpen ? `
            <div class="kasir-bill-item">
              <div class="kasir-bill-top">
                <div><span class="badge b-info">DSPT</span> <strong>${E.esc(dsptOpen.labelTagihan)}</strong></div>
                <span class="tnum small">Sisa: <strong>${E.formatRp(dsptOpen.sisaTagihan)}</strong></span>
              </div>
              <div class="preset-row">
                ${[250000, 500000, dsptOpen.sisaTagihan].filter((v, idx, arr) => v <= dsptOpen.sisaTagihan && arr.indexOf(v) === idx).map((nom) => `
                  <button type="button" class="btn-outline btn-xs ${Number(ui.portalInputs[dsptOpen.id]) === nom ? 'btn-active-pill' : ''}" data-action="portal-preset" data-id="${dsptOpen.id}" data-val="${nom}">
                    ${nom === dsptOpen.sisaTagihan ? 'Lunas ' : ''}${E.formatRp(nom)}
                  </button>
                `).join('')}
              </div>
              <input type="number" class="inp" style="margin-top:8px;" min="0" max="${dsptOpen.sisaTagihan}" placeholder="Atau ketik nominal DSPT (min ${E.formatRp(snap.state.pengaturan.minCicilanDspt)})" value="${E.esc(ui.portalInputs[dsptOpen.id] || '')}" data-portal-nom="${dsptOpen.id}" />
            </div>` : ''}

          ${[...sppOpen, ...duOpen].map((b) => `
            <label class="check-item" style="margin-top:8px;">
              <input type="checkbox" ${Number(ui.portalInputs[b.id] || 0) > 0 ? 'checked' : ''} data-portal-check="${b.id}" data-val="${b.sisaTagihan}" />
              <span class="check-main"><strong>${E.esc(b.labelTagihan)}</strong> <span class="badge ${b.kategori === 'SPP' ? 'b-warn' : 'b-ok'}">${E.esc(b.kategori)}</span></span>
              <strong class="tnum">${E.formatRp(b.sisaTagihan)}</strong>
            </label>
          `).join('')}

          <div class="card-head" style="margin-top:16px;"><strong>2. Riwayat &amp; Status Bukti Pembayaran</strong></div>
          ${summary.transactions.filter((t) => t.sumber === 'portal_ortu' || t.statusPembayaran === 'sah').map((t) => `
            <div class="bill-mini-row">
              <div>
                <strong>${E.esc(t.kategoriUtama)}</strong> <span class="small muted tnum">(${E.esc(t.nomorTransaksi)})</span>
                <div class="small muted">${E.esc(t.metode)} &bull; ${E.esc(t.tanggal)} &bull; <strong class="tnum">${E.formatRp(t.totalBayar)}</strong></div>
                ${t.statusPembayaran === 'ditolak' && t.onlineInfo ? `<div class="small txt-err">Ditolak: ${E.esc(t.onlineInfo.alasanPenolakan)}</div>` : ''}
              </div>
              <div class="bill-mini-right">
                ${badgeStatus(t.statusPembayaran)}
                ${t.kuitansiUnlocked
                  ? `<button class="btn-primary btn-xs" style="margin-top:4px;" data-action="open-kuitansi" data-id="${t.id}">Unduh Kuitansi</button>`
                  : `<span class="small muted" style="margin-top:4px;">Kuitansi Terkunci</span>`}
              </div>
            </div>
          `).join('')}
        </div>

        <div class="card">
          <div class="card-head"><strong>3. Metode Pembayaran Aktif &amp; Upload Bukti</strong></div>
          <div class="seg-tabs">
            <button type="button" class="seg-btn ${ui.portalMetode === 'qris' ? 'active' : ''}" data-action="portal-metode" data-val="qris">QRIS</button>
            <button type="button" class="seg-btn ${ui.portalMetode === 'transfer' ? 'active' : ''}" data-action="portal-metode" data-val="transfer">Transfer Bank</button>
            ${snap.state.pengaturan.kontanPortalAktif ? `<button type="button" class="seg-btn ${ui.portalMetode === 'kontan' ? 'active' : ''}" data-action="portal-metode" data-val="kontan">Kontan</button>` : ''}
          </div>

          ${ui.portalMetode === 'qris' && activeQris ? `
            <div class="qris-card">
              <div class="small muted">Scan QRIS Resmi Komite</div>
              <strong>${E.esc(activeQris.merchantName)}</strong>
              <div class="qris-sim-box" aria-label="Simulasi Kode QRIS">
                <svg viewBox="0 0 80 80" width="96" height="96">
                  <rect width="80" height="80" rx="6" fill="#fff" stroke="#CBD5E1"/>
                  <rect x="8" y="8" width="20" height="20" fill="#0F172A"/><rect x="12" y="12" width="12" height="12" fill="#fff"/><rect x="15" y="15" width="6" height="6" fill="#0F172A"/>
                  <rect x="52" y="8" width="20" height="20" fill="#0F172A"/><rect x="56" y="12" width="12" height="12" fill="#fff"/><rect x="59" y="15" width="6" height="6" fill="#0F172A"/>
                  <rect x="8" y="52" width="20" height="20" fill="#0F172A"/><rect x="12" y="56" width="12" height="12" fill="#fff"/><rect x="15" y="59" width="6" height="6" fill="#0F172A"/>
                  <rect x="34" y="14" width="12" height="12" fill="#059669"/><rect x="34" y="34" width="18" height="18" fill="#0F172A"/><rect x="58" y="36" width="12" height="12" fill="#0F172A"/><rect x="36" y="58" width="16" height="12" fill="#059669"/>
                </svg>
              </div>
              <div class="small tnum muted">NMID: ${E.esc(activeQris.nmid)}</div>
            </div>` : ''}

          ${ui.portalMetode === 'transfer' ? `
            <div style="margin:10px 0;">
              ${activeRek.map((r) => `
                <label class="check-item">
                  <input type="radio" name="portalRek" ${ui.portalRekeningId === r.id ? 'checked' : ''} data-portal-rek="${r.id}" />
                  <span class="check-main"><strong>${E.esc(r.namaBank)}</strong><div class="small tnum">${E.esc(r.nomorRekening)} a.n. ${E.esc(r.atasNama)}</div></span>
                </label>
              `).join('')}
            </div>` : ''}

          ${ui.portalMetode === 'kontan' ? `
            <div class="alert alert-info" style="margin:10px 0;">Pembayaran <strong>Kontan</strong> akan mencatat rencana bayar untuk diserahkan ke Kasir Komite / Wali Kelas sebelum diverifikasi.</div>` : `
            <div style="margin-top:10px;">
              <label class="lbl-xs">Nama Pengirim / Pemilik Rekening</label>
              <input type="text" class="inp" value="${E.esc(ui.portalNamaPengirim)}" data-input="portal-pengirim" />
              <label class="lbl-xs" style="margin-top:8px;">Unggah Bukti Pembayaran (JPG/PNG/PDF)</label>
              <input type="file" class="inp" accept=".jpg,.jpeg,.png,.pdf" data-file="portal-bukti" />
              <div class="small muted" style="margin-top:4px;">File terpilih (simulasi): <strong>${E.esc(ui.portalBuktiName)}</strong></div>
            </div>`}

          <div class="sum-line sum-total" style="margin-top:14px;"><span>Total Akan Dibayar</span><strong class="tnum txt-ok" id="portalSumTotal">${E.formatRp(totalDraft)}</strong></div>
          <button class="btn-primary btn-block" data-action="portal-submit" data-stu="${stu.id}">
            Kirim Catatan &amp; Bukti Pembayaran
          </button>
        </div>
      </div>`;
  }

  // --- MODALS (Kuitansi Printable, Detail/Koreksi, Add Tagihan, Kas Keluar SNP, Pemasukan Manual, Add Rekening) ---
  function renderModal() {
    if (!ui.modal) return '';
    const { type, payload } = ui.modal;
    const snap = E.getSnapshot();

    if (type === 'kuitansi') {
      const tx = snap.state.transaksi.find((t) => t.id === payload);
      if (!tx) return '';
      return `
        <div class="modal-backdrop">
          <div class="modal-box kuitansi-box">
            <div class="kwt-header">
              <div>
                <div class="small muted">KOMITE MADRASAH &bull; ${E.esc(snap.state.meta.madrasah.toUpperCase())}</div>
                <h3 style="margin:2px 0;">KUITANSI PEMBAYARAN RESMI</h3>
                <div class="small tnum">No: <strong>${E.esc(tx.kuitansiNomor || tx.nomorTransaksi)}</strong> &bull; Ref: ${E.esc(tx.nomorTransaksi)}</div>
              </div>
              <div class="badge b-ok">${tx.sumber === 'wali_kelas' ? 'Bukti Terima Wali' : 'LUNAS / SAH'}</div>
            </div>
            <div class="kwt-meta">
              <div><span>Sudah terima dari:</span><strong>${E.esc(tx.studentName)} (NIS ${E.esc(tx.nis)}, ${E.esc(tx.className)})</strong></div>
              <div><span>Tanggal &amp; Jalur:</span><span class="tnum">${E.esc(tx.tanggal)} &bull; ${E.esc(sourceLabel(tx.sumber))} (${E.esc(tx.metode)})</span></div>
              <div><span>Petugas Penerima:</span><strong>${E.esc(tx.petugasNama)}</strong></div>
            </div>
            <table class="data-tbl" style="margin:10px 0;">
              <thead><tr><th>Uraian Pembayaran</th><th class="num">Diskon</th><th class="num">Dibayar</th></tr></thead>
              <tbody>
                ${tx.items.map((it) => `<tr><td>${E.esc(it.label)}</td><td class="num tnum">${E.formatRp(it.diskon)}</td><td class="num tnum"><strong>${E.formatRp(it.nominal)}</strong></td></tr>`).join('')}
              </tbody>
              <tfoot><tr><th colspan="2">Total Diterima</th><th class="num tnum">${E.formatRp(tx.totalBayar)}</th></tr></tfoot>
            </table>
            ${tx.sumber === 'wali_kelas' ? `<div class="small muted">Status Penyetoran ke Bendahara: <strong>${tx.custodyStatus === 'disetor_bendahara' ? 'Sudah Disetor' : 'Dalam Penguasaan Wali Kelas (Pembayaran Siswa Sah)'}</strong></div>` : ''}
            <div class="btn-group no-print" style="margin-top:14px;justify-content:flex-end;">
              <button class="btn-outline" data-action="close-modal">Tutup</button>
              <button class="btn-primary" data-action="print-page">Cetak / Simpan PDF</button>
            </div>
          </div>
        </div>`;
    }

    if (type === 'detail_tx') {
      const tx = snap.state.transaksi.find((t) => t.id === payload);
      if (!tx) return '';
      return `
        <div class="modal-backdrop">
          <div class="modal-box">
            <div class="card-head"><strong>Detail Transaksi ${E.esc(tx.nomorTransaksi)}</strong><button class="btn-outline btn-xs" data-action="close-modal">Tutup</button></div>
            <div class="list-compact">
              <div>Siswa: <strong>${E.esc(tx.studentName)}</strong> (${E.esc(tx.className)})</div>
              <div>Sumber: <strong>${E.esc(sourceLabel(tx.sumber))}</strong> &bull; Metode: <strong>${E.esc(tx.metode)}</strong></div>
              <div>Status Pembayaran: ${badgeStatus(tx.statusPembayaran)}</div>
              ${tx.alasanKoreksi ? `<div class="txt-err">Alasan Koreksi: ${E.esc(tx.alasanKoreksi)}</div>` : ''}
            </div>
          </div>
        </div>`;
    }

    if (type === 'koreksi') {
      const tx = snap.state.transaksi.find((t) => t.id === payload);
      if (!tx) return '';
      return `
        <div class="modal-backdrop">
          <div class="modal-box">
            <div class="card-head"><strong>Koreksi / Pembatalan Resmi (${E.esc(tx.nomorTransaksi)})</strong><button class="btn-outline btn-xs" data-action="close-modal">Tutup</button></div>
            <div class="alert alert-warn">Transaksi keuangan yang sudah sah <strong>tidak dihapus permanen</strong>. Sistem akan membuat jurnal pembalik &amp; mengembalikan sisa tagihan siswa sebesar <strong>${E.formatRp(tx.totalBayar)}</strong>.</div>
            <label class="lbl-xs" style="margin-top:10px;">Alasan Koreksi Wajib Diisi (Masuk Audit Log)</label>
            <input type="text" class="inp" id="inpKoreksiAlasan" placeholder="Contoh: Salah input siswa / nominal ganda" />
            <div class="btn-group" style="margin-top:12px;justify-content:flex-end;">
              <button class="btn-outline" data-action="close-modal">Batal</button>
              <button class="btn-danger" data-action="submit-koreksi" data-id="${tx.id}">Proses Koreksi &amp; Reversal</button>
            </div>
          </div>
        </div>`;
    }

    if (type === 'kas_keluar') {
      return `
        <div class="modal-backdrop">
          <div class="modal-box">
            <div class="card-head"><strong>Catat Pengeluaran Komite (Kategori SNP)</strong><button class="btn-outline btn-xs" data-action="close-modal">Tutup</button></div>
            <label class="lbl-xs">Kategori Standar Nasional Pendidikan (8 SNP)</label>
            <select class="inp" id="inpSnpKode">
              ${E.SNP_CATEGORIES.map((c) => `<option value="${c.kode}">${E.esc(c.kode)} — ${E.esc(c.nama)}</option>`).join('')}
            </select>
            <label class="lbl-xs" style="margin-top:8px;">Sumber Akun Kas Bendahara</label>
            <select class="inp" id="inpOutAkun">
              <option value="kas_bendahara_tunai">Kas Tunai Bendahara</option>
              <option value="bank_komite">Rekening Bank Komite</option>
            </select>
            <label class="lbl-xs" style="margin-top:8px;">Nominal Pengeluaran (Rp)</label>
            <input type="number" class="inp" id="inpOutNominal" placeholder="Contoh: 500000" />
            <label class="lbl-xs" style="margin-top:8px;">Uraian Pengeluaran</label>
            <input type="text" class="inp" id="inpOutKet" placeholder="Contoh: Pengadaan alat kebersihan & spanduk lomba" />
            <div class="btn-group" style="margin-top:12px;justify-content:flex-end;">
              <button class="btn-outline" data-action="close-modal">Batal</button>
              <button class="btn-primary" data-action="submit-kas-keluar">Simpan Pengeluaran SNP</button>
            </div>
          </div>
        </div>`;
    }

    if (type === 'pemasukan_manual') {
      return `
        <div class="modal-backdrop">
          <div class="modal-box">
            <div class="card-head"><strong>Catat Pemasukan Manual Non-Tagihan</strong><button class="btn-outline btn-xs" data-action="close-modal">Tutup</button></div>
            <label class="lbl-xs">Akun Penerima</label>
            <select class="inp" id="inpInAkun">
              <option value="bank_komite">Rekening Bank Komite</option>
              <option value="kas_bendahara_tunai">Kas Tunai Bendahara</option>
            </select>
            <label class="lbl-xs" style="margin-top:8px;">Nominal Pemasukan (Rp)</label>
            <input type="number" class="inp" id="inpInNominal" placeholder="Contoh: 1000000" />
            <label class="lbl-xs" style="margin-top:8px;">Sumber / Keterangan</label>
            <input type="text" class="inp" id="inpInKet" placeholder="Contoh: Infaq alumni untuk sarana ibadah" />
            <div class="btn-group" style="margin-top:12px;justify-content:flex-end;">
              <button class="btn-outline" data-action="close-modal">Batal</button>
              <button class="btn-primary" data-action="submit-pemasukan-manual">Simpan Pemasukan</button>
            </div>
          </div>
        </div>`;
    }

    if (type === 'add_tagihan') {
      return `
        <div class="modal-backdrop">
          <div class="modal-box">
            <div class="card-head"><strong>Tambah Tagihan Siswa (DSPT / SPP / Daftar Ulang)</strong><button class="btn-outline btn-xs" data-action="close-modal">Tutup</button></div>
            <label class="lbl-xs">Pilih Siswa</label>
            <select class="inp" id="inpTghStu">
              ${snap.state.studentProfiles.map((s) => `<option value="${s.id}">${E.esc(s.fullName)} (${E.esc(s.className)})</option>`).join('')}
            </select>
            <label class="lbl-xs" style="margin-top:8px;">Kategori Tagihan</label>
            <select class="inp" id="inpTghKat">
              <option value="DSPT">DSPT</option>
              <option value="SPP" selected>SPP</option>
              <option value="DAFTAR_ULANG">Daftar Ulang</option>
            </select>
            <label class="lbl-xs" style="margin-top:8px;">Label Periode / Nama Tagihan</label>
            <input type="text" class="inp" id="inpTghLabel" value="SPP Januari 2027" />
            <label class="lbl-xs" style="margin-top:8px;">Nominal Tagihan (Rp)</label>
            <input type="number" class="inp" id="inpTghNom" value="150000" />
            <div class="btn-group" style="margin-top:12px;justify-content:flex-end;">
              <button class="btn-outline" data-action="close-modal">Batal</button>
              <button class="btn-primary" data-action="submit-add-tagihan">Simpan Tagihan</button>
            </div>
          </div>
        </div>`;
    }

    if (type === 'add_rekening') {
      return `
        <div class="modal-backdrop">
          <div class="modal-box">
            <div class="card-head"><strong>Tambah Rekening Bank Komite</strong><button class="btn-outline btn-xs" data-action="close-modal">Tutup</button></div>
            <label class="lbl-xs">Nama Bank</label>
            <input type="text" class="inp" id="inpRekBank" placeholder="Contoh: Bank Mandiri / BSI" />
            <label class="lbl-xs" style="margin-top:8px;">Nomor Rekening</label>
            <input type="text" class="inp" id="inpRekNo" placeholder="Nomor rekening resmi komite" />
            <label class="lbl-xs" style="margin-top:8px;">Atas Nama</label>
            <input type="text" class="inp" id="inpRekOwner" value="KOMITE MAN 2 LOMBOK TIMUR" />
            <div class="btn-group" style="margin-top:12px;justify-content:flex-end;">
              <button class="btn-outline" data-action="close-modal">Batal</button>
              <button class="btn-primary" data-action="submit-add-rekening">Simpan Rekening</button>
            </div>
          </div>
        </div>`;
    }

    return '';
  }

  function renderScreen(screenId, ctx) {
    switch (screenId) {
      case 'dashboard': return renderDashboard(ctx);
      case 'tagihan': return renderTagihan(ctx);
      case 'detail_siswa': return renderDetailSiswa(ctx);
      case 'kasir': return renderKasir(ctx);
      case 'wali_form': return renderWaliForm(ctx);
      case 'wali_riwayat': return renderWaliRiwayat(ctx);
      case 'wali_setor': return renderWaliSetor(ctx);
      case 'transaksi': return renderTransaksi(ctx);
      case 'verifikasi_ortu': return renderVerifikasiOrtu(ctx);
      case 'arus_kas': return renderArusKas(ctx);
      case 'laporan': return renderLaporan(ctx);
      case 'pengaturan': return renderPengaturan(ctx);
      case 'portal_ortu': return renderPortalOrtu(ctx);
      default: return renderDashboard(ctx);
    }
  }

  // Unified Event Binding for Alternatives A, B, C
  function bindEvents(rootEl, onNavigate, rerender) {
    global.__KOMITE_RERENDER = rerender;

    rootEl.addEventListener('click', (ev) => {
      if (ev.target.classList && ev.target.classList.contains('modal-backdrop')) {
        ui.modal = null;
        rerender();
        return;
      }
      const navEl = ev.target.closest('[data-nav]');
      if (navEl) {
        ev.preventDefault();
        onNavigate(navEl.getAttribute('data-nav'));
        return;
      }

      const actEl = ev.target.closest('[data-action]');
      if (!actEl) return;
      const act = actEl.getAttribute('data-action');
      const id = actEl.getAttribute('data-id');
      const val = actEl.getAttribute('data-val');

      if (act === 'tab-tagihan') { ui.tagihanTab = val; rerender(); }
      else if (act === 'tab-lap') { ui.laporanTab = val; rerender(); }
      else if (act === 'view-student') { E.setSelectedStudent(id); onNavigate('detail_siswa'); }
      else if (act === 'go-kasir-stu') { ui.kasirStudentId = id; ui.kasirInputs = {}; onNavigate('kasir'); }
      else if (act === 'go-wali-stu') { ui.waliStudentId = id; onNavigate('wali_form'); }
      else if (act === 'kasir-pick') { ui.kasirStudentId = id; ui.kasirInputs = {}; rerender(); }
      else if (act === 'kasir-metode') { ui.kasirMetode = val; rerender(); }
      else if (act === 'kasir-lunas') {
        const cur = ui.kasirInputs[id] || { diskon: 0 };
        const maxRemain = Math.max(0, Number(actEl.getAttribute('data-max')) - (Number(cur.diskon) || 0));
        ui.kasirInputs[id] = { nominal: maxRemain, diskon: cur.diskon || '' };
        rerender();
      }
      else if (act === 'kasir-submit') {
        const stuId = actEl.getAttribute('data-stu');
        const allocs = Object.keys(ui.kasirInputs).map((tid) => ({
          tagihanId: tid,
          nominal: Number(ui.kasirInputs[tid].nominal) || 0,
          diskon: Number(ui.kasirInputs[tid].diskon) || 0
        }));
        const res = E.recordKasirPayment({ studentId: stuId, allocations: allocs, metode: ui.kasirMetode, alasanDiskon: ui.kasirAlasanDiskon });
        if (!res.ok) showToast(res.error, true);
        else {
          ui.kasirInputs = {};
          ui.kasirAlasanDiskon = '';
          ui.modal = { type: 'kuitansi', payload: res.tx.id };
          showToast(`Transaksi ${res.tx.nomorTransaksi} berhasil disimpan & kuitansi diterbitkan.`);
        }
        rerender();
      }
      else if (act === 'wali-fill-max') { ui.waliNominal = val; rerender(); }
      else if (act === 'wali-submit') {
        const wSum = E.getWaliKelasSummary();
        const stu = wSum.students.find((s) => s.id === ui.waliStudentId) || wSum.students[0];
        const summary = stu ? E.getStudentSummary(stu.id) : null;
        const openBills = summary ? summary.bills.filter((b) => b.sisaTagihan > 0) : [];
        const targetBill = openBills.find((b) => b.id === ui.waliBillId) || openBills[0];
        const res = E.recordWaliPayment({
          studentId: stu ? stu.id : '',
          tagihanId: targetBill ? targetBill.id : '',
          nominal: ui.waliNominal,
          catatan: ui.waliCatatan
        });
        if (!res.ok) showToast(res.error, true);
        else {
          ui.waliNominal = '';
          ui.waliCatatan = '';
          if (!ui.setorSelectedIds.includes(res.tx.id)) ui.setorSelectedIds.push(res.tx.id);
          ui.modal = { type: 'kuitansi', payload: res.tx.id };
          showToast(`Pembayaran langsung SAH di tagihan siswa & masuk kas belum disetor (${res.tx.nomorTransaksi}).`);
        }
        rerender();
      }
      else if (act === 'setor-pick-all') {
        ui.setorSelectedIds = E.getWaliKelasSummary().belumDisetorTx.map((t) => t.id);
        rerender();
      }
      else if (act === 'setor-submit') {
        const res = E.submitWaliSetoran({
          transaksiIds: ui.setorSelectedIds,
          metodeSetor: ui.setorMetode,
          buktiNama: ui.setorBukti,
          catatan: ui.setorCatatan
        });
        if (!res.ok) showToast(res.error, true);
        else {
          ui.setorSelectedIds = [];
          showToast(`Pengajuan setoran ${res.batch.kodeSetoran} berhasil dikirim ke Bendahara.`);
        }
        rerender();
      }
      else if (act === 'confirm-setoran') {
        const res = E.confirmWaliSetoran({ setoranId: id, approve: true });
        if (!res.ok) showToast(res.error, true);
        else showToast(`Setoran ${res.batch.kodeSetoran} dikonfirmasi. Kas berpindah ke Bendahara (Nol Pendapatan Ganda).`);
        rerender();
      }
      else if (act === 'reject-setoran') {
        const alasan = global.prompt('Masukkan alasan penolakan/koreksi setoran wali kelas:', 'Selisih hitung uang tunai Rp50.000');
        if (alasan !== null) {
          const res = E.confirmWaliSetoran({ setoranId: id, approve: false, catatan: alasan });
          showToast(res.ok ? `Setoran ${res.batch.kodeSetoran} dikembalikan ke status Belum Disetor.` : res.error, !res.ok);
          rerender();
        }
      }
      else if (act === 'approve-online') {
        const res = E.verifyPortalPayment({ transaksiId: id, approve: true });
        showToast(res.ok ? `Bukti ${res.tx.nomorTransaksi} diverifikasi! Tagihan berkurang & Kuitansi Portal Ortu terbuka.` : res.error, !res.ok);
        rerender();
      }
      else if (act === 'reject-online') {
        const alasan = global.prompt('Masukkan alasan penolakan bukti pembayaran orang tua:', 'Nominal tidak sesuai / foto bukti buram');
        if (alasan !== null) {
          const res = E.verifyPortalPayment({ transaksiId: id, approve: false, alasanPenolakan: alasan });
          showToast(res.ok ? `Bukti ${res.tx.nomorTransaksi} ditolak dengan alasan tercatat.` : res.error, !res.ok);
          rerender();
        }
      }
      else if (act === 'portal-pick-child') { E.setActiveParentStudent(id); ui.portalInputs = {}; rerender(); }
      else if (act === 'portal-metode') { ui.portalMetode = val; rerender(); }
      else if (act === 'portal-preset') { ui.portalInputs[id] = Number(val); rerender(); }
      else if (act === 'portal-submit') {
        const stuId = actEl.getAttribute('data-stu');
        const allocs = Object.keys(ui.portalInputs).map((tid) => ({ tagihanId: tid, nominal: Number(ui.portalInputs[tid]) || 0 }));
        const res = E.submitPortalPayment({
          studentId: stuId, allocations: allocs, pilihanMetode: ui.portalMetode,
          rekeningId: ui.portalRekeningId, qrisId: ui.portalQrisId,
          namaPengirim: ui.portalNamaPengirim, buktiNama: ui.portalBuktiName
        });
        if (!res.ok) showToast(res.error, true);
        else {
          ui.portalInputs = {};
          showToast(`Bukti pembayaran ${res.tx.nomorTransaksi} terkirim! Status: Menunggu Verifikasi Komite (Kuitansi Terkunci).`);
        }
        rerender();
      }
      else if (act === 'open-kuitansi') { ui.modal = { type: 'kuitansi', payload: id }; rerender(); }
      else if (act === 'open-tx') { ui.modal = { type: 'detail_tx', payload: id }; rerender(); }
      else if (act === 'open-koreksi') { ui.modal = { type: 'koreksi', payload: id }; rerender(); }
      else if (act === 'open-kas-keluar') { ui.modal = { type: 'kas_keluar' }; rerender(); }
      else if (act === 'open-pemasukan-manual') { ui.modal = { type: 'pemasukan_manual' }; rerender(); }
      else if (act === 'open-add-tagihan') { ui.modal = { type: 'add_tagihan' }; rerender(); }
      else if (act === 'open-add-rek') { ui.modal = { type: 'add_rekening' }; rerender(); }
      else if (act === 'close-modal') { ui.modal = null; rerender(); }
      else if (act === 'submit-koreksi') {
        const alasan = (document.getElementById('inpKoreksiAlasan') || {}).value || '';
        const res = E.koreksiTransaksi({ transaksiId: id, alasan });
        if (res.ok) { ui.modal = null; showToast(`Koreksi resmi ${res.tx.nomorTransaksi} berhasil + jurnal pembalik tercatat.`); }
        else showToast(res.error, true);
        rerender();
      }
      else if (act === 'submit-kas-keluar') {
        const res = E.addPengeluaranSnp({
          snpKode: (document.getElementById('inpSnpKode') || {}).value,
          akunKas: (document.getElementById('inpOutAkun') || {}).value,
          nominal: (document.getElementById('inpOutNominal') || {}).value,
          keterangan: (document.getElementById('inpOutKet') || {}).value
        });
        if (res.ok) { ui.modal = null; showToast(`Kas keluar SNP ${res.entry.nomorJurnal} tercatat.`); }
        else showToast(res.error, true);
        rerender();
      }
      else if (act === 'submit-pemasukan-manual') {
        const res = E.addPemasukanManual({
          akunKas: (document.getElementById('inpInAkun') || {}).value,
          nominal: (document.getElementById('inpInNominal') || {}).value,
          keterangan: (document.getElementById('inpInKet') || {}).value
        });
        if (res.ok) { ui.modal = null; showToast('Pemasukan manual berhasil dicatat ke arus kas.'); }
        else showToast(res.error, true);
        rerender();
      }
      else if (act === 'submit-add-tagihan') {
        const res = E.addTagihanSiswa({
          studentId: (document.getElementById('inpTghStu') || {}).value,
          kategori: (document.getElementById('inpTghKat') || {}).value,
          labelTagihan: (document.getElementById('inpTghLabel') || {}).value,
          nominal: (document.getElementById('inpTghNom') || {}).value
        });
        if (res.ok) { ui.modal = null; showToast('Tagihan siswa baru berhasil ditambahkan.'); }
        else showToast(res.error, true);
        rerender();
      }
      else if (act === 'submit-add-rekening') {
        const res = E.addRekening({
          namaBank: (document.getElementById('inpRekBank') || {}).value,
          nomorRekening: (document.getElementById('inpRekNo') || {}).value,
          atasNama: (document.getElementById('inpRekOwner') || {}).value
        });
        if (res.ok) { ui.modal = null; showToast('Rekening Komite baru berhasil ditambahkan.'); }
        else showToast(res.error, true);
        rerender();
      }
      else if (act === 'toggle-rek') { E.toggleRekeningPortal(id); showToast('Status rekening diperbarui.'); rerender(); }
      else if (act === 'toggle-modul') {
        const cur = E.getSnapshot().state.pengaturan.modulAktif;
        const res = E.updatePengaturan({ modulAktif: !cur });
        showToast(res.ok ? 'Status Modul Komite diperbarui Admin.' : res.error, !res.ok);
        rerender();
      }
      else if (act === 'toggle-kontan') {
        const cur = E.getSnapshot().state.pengaturan.kontanPortalAktif;
        const res = E.updatePengaturan({ kontanPortalAktif: !cur });
        showToast(res.ok ? 'Pengaturan metode Kontan Portal Ortu diperbarui.' : res.error, !res.ok);
        rerender();
      }
      else if (act === 'toggle-wa') {
        const cur = E.getSnapshot().state.pengaturan.waNotifOtomatis;
        const res = E.updatePengaturan({ waNotifOtomatis: !cur });
        showToast(res.ok ? 'Status WA Fonnte otomatis diperbarui.' : res.error, !res.ok);
        rerender();
      }
      else if (act === 'toggle-diskon-kasir') {
        const cur = E.getSnapshot().state.pengaturan.kasirBolehDiskon;
        const res = E.updatePengaturan({ kasirBolehDiskon: !cur });
        showToast(res.ok ? 'Kewenangan diskon kasir diperbarui.' : res.error, !res.ok);
        rerender();
      }
      else if (act === 'export-tagihan') {
        const rows = E.getSnapshot().state.tagihanSiswa.map((b) => {
          const st = E.getSnapshot().state.studentProfiles.find((x) => x.id === b.studentId);
          return [st ? st.nis : '', st ? st.fullName : '', st ? st.className : '', b.kategori, b.labelTagihan, b.nominalNetto, b.nominalTerbayar, b.sisaTagihan, b.status];
        });
        E.exportCsv('Tagihan_DSPT_SPP_Komite.csv', ['NIS', 'Nama Siswa', 'Kelas', 'Kategori', 'Label Tagihan', 'Netto', 'Terbayar', 'Sisa', 'Status'], rows);
        showToast('File Tagihan_DSPT_SPP_Komite.csv diunduh (kompatibel Excel).');
        rerender();
      }
      else if (act === 'export-transaksi') {
        const rows = E.getSnapshot().state.transaksi.map((t) => [t.nomorTransaksi, t.tanggal, t.nis, t.studentName, t.className, t.kategoriUtama, t.totalBayar, t.metode, sourceLabel(t.sumber), t.statusPembayaran, t.custodyStatus]);
        E.exportCsv('Pembayaran_Siswa_Komite.csv', ['No Tx', 'Tanggal', 'NIS', 'Siswa', 'Kelas', 'Pembayaran', 'Nominal', 'Metode', 'Sumber', 'Status Bayar', 'Status Setoran'], rows);
        showToast('File Pembayaran_Siswa_Komite.csv diunduh (kompatibel Excel).');
        rerender();
      }
      else if (act === 'export-bku') {
        const rows = E.getBkuLedger().map((r) => [r.tanggal, r.nomorJurnal, r.keterangan, r.debit, r.kredit, r.saldoBerjalan]);
        E.exportCsv('BKU_Komite_MandaApp.csv', ['Tanggal', 'No Jurnal', 'Uraian', 'Debit', 'Kredit', 'Saldo Berjalan'], rows);
        showToast('File BKU_Komite_MandaApp.csv diunduh (kompatibel Excel).');
        rerender();
      }
      else if (act === 'print-page') { global.print(); }
      else if (act === 'reset-demo') { E.resetDemoData(); showToast('Data simulasi dikembalikan ke kondisi awal.'); rerender(); }
    });

    rootEl.addEventListener('input', (ev) => {
      const inpKey = ev.target.getAttribute('data-input');
      if (inpKey === 'tagihan-search') { ui.tagihanSearch = ev.target.value; rerenderPreservingFocus(ev.target); }
      else if (inpKey === 'kasir-search') { ui.kasirSearch = ev.target.value; rerenderPreservingFocus(ev.target); }
      else if (inpKey === 'kasir-alasan') { ui.kasirAlasanDiskon = ev.target.value; }
      else if (inpKey === 'wali-nominal') { ui.waliNominal = ev.target.value; }
      else if (inpKey === 'wali-catatan') { ui.waliCatatan = ev.target.value; }
      else if (inpKey === 'setor-bukti') { ui.setorBukti = ev.target.value; }
      else if (inpKey === 'tx-search') { ui.txSearch = ev.target.value; rerenderPreservingFocus(ev.target); }
      else if (inpKey === 'portal-pengirim') { ui.portalNamaPengirim = ev.target.value; }

      const kNom = ev.target.getAttribute('data-kasir-nom');
      if (kNom) {
        if (!ui.kasirInputs[kNom]) ui.kasirInputs[kNom] = {};
        ui.kasirInputs[kNom].nominal = ev.target.value;
        updateLiveKasirSummary();
      }
      const kDisc = ev.target.getAttribute('data-kasir-disc');
      if (kDisc) {
        if (!ui.kasirInputs[kDisc]) ui.kasirInputs[kDisc] = {};
        ui.kasirInputs[kDisc].diskon = ev.target.value;
        updateLiveKasirSummary();
      }
      const pNom = ev.target.getAttribute('data-portal-nom');
      if (pNom) {
        ui.portalInputs[pNom] = ev.target.value;
        const totEl = document.getElementById('portalSumTotal');
        if (totEl) {
          const tot = Object.values(ui.portalInputs).reduce((s, v) => s + (Number(v) || 0), 0);
          totEl.textContent = E.formatRp(tot);
        }
      }
    });

    function updateLiveKasirSummary() {
      let br = 0, ds = 0;
      Object.values(ui.kasirInputs).forEach((v) => {
        br += Number(v && v.nominal) || 0;
        ds += Number(v && v.diskon) || 0;
      });
      const elB = document.getElementById('kasirSumBruto');
      const elD = document.getElementById('kasirSumDisc');
      const elN = document.getElementById('kasirSumNet');
      const elWrap = document.getElementById('kasirAlasanWrap');
      if (elB) elB.textContent = E.formatRp(br);
      if (elD) elD.textContent = '- ' + E.formatRp(ds);
      if (elN) elN.textContent = E.formatRp(br);
      if (elWrap) elWrap.style.display = ds > 0 ? 'block' : 'none';
    }

    rootEl.addEventListener('change', (ev) => {
      const ch = ev.target.getAttribute('data-change');
      if (ch === 'filter-ay') { E.setFilters({ academicYearId: ev.target.value }); rerender(); }
      else if (ch === 'filter-period') { E.setFilters({ period: ev.target.value }); rerender(); }
      else if (ch === 'tagihan-class') { ui.tagihanClass = ev.target.value; rerender(); }
      else if (ch === 'tagihan-status') { ui.tagihanStatus = ev.target.value; rerender(); }
      else if (ch === 'select-detail-student') { E.setSelectedStudent(ev.target.value); rerender(); }
      else if (ch === 'switch-wali-emp') { E.setActiveWali(ev.target.value); ui.waliStudentId = ''; rerender(); }
      else if (ch === 'wali-pick-stu') { ui.waliStudentId = ev.target.value; ui.waliBillId = ''; rerender(); }
      else if (ch === 'wali-pick-bill') { ui.waliBillId = ev.target.value; rerender(); }
      else if (ch === 'setor-metode') { ui.setorMetode = ev.target.value; rerender(); }
      else if (ch === 'tx-sumber') { ui.txSumber = ev.target.value; rerender(); }
      else if (ch === 'tx-status') { ui.txStatus = ev.target.value; rerender(); }
      else if (ch === 'arus-kat') { ui.arusKategori = ev.target.value; rerender(); }
      else if (ev.target.hasAttribute('data-kasir-nom') || ev.target.hasAttribute('data-kasir-disc') || ev.target.hasAttribute('data-portal-nom')) {
        rerender();
      }
      const ts = ev.target.getAttribute('data-toggle-setor');
      if (ts) {
        if (ev.target.checked) { if (!ui.setorSelectedIds.includes(ts)) ui.setorSelectedIds.push(ts); }
        else { ui.setorSelectedIds = ui.setorSelectedIds.filter((x) => x !== ts); }
        rerender();
      }
      const pChk = ev.target.getAttribute('data-portal-check');
      if (pChk) {
        ui.portalInputs[pChk] = ev.target.checked ? Number(ev.target.getAttribute('data-val')) : 0;
        rerender();
      }
      const pRek = ev.target.getAttribute('data-portal-rek');
      if (pRek) { ui.portalRekeningId = pRek; rerender(); }
      if (ev.target.getAttribute('data-file') === 'portal-bukti' && ev.target.files && ev.target.files[0]) {
        ui.portalBuktiName = ev.target.files[0].name;
        rerender();
      }
    });

    function rerenderPreservingFocus(el) {
      const key = el.getAttribute('data-input');
      const pos = el.selectionStart;
      rerender();
      const restored = rootEl.querySelector(`[data-input="${key}"]`);
      if (restored) {
        restored.focus();
        try { restored.setSelectionRange(pos, pos); } catch (_) {}
      }
    }
  }

  global.KomiteViews = {
    SCREEN_META,
    ui,
    icon3D,
    iconFlat,
    renderIcon,
    renderScreen,
    renderModal,
    bindEvents
  };
})(window);
