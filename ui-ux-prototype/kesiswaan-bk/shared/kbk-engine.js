(function (global) {
  'use strict';

  const SEED = global.KBK_SEED;
  const STORAGE_KEY = 'mandaapp_kbk_proto_v1';

  const SCREENS_23 = [
    { id: 'dashboard_kesiswaan', label: '1. Dashboard Kesiswaan', short: 'Kesiswaan', group: 'Dashboard', icon: 'dashboard' },
    { id: 'dashboard_wali', label: '2. Dashboard Wali Kelas', short: 'Wali / Ortu', group: 'Dashboard', icon: 'wali' },
    { id: 'dashboard_bk', label: '3. Dashboard Guru BK', short: 'Guru BK', group: 'Dashboard', icon: 'bk' },
    { id: 'dashboard_piket', label: '4. Dashboard Guru Piket', short: 'Guru Piket', group: 'Dashboard', icon: 'piket' },
    { id: 'kelas_binaan', label: '5. Kelas Binaan', short: 'Kelas Binaan', group: 'Siswa & Absensi', icon: 'kelas' },
    { id: 'detail_siswa', label: '6. Detail Profil Siswa', short: 'Profil Siswa', group: 'Siswa & Absensi', icon: 'siswa' },
    { id: 'riwayat_absensi', label: '7. Riwayat Absensi', short: 'Absensi', group: 'Siswa & Absensi', icon: 'absensi' },
    { id: 'form_koreksi_absensi', label: '8. Form Koreksi Absensi', short: 'Koreksi Absen', group: 'Siswa & Absensi', icon: 'koreksi' },
    { id: 'jadwal_piket', label: '9. Jadwal Guru Piket', short: 'Jadwal Piket', group: 'Piket & Izin', icon: 'jadwal' },
    { id: 'perizinan', label: '10. Perizinan Siswa', short: 'Perizinan', group: 'Piket & Izin', icon: 'izin' },
    { id: 'form_perizinan', label: '11. Form Perizinan', short: 'Ajukan Izin', group: 'Piket & Izin', icon: 'formIzin' },
    { id: 'kedisiplinan', label: '12. Kedisiplinan', short: 'Kedisiplinan', group: 'Disiplin & SP', icon: 'disiplin' },
    { id: 'riwayat_pelanggaran', label: '13. Riwayat Pelanggaran', short: 'Pelanggaran', group: 'Disiplin & SP', icon: 'riwayat' },
    { id: 'form_pelanggaran', label: '14. Form Pencatatan Pelanggaran', short: 'Catat Langgar', group: 'Disiplin & SP', icon: 'catat' },
    { id: 'surat_peringatan', label: '15. Surat Peringatan (SP)', short: 'Surat SP', group: 'Disiplin & SP', icon: 'sp' },
    { id: 'bimbingan_konseling', label: '16. Bimbingan Konseling', short: 'Konseling BK', group: 'Zona Privat BK', icon: 'bk' },
    { id: 'detail_konseling', label: '17. Detail Sesi Konseling', short: 'Sesi Privat', group: 'Zona Privat BK', icon: 'lock' },
    { id: 'home_visit', label: '18. Home Visit', short: 'Home Visit', group: 'Zona Privat BK', icon: 'homeVisit' },
    { id: 'psikotes_minat', label: '19. Psikotes & Minat', short: 'Psikotes', group: 'Asesmen & PT', icon: 'psikotes' },
    { id: 'detail_psikotes', label: '20. Detail Hasil Psikotes', short: 'Detail Psikotes', group: 'Asesmen & PT', icon: 'chart' },
    { id: 'penerimaan_pt', label: '21. Penerimaan PT', short: 'Penerimaan PT', group: 'Asesmen & PT', icon: 'pt' },
    { id: 'detail_penerimaan_pt', label: '22. Detail Penerimaan PT', short: 'Detail PT', group: 'Asesmen & PT', icon: 'detailPt' },
    { id: 'form_import', label: '23. Form Import Data', short: 'Import Excel', group: 'Asesmen & PT', icon: 'import' },
  ];

  // Role-specific primary navigation routes (tampak bersih per peran, tetap bisa uji proteksi privasi)
  const ROLE_MENU = {
    wakamad_kesiswaan: [
      'dashboard_kesiswaan', 'kelas_binaan', 'detail_siswa', 'riwayat_absensi', 'form_koreksi_absensi',
      'jadwal_piket', 'perizinan', 'form_perizinan', 'kedisiplinan', 'riwayat_pelanggaran', 'form_pelanggaran',
      'surat_peringatan', 'bimbingan_konseling', 'psikotes_minat', 'penerimaan_pt', 'detail_penerimaan_pt', 'form_import',
    ],
    wali_kelas: [
      'dashboard_wali', 'kelas_binaan', 'detail_siswa', 'riwayat_absensi', 'form_koreksi_absensi',
      'perizinan', 'form_perizinan', 'kedisiplinan', 'riwayat_pelanggaran', 'form_pelanggaran',
      'surat_peringatan', 'bimbingan_konseling', 'psikotes_minat',
    ],
    guru_piket: [
      'dashboard_piket', 'jadwal_piket', 'perizinan', 'form_perizinan',
      'riwayat_pelanggaran', 'form_pelanggaran', 'riwayat_absensi', 'detail_siswa',
    ],
    guru_mapel: [
      'riwayat_absensi', 'perizinan', 'kedisiplinan', 'riwayat_pelanggaran', 'form_pelanggaran', 'detail_siswa',
    ],
    guru_bk: [
      'dashboard_bk', 'kelas_binaan', 'detail_siswa', 'bimbingan_konseling', 'detail_konseling', 'home_visit',
      'psikotes_minat', 'detail_psikotes', 'kedisiplinan', 'surat_peringatan', 'penerimaan_pt', 'form_import',
    ],
    petugas_kesiswaan: [
      'dashboard_kesiswaan', 'kelas_binaan', 'detail_siswa', 'riwayat_absensi', 'jadwal_piket',
      'perizinan', 'form_perizinan', 'kedisiplinan', 'riwayat_pelanggaran', 'form_pelanggaran', 'surat_peringatan', 'penerimaan_pt', 'form_import',
    ],
    petugas_psikotes: [
      'psikotes_minat', 'detail_psikotes', 'form_import', 'detail_siswa', 'penerimaan_pt',
    ],
    petugas_pt: [
      'penerimaan_pt', 'detail_penerimaan_pt', 'form_import', 'kelas_binaan', 'detail_siswa', 'psikotes_minat',
    ],
    kepala_madrasah: [
      'dashboard_kesiswaan', 'kelas_binaan', 'detail_siswa', 'riwayat_absensi', 'kedisiplinan',
      'surat_peringatan', 'bimbingan_konseling', 'penerimaan_pt',
    ],
    admin: [
      'dashboard_kesiswaan', 'kelas_binaan', 'detail_siswa', 'riwayat_absensi', 'jadwal_piket',
      'kedisiplinan', 'surat_peringatan', 'psikotes_minat', 'penerimaan_pt', 'form_import',
    ],
    orang_tua: [
      'dashboard_wali', 'detail_siswa', 'riwayat_absensi', 'perizinan', 'kedisiplinan', 'surat_peringatan', 'penerimaan_pt',
    ],
  };

  function clone(o) {
    return JSON.parse(JSON.stringify(o));
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.students && parsed.spList) return parsed;
      }
    } catch (_e) { /* fallback */ }
    return clone({
      activeRoleId: 'wakamad_kesiswaan',
      selectedStudentId: 'stu-2',
      selectedCaseId: 'bk-1',
      selectedPsikotesStudentId: 'stu-2',
      selectedPtStudentId: 'stu-4',
      selectedParentStudentId: 'stu-2',
      unlockAllScreensMode: false,
      settings: {
        izinkanWaliLihatMinat: true,
        izinkanOrtuLihatMinat: true,
        integrasiEofficeSp: true,
        kirimWaPerizinan: true,
        ambangSp1: 25,
        ambangSp2: 50,
        ambangSp3: 80,
      },
      meta: SEED.meta,
      teachers: SEED.teachers,
      classes: SEED.classes,
      students: SEED.students,
      attendanceLogs: SEED.attendanceLogs,
      piketSchedule: SEED.piketSchedule,
      piketLogs: SEED.piketLogs,
      permissions: SEED.permissions,
      violationDict: SEED.violationDict,
      violations: SEED.violations,
      spList: SEED.spList,
      bkTopics: SEED.bkTopics,
      bkCases: SEED.bkCases,
      homeVisits: SEED.homeVisits,
      psikotes: SEED.psikotes,
      ptAcceptances: SEED.ptAcceptances,
      auditSensitifLog: SEED.auditSensitifLog,
      importPreview: null,
    });
  }

  let state = loadState();
  const listeners = [];

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_e) { /* ignore storage quota */ }
    listeners.forEach((fn) => {
      try { fn(getSnapshot()); } catch (_e2) { /* ignore */ }
    });
  }

  function esc(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function subscribe(fn) {
    listeners.push(fn);
    return function () {
      const idx = listeners.indexOf(fn);
      if (idx >= 0) listeners.splice(idx, 1);
    };
  }

  function resetDemo() {
    localStorage.removeItem(STORAGE_KEY);
    state = loadState();
    saveState();
    return getSnapshot();
  }

  function getActiveRole() {
    return SEED.roles.find((r) => r.id === state.activeRoleId) || SEED.roles[0];
  }

  function canViewBkSecret(roleId) {
    return (roleId || state.activeRoleId) === 'guru_bk';
  }

  function canViewPsikotesRaw(roleId) {
    const r = roleId || state.activeRoleId;
    return r === 'guru_bk' || r === 'petugas_psikotes';
  }

  function canViewPsikotesSummary(roleId) {
    const r = roleId || state.activeRoleId;
    if (canViewPsikotesRaw(r)) return true;
    if (r === 'wakamad_kesiswaan' || r === 'petugas_pt' || r === 'kepala_madrasah' || r === 'admin') return true;
    if (r === 'wali_kelas') return Boolean(state.settings.izinkanWaliLihatMinat);
    if (r === 'orang_tua') return Boolean(state.settings.izinkanOrtuLihatMinat);
    return false;
  }

  function getVisibleStudents() {
    const role = getActiveRole();
    if (role.id === 'wali_kelas') {
      return state.students.filter((s) => s.classId === role.classId);
    }
    if (role.id === 'orang_tua') {
      const ids = role.parentStudentIds || [];
      return state.students.filter((s) => ids.includes(s.id));
    }
    return state.students;
  }

  function getStudentById(id) {
    return state.students.find((s) => s.id === id) || state.students[0];
  }

  function getStudentPoints(studentId) {
    return state.violations
      .filter((v) => v.studentId === studentId)
      .reduce((acc, v) => acc + Number(v.poin || 0), 0);
  }

  function getStudentRisk(student) {
    const poin = getStudentPoints(student.id);
    const lates = Number(student.lateCount30d || 0);
    const alphas = Number(student.alphaCount30d || 0);
    const composite = poin + lates * 3 + alphas * 6;
    if (composite >= 35 || poin >= state.settings.ambangSp1) {
      return { level: 'Prioritas Tinggi', badgeClass: 'b-err', score: composite, desc: 'Disarankan koordinasi segera dengan Wali Kelas & Guru BK (alat bantu pantau).' };
    }
    if (composite >= 18) {
      return { level: 'Perlu Perhatian', badgeClass: 'b-warn', score: composite, desc: 'Pola kehadiran/kedisiplinan mulai meningkat dalam 30 hari terakhir.' };
    }
    return { level: 'Aman / Terkendali', badgeClass: 'b-ok', score: composite, desc: 'Kehadiran dan kedisiplinan dalam batas wajar.' };
  }

  function getAccessibleScreens() {
    if (state.unlockAllScreensMode) {
      return SCREENS_23.map((s) => s.id);
    }
    return ROLE_MENU[state.activeRoleId] || ROLE_MENU.wakamad_kesiswaan;
  }

  function getMetrics() {
    const vis = getVisibleStudents();
    const visIds = new Set(vis.map((s) => s.id));
    const logsToday = state.attendanceLogs.filter((a) => visIds.has(a.studentId));
    const hadir = logsToday.filter((a) => a.statusFinal === 'Hadir' || a.statusFinal === 'Terlambat').length;
    const correctedCount = logsToday.filter((a) => a.statusAsli !== a.statusFinal).length;
    const openPermissions = state.permissions.filter((p) => visIds.has(p.studentId) && (p.status === 'sedang_keluar' || p.status === 'terlambat_kembali'));
    const lateReturnCount = state.permissions.filter((p) => visIds.has(p.studentId) && p.status === 'terlambat_kembali').length;
    const activeSp = state.spList.filter((sp) => visIds.has(sp.studentId) && sp.status !== 'selesai');
    const openBkCases = state.bkCases.filter((c) => visIds.has(c.studentId) && c.status !== 'selesai');
    const xiiStudents = state.students.filter((s) => s.className.startsWith('XII'));
    const acceptedUniqueXii = new Set(state.ptAcceptances.filter((p) => p.status !== 'mengundurkan_diri').map((p) => p.studentId)).size;

    return {
      visibleStudentCount: vis.length,
      hadirCount: hadir,
      correctedCount,
      openPermsCount: openPermissions.length,
      lateReturnCount,
      totalViolations: state.violations.filter((v) => visIds.has(v.studentId)).length,
      activeSpCount: activeSp.length,
      openBkCount: openBkCases.length,
      psikotesCount: state.psikotes.length,
      ptOfferCount: state.ptAcceptances.length,
      ptUniqueStudentCount: acceptedUniqueXii,
      totalXiiCount: xiiStudents.length,
    };
  }

  function addAudit(modul, aksi) {
    const role = getActiveRole();
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    state.auditSensitifLog.unshift({
      id: 'aud-' + Date.now(),
      waktu: `08 Des 2026 • ${hh}:${mm}`,
      user: role.userName,
      role: role.label,
      modul,
      aksi,
    });
    if (state.auditSensitifLog.length > 25) state.auditSensitifLog.length = 25;
  }

  function setRole(roleId) {
    if (!SEED.roles.some((r) => r.id === roleId)) return getActiveRole();
    state.activeRoleId = roleId;
    const vis = getVisibleStudents();
    if (vis.length > 0 && !vis.some((s) => s.id === state.selectedStudentId)) {
      state.selectedStudentId = vis[0].id;
    }
    if (roleId === 'orang_tua') {
      state.selectedParentStudentId = (getActiveRole().parentStudentIds || ['stu-2'])[0];
      state.selectedStudentId = state.selectedParentStudentId;
    }
    saveState();
    return getActiveRole();
  }

  function toggleAllScreensMode(flag) {
    state.unlockAllScreensMode = Boolean(flag);
    saveState();
  }

  function selectStudent(studentId) {
    state.selectedStudentId = studentId;
    saveState();
  }

  function selectCase(caseId) {
    state.selectedCaseId = caseId;
    const role = getActiveRole();
    const c = state.bkCases.find((x) => x.id === caseId);
    const stu = c ? getStudentById(c.studentId) : null;
    if (c && stu) {
      addAudit(
        'BK Konseling Rahasia',
        canViewBkSecret(role.id)
          ? `Membuka Sesi Privat (${stu.fullName})`
          : `[DIBLOKIR] Percobaan akses sesi privat (${stu.fullName})`
      );
    }
    saveState();
  }

  function selectPsikotesStudent(studentId) {
    state.selectedPsikotesStudentId = studentId;
    const stu = getStudentById(studentId);
    addAudit('Psikotes & Minat', `Membuka detail asesmen (${stu ? stu.fullName : studentId})`);
    saveState();
  }

  function selectPtStudent(studentId) {
    state.selectedPtStudentId = studentId;
    saveState();
  }

  function submitKoreksiAbsensi(payload) {
    const stu = getStudentById(payload.studentId);
    let rec = state.attendanceLogs.find((a) => a.studentId === payload.studentId && a.tanggal === payload.tanggal);
    const role = getActiveRole();
    if (!rec) {
      rec = {
        id: 'att-' + Date.now(),
        studentId: payload.studentId,
        tanggal: payload.tanggal,
        scanGerbangStatus: 'Belum Scan (Dipertahankan)',
        jurnalMapelAsli: 'Catatan asli guru mapel tetap utuh',
        statusAsli: 'Alpa',
        statusFinal: payload.statusSesudah,
        sumberFinal: 'koreksi_wali',
        koreksiOleh: role.userName,
        waktuKoreksi: '08 Des 2026 • Baru saja',
        alasanKoreksi: payload.alasan,
      };
      state.attendanceLogs.unshift(rec);
    } else {
      rec.statusFinal = payload.statusSesudah;
      rec.sumberFinal = 'koreksi_wali';
      rec.koreksiOleh = role.userName;
      rec.waktuKoreksi = '08 Des 2026 • Baru saja';
      rec.alasanKoreksi = payload.alasan;
    }
    if (payload.tanggal === state.meta.tanggalHariIni && stu) {
      stu.statusHariIni = payload.statusSesudah;
    }
    addAudit('Koreksi Absensi', `Asli "${rec.statusAsli}" tetap utuh; Status Final -> "${payload.statusSesudah}" (${stu.fullName})`);
    saveState();
    return rec;
  }

  function addPiketSlot(payload) {
    const emp = state.teachers.find((t) => t.id === payload.employeeId);
    const conflict = emp && emp.teachingDays.includes(Number(payload.hariKe));
    const dup = state.piketSchedule.some((p) => p.hariKe === Number(payload.hariKe) && p.shift === payload.shift && p.employeeId === payload.employeeId);
    if (dup) {
      return { ok: false, error: `${emp ? emp.name : 'Guru'} sudah terjadwal di hari & shift yang sama.` };
    }
    const hariMap = { 1: 'Senin', 2: 'Selasa', 3: 'Rabu', 4: 'Kamis', 5: 'Jumat', 6: 'Sabtu' };
    const slot = {
      id: 'pkt-' + Date.now(),
      hariKe: Number(payload.hariKe),
      hariNama: hariMap[Number(payload.hariKe)] || 'Senin',
      shift: payload.shift,
      employeeId: payload.employeeId,
      pos: payload.pos,
      statusSyncLkh: conflict ? 'Warning Bentrok KBM (Perlu Tukar)' : 'Tersinkron LKH',
    };
    state.piketSchedule.push(slot);
    saveState();
    return { ok: true, slot, warning: conflict ? `Perhatian: ${emp.name} tercatat memiliki jadwal KBM di hari ${slot.hariNama} (${emp.kbmSlots}).` : null };
  }

  function addPermission(payload) {
    const stu = getStudentById(payload.studentId);
    const role = getActiveRole();
    const labelMap = {
      tidak_masuk: 'Tidak Masuk Madrasah',
      keluar_madrasah: 'Keluar Lingkungan Madrasah',
      tinggalkan_jam_pelajaran: 'Tinggalkan Jam Pelajaran',
    };
    const isOut = payload.jenis !== 'tidak_masuk';
    const item = {
      id: 'izn-' + Date.now(),
      studentId: payload.studentId,
      tanggal: payload.tanggal || state.meta.tanggalHariIni,
      jenis: payload.jenis,
      jenisLabel: labelMap[payload.jenis] || payload.jenis,
      alasan: payload.alasan,
      jamKeluar: isOut ? (payload.jamKeluar || '10:30') : '-',
      estimasiKembali: isOut ? (payload.estimasiKembali || '11:30') : '-',
      jamKembaliAktual: isOut ? null : '-',
      status: isOut ? 'sedang_keluar' : 'disetujui',
      penyetuju: role.userName,
      lampiran: payload.lampiran || (isOut ? 'Kartu_Izin_Digital' : 'Surat_Izin_Ortu'),
    };
    state.permissions.unshift(item);
    if (payload.jenis === 'tidak_masuk' && stu) {
      stu.statusHariIni = 'Izin';
    }
    saveState();
    return item;
  }

  function markPermissionReturned(permId) {
    const p = state.permissions.find((x) => x.id === permId);
    if (!p) return null;
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    p.status = 'kembali';
    p.jamKembaliAktual = `${hh}:${mm} WITA`;
    saveState();
    return p;
  }

  function addViolation(payload) {
    const dict = state.violationDict.find((d) => d.id === payload.dictId) || state.violationDict[0];
    const stu = getStudentById(payload.studentId);
    const role = getActiveRole();
    const entry = {
      id: 'v-' + Date.now(),
      studentId: payload.studentId,
      dictId: dict.id,
      namaPelanggaran: dict.nama,
      tingkat: dict.tingkat,
      poin: dict.poin,
      tanggal: state.meta.tanggalHariIni,
      pelapor: role.userName,
      lokasi: payload.lokasi || 'Area Madrasah',
      tindakLanjut: payload.tindakLanjut || dict.pedoman,
      status: payload.rujukBk ? 'dirujuk_bk' : 'pembinaan_wali',
    };
    state.violations.unshift(entry);
    if (payload.rujukBk) {
      state.bkCases.unshift({
        id: 'bk-' + Date.now(),
        studentId: payload.studentId,
        topicId: 'top-1',
        konselorName: 'Siti Aminah, S.Pd',
        sumberRujukan: role.label,
        tanggalMasuk: state.meta.tanggalHariIni,
        prioritas: dict.tingkat === 'berat' ? 'tinggi' : 'sedang',
        status: 'terbuka',
        kerahasiaan: 'Rahasia',
        judulUmum: `Rujukan Pembinaan: ${dict.kategori}`,
        statusKoordinasiPublik: `Rujukan baru dari ${role.label} menunggu jadwal konseling awal.`,
        sesiList: [],
      });
    }
    saveState();
    return { entry, studentName: stu.fullName };
  }

  function createSp(payload) {
    const stu = getStudentById(payload.studentId);
    const seq = 436 + state.spList.length;
    const role = getActiveRole();
    const sp = {
      id: 'sp-' + Date.now(),
      studentId: payload.studentId,
      jenis: payload.jenis,
      nomorSurat: state.settings.integrasiEofficeSp
        ? `B-${seq}/Ma.18.04.02/PP.00.6/12/2026`
        : `SP-KBK/${seq}/XII/2026`,
      tanggalTerbit: state.meta.tanggalHariIni,
      tanggalPanggil: payload.tanggalPanggil || '2026-12-12 • 09:00 WITA',
      lokasi: payload.lokasi || 'Ruang Wakamad Kesiswaan',
      alasan: payload.alasan,
      status: payload.langsungTerbit ? 'terbit' : 'menunggu_ttd',
      penandatangan: role.userName,
      ortuResponStatus: 'belum_respon',
      ortuResponCatatan: '',
    };
    state.spList.unshift(sp);
    addAudit('Surat Peringatan', `Menerbitkan ${sp.jenis} (${stu.fullName}) - ${sp.nomorSurat}`);
    saveState();
    return sp;
  }

  function approveSp(spId) {
    const sp = state.spList.find((x) => x.id === spId);
    if (!sp) return null;
    sp.status = 'terbit';
    addAudit('Surat Peringatan', `Menyetujui & menerbitkan ${sp.nomorSurat}`);
    saveState();
    return sp;
  }

  function respondSpOrtu(spId, responStatus, catatan) {
    const sp = state.spList.find((x) => x.id === spId);
    if (!sp) return null;
    sp.ortuResponStatus = responStatus;
    sp.ortuResponCatatan = catatan || '';
    saveState();
    return sp;
  }

  function addBkSession(payload) {
    if (!canViewBkSecret()) return { ok: false, error: 'Akses ditolak: hanya Guru BK berizin yang dapat menulis catatan sesi privat.' };
    const c = state.bkCases.find((x) => x.id === payload.caseId);
    if (!c) return { ok: false, error: 'Kasus BK tidak ditemukan.' };
    c.sesiList.push({
      id: 'sesi-' + Date.now(),
      tanggal: `${state.meta.tanggalHariIni} • Sesi Baru`,
      metode: payload.metode || 'Tatap Muka Individual',
      catatanPrivat: `[KONFIDENSIAL KONSELOR] ${payload.catatanPrivat}`,
      rencanaTindakLanjutUmum: payload.rencanaTindakLanjutUmum,
    });
    if (payload.statusKasus) c.status = payload.statusKasus;
    c.statusKoordinasiPublik = payload.statusKoordinasiPublik || c.statusKoordinasiPublik;
    addAudit('BK Konseling Rahasia', `Menambah sesi konseling rahasia untuk kasus ${c.id}`);
    saveState();
    return { ok: true };
  }

  function addHomeVisit(payload) {
    if (!canViewBkSecret()) return { ok: false, error: 'Hanya Guru BK / Tim Binaan berizin yang dapat mencatat Home Visit rahasia.' };
    const stu = getStudentById(payload.studentId);
    const hv = {
      id: 'hv-' + Date.now(),
      caseId: payload.caseId || 'bk-1',
      studentId: payload.studentId,
      tanggal: payload.tanggal || state.meta.tanggalHariIni,
      tim: payload.tim || 'Siti Aminah, S.Pd (BK) & Wali Kelas',
      pihakDitemui: payload.pihakDitemui,
      alamat: payload.alamat || 'Alamat Orang Tua (Disamarkan di UI)',
      rekomendasiUmum: payload.rekomendasiUmum,
      laporanPrivat: `[KONFIDENSIAL] ${payload.laporanPrivat}`,
      lampiranTerproteksi: 'HV_Doc_Protected_New.enc',
    };
    state.homeVisits.unshift(hv);
    addAudit('BK Home Visit', `Mencatat Home Visit terproteksi (${stu.fullName})`);
    saveState();
    return { ok: true, hv };
  }

  function addPtAcceptance(payload) {
    const stu = getStudentById(payload.studentId);
    if (payload.isFinal) {
      state.ptAcceptances.forEach((p) => { if (p.studentId === payload.studentId) p.isFinal = false; });
    }
    const item = {
      id: 'pt-' + Date.now(),
      studentId: payload.studentId,
      jalur: payload.jalur,
      namaKampus: payload.namaKampus,
      jenisKampus: payload.jenisKampus || 'PTN',
      prodi: payload.prodi,
      status: payload.status || 'diterima',
      isFinal: Boolean(payload.isFinal),
      beasiswa: payload.beasiswa || 'Reguler',
      tahun: '2026',
    };
    state.ptAcceptances.unshift(item);
    saveState();
    return { item, studentName: stu.fullName };
  }

  function setPtFinalChoice(ptId) {
    const target = state.ptAcceptances.find((p) => p.id === ptId);
    if (!target) return null;
    state.ptAcceptances.forEach((p) => {
      if (p.studentId === target.studentId) p.isFinal = p.id === ptId;
    });
    target.status = 'registrasi_ulang';
    saveState();
    return target;
  }

  function loadImportPreview(kind) {
    if (kind === 'psikotes') {
      state.importPreview = {
        kind: 'psikotes',
        fileName: 'Hasil_Psikotes_Batch_XII_2026.xlsx',
        rows: [
          { rowNo: 1, nisn: '0098112203', namaFile: 'Bima Santoso', matchedStudentId: 'stu-3', matchedClass: 'X IPA 1', iq: 112, gayaBelajar: 'Kinestetik-Visual', riasec: 'R-C-E', mbti: 'ESTP', rekomendasi: 'Teknik Sipil / Manajemen', valid: true, note: 'Cocok via NISN' },
          { rowNo: 2, nisn: '0077223306', namaFile: 'Dimas Nugroho', matchedStudentId: 'stu-6', matchedClass: 'XII IPA 1', iq: 116, gayaBelajar: 'Visual', riasec: 'I-R-E', mbti: 'ISTJ', rekomendasi: 'Teknik Sipil / Arsitektur', valid: true, note: 'Cocok via NISN' },
          { rowNo: 3, nisn: '0099990000', namaFile: 'Fajar Hidayat (Salah Ketik NISN)', matchedStudentId: null, matchedClass: '-', iq: 109, gayaBelajar: 'Auditori', riasec: 'S-E-C', mbti: 'ESFJ', rekomendasi: '-', valid: false, note: 'NISN tidak ditemukan di Data Master Siswa' },
        ],
      };
    } else {
      state.importPreview = {
        kind: 'penerimaan_pt',
        fileName: 'Rekap_Kelulusan_SNBT_PTKIN_2026.xlsx',
        rows: [
          { rowNo: 1, nisn: '0077223306', namaFile: 'Dimas Nugroho', matchedStudentId: 'stu-6', matchedClass: 'XII IPA 1', jalur: 'Mandiri PTN', kampus: 'Universitas Brawijaya', prodi: 'Teknik Pengairan', jenisKampus: 'PTN', valid: true, note: 'Cocok via NISN (Tambah Opsi Multi-Lulus)' },
          { rowNo: 2, nisn: '0077223304', namaFile: 'Hana Salsabila', matchedStudentId: 'stu-4', matchedClass: 'XII IPA 1', jalur: 'UM-PTKIN', kampus: 'UIN Malang', prodi: 'Farmasi', jenisKampus: 'PTKIN', valid: true, note: 'Cocok via NISN' },
          { rowNo: 3, nisn: '0000001234', namaFile: 'Siswa Non-XII / Belum Valid', matchedStudentId: null, matchedClass: '-', jalur: 'SNBT', kampus: 'UNRAM', prodi: 'Biologi', jenisKampus: 'PTN', valid: false, note: 'Siswa tidak terdaftar di kelas XII aktif' },
        ],
      };
    }
    saveState();
    return state.importPreview;
  }

  function commitImportPreview() {
    if (!state.importPreview) return 0;
    const validRows = state.importPreview.rows.filter((r) => r.valid && r.matchedStudentId);
    if (state.importPreview.kind === 'psikotes') {
      validRows.forEach((r) => {
        const existing = state.psikotes.find((p) => p.studentId === r.matchedStudentId);
        const obj = {
          id: 'psi-' + Date.now() + '-' + r.rowNo,
          studentId: r.matchedStudentId,
          tanggalTes: state.meta.tanggalHariIni,
          lembaga: 'Import Excel Terverifikasi',
          iqSkor: r.iq,
          iqKategori: r.iq >= 120 ? 'Superior' : 'Cerdas / Rata-rata Atas',
          gayaBelajar: r.gayaBelajar,
          bakat: 'Hasil Impor Terverifikasi',
          riasec: r.riasec,
          mbti: r.mbti,
          rekomendasiJurusan: r.rekomendasi,
          catatanKonselor: 'Data diimpor melalui pratinjau Excel & dicocokkan NISN.',
        };
        if (existing) Object.assign(existing, obj);
        else state.psikotes.unshift(obj);
      });
      addAudit('Import Psikotes', `Mengimpor ${validRows.length} data hasil psikotes valid`);
    } else {
      validRows.forEach((r) => {
        state.ptAcceptances.unshift({
          id: 'pt-' + Date.now() + '-' + r.rowNo,
          studentId: r.matchedStudentId,
          jalur: r.jalur,
          namaKampus: r.kampus,
          jenisKampus: r.jenisKampus,
          prodi: r.prodi,
          status: 'lulus',
          isFinal: false,
          beasiswa: 'Impor Excel',
          tahun: '2026',
        });
      });
      addAudit('Import Penerimaan PT', `Mengimpor ${validRows.length} kelulusan PT kelas XII valid`);
    }
    state.importPreview = null;
    saveState();
    return validRows.length;
  }

  function getSnapshot() {
    return {
      state,
      roles: SEED.roles,
      screensMeta: SCREENS_23,
      activeRole: getActiveRole(),
      accessibleScreens: getAccessibleScreens(),
      visibleStudents: getVisibleStudents(),
      metrics: getMetrics(),
    };
  }

  global.KbkEngine = {
    SCREENS_23,
    ROLES: SEED.roles,
    subscribe,
    resetDemo,
    esc,
    getSnapshot,
    getStudentById,
    getStudentPoints,
    getStudentRisk,
    canViewBkSecret,
    canViewPsikotesRaw,
    canViewPsikotesSummary,
    setRole,
    toggleAllScreensMode,
    selectStudent,
    selectCase,
    selectPsikotesStudent,
    selectPtStudent,
    submitKoreksiAbsensi,
    addPiketSlot,
    addPermission,
    markPermissionReturned,
    addViolation,
    createSp,
    approveSp,
    respondSpOrtu,
    addBkSession,
    addHomeVisit,
    addPtAcceptance,
    setPtFinalChoice,
    loadImportPreview,
    commitImportPreview,
  };
})(window);
