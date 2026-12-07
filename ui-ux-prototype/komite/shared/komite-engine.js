/**
 * Komite MandaApp - Engine Logika Keuangan, RBAC & Simulasi Transaksi (TAHAP 5)
 * Memastikan:
 * 1. Pemisahan Tagihan Bruto vs Kas Riil
 * 2. Pemisahan Kas Wali Kelas vs Kas Bendahara (Anti-Double Counting Penyetoran)
 * 3. Portal Orang Tua: Upload bukti != otomatis sah (wajib verifikasi komite -> buka kuitansi)
 * 4. Audit trail wajib untuk diskon, verifikasi, koreksi/batal (tanpa hapus permanen)
 */
(function (global) {
  'use strict';

  const { STORAGE_KEY, ROLES, SNP_CATEGORIES, createSeedState } = global.KOMITE_SEED;

  let memoryFallback = null;
  let listeners = [];
  let activeRoleId = 'bendahara_komite';
  let activeWaliEmployeeId = 'emp-wali-1';
  let activeParentUserId = 'usr-ortu-1';
  let activeParentStudentId = 'stu-01';
  let activeAcademicYearFilter = 'ALL'; // 'ALL' | 'ay-2026' | 'ay-2025'
  let activePeriodFilter = 'ALL'; // 'ALL' | '2026-12' | '2026-11'
  let selectedStudentDetailId = 'stu-01';

  function readStorage() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.meta && Array.isArray(parsed.tagihanSiswa)) return parsed;
      }
    } catch (_) {}
    if (!memoryFallback) memoryFallback = createSeedState();
    return memoryFallback;
  }

  function writeStorage(state) {
    memoryFallback = state;
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  let state = readStorage();

  function notify() {
    writeStorage(state);
    listeners.forEach((fn) => {
      try { fn(getPublicSnapshot()); } catch (e) { console.error(e); }
    });
  }

  function formatRp(num) {
    const val = Math.round(Number(num) || 0);
    const sign = val < 0 ? '-' : '';
    return sign + 'Rp' + Math.abs(val).toLocaleString('id-ID');
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function nowStamp() {
    return '2026-12-07 ' + new Date().toTimeString().slice(0, 5);
  }

  function nextSeq(key) {
    state.meta[key] = (state.meta[key] || 0) + 1;
    return String(state.meta[key]).padStart(4, '0');
  }

  function getActiveRole() {
    return ROLES.find((r) => r.id === activeRoleId) || ROLES[0];
  }

  function setRole(roleId) {
    if (!ROLES.some((r) => r.id === roleId)) return;
    activeRoleId = roleId;
    if (roleId === 'wali_kelas') {
      const firstStu = state.studentProfiles.find((s) => {
        const cls = state.classes.find((c) => c.id === s.classId);
        return cls && cls.homeroomTeacherId === activeWaliEmployeeId;
      });
      if (firstStu) selectedStudentDetailId = firstStu.id;
    } else if (roleId === 'orang_tua') {
      const linked = getLinkedStudentsForParent();
      if (linked.length && !linked.some((s) => s.id === activeParentStudentId)) {
        activeParentStudentId = linked[0].id;
      }
      selectedStudentDetailId = activeParentStudentId;
    }
    notify();
  }

  function setActiveWali(empId) {
    activeWaliEmployeeId = empId;
    notify();
  }

  function setActiveParentStudent(studentId) {
    activeParentStudentId = studentId;
    selectedStudentDetailId = studentId;
    notify();
  }

  function setFilters({ academicYearId, period }) {
    if (academicYearId !== undefined) activeAcademicYearFilter = academicYearId;
    if (period !== undefined) activePeriodFilter = period;
    notify();
  }

  function setSelectedStudent(studentId) {
    selectedStudentDetailId = studentId;
    notify();
  }

  // RBAC Matrix Mirror (TAHAP 2)
  function can(capability) {
    const r = activeRoleId;
    switch (capability) {
      case 'view_dashboard': return r !== 'orang_tua';
      case 'view_tagihan': return true;
      case 'edit_tagihan': return r === 'bendahara_komite';
      case 'use_kasir': return r === 'bendahara_komite' || r === 'kasir_komite';
      case 'give_discount':
        if (r === 'bendahara_komite') return true;
        if (r === 'kasir_komite') return Boolean(state.pengaturan.kasirBolehDiskon);
        return false;
      case 'max_discount_pct':
        if (r === 'bendahara_komite') return 100;
        if (r === 'kasir_komite') return state.pengaturan.kasirBolehDiskon ? (state.pengaturan.maksDiskonKasirPersen || 20) : 0;
        return 0;
      case 'view_transaksi': return r !== 'orang_tua';
      case 'koreksi_transaksi': return r === 'bendahara_komite';
      case 'verify_online': return r === 'bendahara_komite' || r === 'kasir_komite';
      case 'use_wali_payment': return r === 'wali_kelas' || r === 'bendahara_komite';
      case 'submit_setoran_wali': return r === 'wali_kelas' || r === 'bendahara_komite';
      case 'confirm_setoran_wali': return r === 'bendahara_komite';
      case 'view_arus_kas': return r === 'bendahara_komite' || r === 'kepala_madrasah';
      case 'edit_arus_kas': return r === 'bendahara_komite';
      case 'view_laporan': return r === 'bendahara_komite' || r === 'kepala_madrasah' || r === 'wali_kelas';
      case 'view_pengaturan': return r === 'bendahara_komite' || r === 'admin' || r === 'kepala_madrasah';
      case 'edit_pengaturan_keuangan': return r === 'bendahara_komite';
      case 'toggle_modul_admin': return r === 'admin';
      case 'use_portal_ortu': return r === 'orang_tua' || r === 'bendahara_komite' || r === 'admin';
      case 'export_excel': return r === 'bendahara_komite' || r === 'kepala_madrasah';
      default: return false;
    }
  }

  function getAccessibleScreens() {
    const r = activeRoleId;
    if (r === 'orang_tua') {
      return ['portal_ortu', 'detail_siswa'];
    }
    if (r === 'wali_kelas') {
      return ['dashboard', 'tagihan', 'detail_siswa', 'wali_form', 'wali_riwayat', 'wali_setor', 'laporan'];
    }
    if (r === 'kasir_komite') {
      return ['dashboard', 'tagihan', 'detail_siswa', 'kasir', 'transaksi', 'verifikasi_ortu'];
    }
    if (r === 'kepala_madrasah') {
      return ['dashboard', 'tagihan', 'detail_siswa', 'transaksi', 'wali_setor', 'verifikasi_ortu', 'arus_kas', 'laporan', 'pengaturan'];
    }
    if (r === 'admin') {
      return ['dashboard', 'tagihan', 'detail_siswa', 'transaksi', 'pengaturan'];
    }
    // bendahara_komite sees all 12 screens + Portal Ortu preview tab if desired
    return [
      'dashboard', 'tagihan', 'detail_siswa', 'kasir',
      'wali_form', 'wali_riwayat', 'wali_setor',
      'transaksi', 'verifikasi_ortu', 'arus_kas', 'laporan', 'pengaturan', 'portal_ortu'
    ];
  }

  function getScopedClasses() {
    if (activeRoleId === 'wali_kelas') {
      return state.classes.filter((c) => c.homeroomTeacherId === activeWaliEmployeeId);
    }
    return state.classes;
  }

  function getScopedStudents() {
    if (activeRoleId === 'wali_kelas') {
      const clsIds = new Set(getScopedClasses().map((c) => c.id));
      return state.studentProfiles.filter((s) => clsIds.has(s.classId));
    }
    if (activeRoleId === 'orang_tua') {
      return getLinkedStudentsForParent();
    }
    return state.studentProfiles;
  }

  function getLinkedStudentsForParent() {
    const links = state.parentLinks.filter((l) => l.userId === activeParentUserId);
    const ids = new Set(links.map((l) => l.studentId));
    return state.studentProfiles.filter((s) => ids.has(s.id));
  }

  function matchFilters(academicYearId, tanggal) {
    if (activeAcademicYearFilter !== 'ALL' && academicYearId && academicYearId !== activeAcademicYearFilter) return false;
    if (activePeriodFilter !== 'ALL' && tanggal && !String(tanggal).startsWith(activePeriodFilter)) return false;
    return true;
  }

  function getDashboardMetrics() {
    const bills = state.tagihanSiswa.filter((b) =>
      activeAcademicYearFilter === 'ALL' ? true : b.academicYearId === activeAcademicYearFilter
    );

    const sumCat = (cat) => {
      const list = bills.filter((b) => b.kategori === cat && b.status !== 'nonaktif_mutasi');
      return {
        tagihan: list.reduce((s, b) => s + b.nominalNetto, 0),
        terbayar: list.reduce((s, b) => s + b.nominalTerbayar, 0),
        tunggakan: list.reduce((s, b) => s + b.sisaTagihan, 0),
        countLunas: list.filter((b) => b.status === 'lunas').length,
        countTotal: list.length
      };
    };

    const dspt = sumCat('DSPT');
    const spp = sumCat('SPP');
    const du = sumCat('DAFTAR_ULANG');

    const kasEntries = state.arusKas.filter((a) => matchFilters(a.academicYearId, a.tanggal));
    const totalPemasukan = kasEntries.filter((a) => a.jenisMutasi === 'pemasukan' && a.isPendapatanRiil).reduce((s, a) => s + a.nominal, 0);
    const totalPengeluaran = kasEntries.filter((a) => a.jenisMutasi === 'pengeluaran').reduce((s, a) => s + a.nominal, 0);
    const totalKoreksiOut = kasEntries.filter((a) => a.jenisMutasi === 'koreksi').reduce((s, a) => s + a.nominal, 0);

    const saldoKasTotal = (activeAcademicYearFilter === 'ALL' && activePeriodFilter === 'ALL' ? state.meta.saldoAwal : 0) + totalPemasukan - totalPengeluaran - totalKoreksiOut;

    // Custody calculation from live un-deposited wali kelas valid receipts
    const waliHeldTx = state.transaksi.filter((t) =>
      t.statusPembayaran === 'sah' &&
      t.sumber === 'wali_kelas' &&
      (t.custodyStatus === 'di_wali_kelas' || t.custodyStatus === 'menunggu_setoran')
    );
    const kasWaliBelumDisetor = state.transaksi
      .filter((t) => t.statusPembayaran === 'sah' && t.sumber === 'wali_kelas' && t.custodyStatus === 'di_wali_kelas')
      .reduce((s, t) => s + t.totalBayar, 0);
    const kasWaliMenungguKonfirmasi = state.transaksi
      .filter((t) => t.statusPembayaran === 'sah' && t.sumber === 'wali_kelas' && t.custodyStatus === 'menunggu_setoran')
      .reduce((s, t) => s + t.totalBayar, 0);
    const kasWaliTotal = waliHeldTx.reduce((s, t) => s + t.totalBayar, 0);
    const kasBendahara = saldoKasTotal - kasWaliTotal;

    const totalSetoranDikonfirmasi = state.setoranWali
      .filter((sw) => sw.status === 'diterima')
      .reduce((s, sw) => s + sw.totalNominal, 0);

    const pendingOnlineTx = state.transaksi.filter((t) => t.statusPembayaran === 'menunggu_verifikasi');
    const pendingSetoran = state.setoranWali.filter((sw) => sw.status === 'menunggu_konfirmasi');

    return {
      dspt,
      spp,
      du,
      saldoAwal: state.meta.saldoAwal,
      totalPemasukan,
      totalPengeluaran,
      totalKoreksiOut,
      saldoKasTotal,
      kasBendahara,
      kasWaliTotal,
      kasWaliBelumDisetor,
      kasWaliMenungguKonfirmasi,
      totalSetoranDikonfirmasi,
      pendingOnlineCount: pendingOnlineTx.length,
      pendingOnlineNominal: pendingOnlineTx.reduce((s, t) => s + t.totalBayar, 0),
      pendingSetoranCount: pendingSetoran.length,
      pendingSetoranNominal: pendingSetoran.reduce((s, sw) => s + sw.totalNominal, 0)
    };
  }

  function getStudentSummary(studentId) {
    const stu = state.studentProfiles.find((s) => s.id === studentId);
    if (!stu) return null;
    const cls = state.classes.find((c) => c.id === stu.classId);
    const wali = cls ? state.employees.find((e) => e.id === cls.homeroomTeacherId) : null;
    const link = state.parentLinks.find((l) => l.studentId === stu.id);
    const bills = state.tagihanSiswa.filter((b) => b.studentId === stu.id);
    const txs = state.transaksi.filter((t) => t.studentId === stu.id);
    const totalTagihan = bills.reduce((s, b) => s + b.nominalNetto, 0);
    const totalTerbayar = bills.reduce((s, b) => s + b.nominalTerbayar, 0);
    const totalSisa = bills.reduce((s, b) => s + b.sisaTagihan, 0);
    const pendingNominal = txs.filter((t) => t.statusPembayaran === 'menunggu_verifikasi').reduce((s, t) => s + t.totalBayar, 0);
    return {
      student: stu,
      classObj: cls,
      waliKelas: wali,
      parentLink: link,
      bills,
      dsptBills: bills.filter((b) => b.kategori === 'DSPT'),
      sppBills: bills.filter((b) => b.kategori === 'SPP'),
      duBills: bills.filter((b) => b.kategori === 'DAFTAR_ULANG'),
      transactions: txs,
      totalTagihan,
      totalTerbayar,
      totalSisa,
      pendingNominal
    };
  }

  function getWaliKelasSummary(empId) {
    const targetEmpId = empId || activeWaliEmployeeId;
    const emp = state.employees.find((e) => e.id === targetEmpId);
    const ownedClasses = state.classes.filter((c) => c.homeroomTeacherId === targetEmpId);
    const ownedClassIds = new Set(ownedClasses.map((c) => c.id));
    const students = state.studentProfiles.filter((s) => ownedClassIds.has(s.classId));
    const txs = state.transaksi.filter((t) => t.sumber === 'wali_kelas' && t.waliKelasId === targetEmpId);
    const belumDisetor = txs.filter((t) => t.statusPembayaran === 'sah' && t.custodyStatus === 'di_wali_kelas');
    const menungguKonfirmasi = txs.filter((t) => t.statusPembayaran === 'sah' && t.custodyStatus === 'menunggu_setoran');
    const sudahDisetor = txs.filter((t) => t.statusPembayaran === 'sah' && t.custodyStatus === 'disetor_bendahara');
    const setorBatches = state.setoranWali.filter((s) => s.waliKelasId === targetEmpId);

    return {
      employee: emp,
      classes: ownedClasses,
      students,
      transactions: txs,
      belumDisetorTx: belumDisetor,
      totalDiterima: txs.filter((t) => t.statusPembayaran === 'sah').reduce((s, t) => s + t.totalBayar, 0),
      totalBelumDisetor: belumDisetor.reduce((s, t) => s + t.totalBayar, 0),
      totalMenungguKonfirmasi: menungguKonfirmasi.reduce((s, t) => s + t.totalBayar, 0),
      totalSudahDisetor: sudahDisetor.reduce((s, t) => s + t.totalBayar, 0),
      setorBatches
    };
  }

  function getBkuLedger() {
    const entries = [...state.arusKas]
      .filter((a) => matchFilters(a.academicYearId, a.tanggal))
      .sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.nomorJurnal.localeCompare(b.nomorJurnal));

    let running = (activeAcademicYearFilter === 'ALL' && activePeriodFilter === 'ALL') ? state.meta.saldoAwal : 0;
    return entries.map((e) => {
      let debit = 0;
      let kredit = 0;
      if (e.jenisMutasi === 'pemasukan' && e.isPendapatanRiil) {
        debit = e.nominal;
        running += debit;
      } else if (e.jenisMutasi === 'pengeluaran' || e.jenisMutasi === 'koreksi') {
        kredit = e.nominal;
        running -= kredit;
      }
      // perpindahan_kas: debit=0, kredit=0 on consolidated BKU so running balance never inflates!
      return Object.assign({}, e, { debit, kredit, saldoBerjalan: running });
    });
  }

  function getRekapKelas() {
    return state.classes.map((cls) => {
      const stuIds = new Set(state.studentProfiles.filter((s) => s.classId === cls.id).map((s) => s.id));
      const bills = state.tagihanSiswa.filter((b) => stuIds.has(b.studentId));
      const sum = (cat, field) => bills.filter((b) => b.kategori === cat).reduce((s, b) => s + (b[field] || 0), 0);
      const wali = state.employees.find((e) => e.id === cls.homeroomTeacherId);
      return {
        classObj: cls,
        waliName: wali ? wali.name : '-',
        jumlahSiswa: stuIds.size,
        dsptTagihan: sum('DSPT', 'nominalNetto'),
        dsptBayar: sum('DSPT', 'nominalTerbayar'),
        dsptSisa: sum('DSPT', 'sisaTagihan'),
        sppTagihan: sum('SPP', 'nominalNetto'),
        sppBayar: sum('SPP', 'nominalTerbayar'),
        sppSisa: sum('SPP', 'sisaTagihan'),
        duTagihan: sum('DAFTAR_ULANG', 'nominalNetto'),
        duBayar: sum('DAFTAR_ULANG', 'nominalTerbayar'),
        duSisa: sum('DAFTAR_ULANG', 'sisaTagihan')
      };
    });
  }

  function getRekapSnp() {
    return SNP_CATEGORIES.map((cat) => {
      const rows = state.arusKas.filter((a) => a.jenisMutasi === 'pengeluaran' && a.snpKode === cat.kode && matchFilters(a.academicYearId, a.tanggal));
      return {
        kode: cat.kode,
        nama: cat.nama,
        color: cat.color,
        count: rows.length,
        total: rows.reduce((s, r) => s + r.nominal, 0)
      };
    });
  }

  function applyBillPayment(billId, nominalBayar, diskonApplied) {
    const bill = state.tagihanSiswa.find((b) => b.id === billId);
    if (!bill) throw new Error('Tagihan tidak ditemukan.');
    const disc = Math.max(0, Math.round(Number(diskonApplied) || 0));
    const pay = Math.max(0, Math.round(Number(nominalBayar) || 0));
    if (pay <= 0 && disc <= 0) throw new Error('Nominal pembayaran harus lebih dari Rp0.');
    if (disc > bill.sisaTagihan) throw new Error('Diskon melebihi sisa tagihan.');
    bill.nominalDiskon += disc;
    bill.nominalNetto = Math.max(0, bill.nominalAwal - bill.nominalDiskon);
    const maxPayAllowed = Math.max(0, bill.nominalNetto - bill.nominalTerbayar);
    const actualPay = Math.min(pay, maxPayAllowed);
    bill.nominalTerbayar += actualPay;
    bill.sisaTagihan = Math.max(0, bill.nominalNetto - bill.nominalTerbayar);
    bill.status = bill.sisaTagihan === 0 ? 'lunas' : (bill.nominalTerbayar > 0 ? 'sebagian' : 'belum_lunas');
    return { bill, actualPay, disc };
  }

  function addAudit(aksi, detail) {
    const roleObj = getActiveRole();
    state.auditLogs.unshift({
      id: 'aud-' + Date.now() + '-' + Math.floor(Math.random() * 999),
      waktu: nowStamp(),
      aktor: roleObj.label,
      aksi,
      detail
    });
  }

  function addWaLog(tujuan, pesan) {
    if (!state.pengaturan.waNotifOtomatis) return;
    state.waLogs.unshift({
      id: 'wa-' + Date.now(),
      waktu: nowStamp(),
      tujuan: tujuan || state.pengaturan.waKonfirmasi,
      status: 'Terkirim (Simulasi Fonnte)',
      pesan
    });
  }

  // --- MUTATORS ---

  function recordKasirPayment({ studentId, allocations, metode, alasanDiskon }) {
    if (!can('use_kasir')) return { ok: false, error: 'Role saat ini tidak memiliki akses Kasir Komite.' };
    const stu = state.studentProfiles.find((s) => s.id === studentId);
    if (!stu) return { ok: false, error: 'Pilih siswa terlebih dahulu.' };

    const validAllocs = (allocations || []).filter((a) => (Number(a.nominal) || 0) > 0 || (Number(a.diskon) || 0) > 0);
    if (!validAllocs.length) return { ok: false, error: 'Masukkan minimal satu nominal pembayaran.' };

    let sumBruto = 0;
    let sumDiskon = 0;
    for (const al of validAllocs) {
      const b = state.tagihanSiswa.find((x) => x.id === al.tagihanId);
      if (!b) return { ok: false, error: 'Item tagihan tidak valid.' };
      const pay = Math.round(Number(al.nominal) || 0);
      const disc = Math.round(Number(al.diskon) || 0);
      if (disc > 0 && !can('give_discount')) {
        return { ok: false, error: 'Role Anda tidak berwenang memberikan diskon.' };
      }
      if (disc > 0) {
        const pct = b.sisaTagihan > 0 ? (disc / b.sisaTagihan) * 100 : 100;
        const cap = can('max_discount_pct');
        if (pct > cap + 0.01) {
          return { ok: false, error: `Diskon melebihi plafon (${cap}%) untuk role ${getActiveRole().label}.` };
        }
      }
      if (pay + disc > b.sisaTagihan) {
        return { ok: false, error: `Pembayaran + diskon (${formatRp(pay + disc)}) melebihi sisa tagihan ${b.labelTagihan} (${formatRp(b.sisaTagihan)}).` };
      }
      sumBruto += pay + disc;
      sumDiskon += disc;
    }

    const totalBayar = sumBruto - sumDiskon;
    if (totalBayar <= 0) return { ok: false, error: 'Total pembayaran bersih harus lebih dari Rp0.' };

    const txItems = [];
    const cats = new Set();
    for (const al of validAllocs) {
      const { bill, actualPay, disc } = applyBillPayment(al.tagihanId, al.nominal, al.diskon);
      txItems.push({ tagihanId: bill.id, kategori: bill.kategori, label: bill.labelTagihan, nominal: actualPay, diskon: disc });
      cats.add(bill.kategori === 'DAFTAR_ULANG' ? 'Daftar Ulang' : bill.kategori);
    }

    const seqTx = nextSeq('lastSeqTx');
    const seqKwt = nextSeq('lastSeqKwt');
    const seqJrn = nextSeq('lastSeqJurnal');
    const roleObj = getActiveRole();
    const actorEmp = state.employees.find((e) => e.id === roleObj.employeeId);
    const actorName = actorEmp ? actorEmp.name : roleObj.label;
    const txId = 'tx-' + seqTx;
    const txNo = 'KMT-202612-' + seqTx;
    const kwtNo = `${state.pengaturan.prefixKuitansi}/${seqKwt}`;

    const newTx = {
      id: txId,
      nomorTransaksi: txNo,
      tanggal: nowStamp(),
      studentId: stu.id,
      studentName: stu.fullName,
      nis: stu.nis,
      classId: stu.classId,
      className: stu.className,
      academicYearId: state.meta.activeAcademicYearId,
      kategoriUtama: Array.from(cats).join(' & '),
      items: txItems,
      totalBruto: sumBruto,
      totalDiskon: sumDiskon,
      totalBayar,
      alasanDiskon: alasanDiskon || '',
      metode: metode || 'Tunai',
      sumber: 'kasir',
      petugasId: roleObj.userId,
      petugasNama: actorName,
      waliKelasId: null,
      statusPembayaran: 'sah',
      custodyStatus: 'tidak_relevan',
      kuitansiNomor: kwtNo,
      kuitansiUnlocked: true
    };
    state.transaksi.unshift(newTx);

    const akun = (metode === 'Transfer' || metode === 'QRIS') ? 'bank_komite' : 'kas_bendahara_tunai';
    const primaryCat = txItems[0].kategori;
    state.arusKas.push({
      id: 'ak-' + seqJrn,
      nomorJurnal: 'JRN-202612-' + seqJrn,
      tanggal: newTx.tanggal,
      academicYearId: state.meta.activeAcademicYearId,
      jenisMutasi: 'pemasukan',
      akunKas: akun,
      kategoriArus: primaryCat,
      snpKode: null,
      arah: 'masuk',
      nominal: totalBayar,
      isPendapatanRiil: true,
      refType: 'transaksi',
      refId: txId,
      keterangan: `${newTx.kategoriUtama} — ${stu.fullName} (Kasir ${metode}${sumDiskon ? ', Diskon ' + formatRp(sumDiskon) : ''})`,
      dibuatOleh: actorName
    });

    addAudit('TRANSAKSI_KASIR', `Menerima ${formatRp(totalBayar)} dari ${stu.fullName} (${txNo})`);
    const link = state.parentLinks.find((l) => l.studentId === stu.id);
    if (link) addWaLog(link.phone, `Kuitansi ${kwtNo}: Pembayaran ${newTx.kategoriUtama} an. ${stu.fullName} sebesar ${formatRp(totalBayar)} diterima melalui Kasir Komite.`);
    notify();
    return { ok: true, tx: newTx };
  }

  function recordWaliPayment({ studentId, tagihanId, nominal, catatan }) {
    if (!can('use_wali_payment')) return { ok: false, error: 'Role tidak diizinkan mencatat penerimaan Wali Kelas.' };
    const stu = state.studentProfiles.find((s) => s.id === studentId);
    const bill = state.tagihanSiswa.find((b) => b.id === tagihanId && b.studentId === studentId);
    if (!stu || !bill) return { ok: false, error: 'Data siswa atau tagihan tidak ditemukan.' };
    const pay = Math.round(Number(nominal) || 0);
    if (pay <= 0) return { ok: false, error: 'Nominal pembayaran wajib lebih besar dari Rp0.' };
    if (pay > bill.sisaTagihan) return { ok: false, error: `Nominal melebihi sisa tagihan (${formatRp(bill.sisaTagihan)}).` };

    const cls = state.classes.find((c) => c.id === stu.classId);
    const waliId = activeRoleId === 'wali_kelas' ? activeWaliEmployeeId : (cls ? cls.homeroomTeacherId : activeWaliEmployeeId);
    if (activeRoleId === 'wali_kelas' && cls && cls.homeroomTeacherId !== activeWaliEmployeeId) {
      return { ok: false, error: 'IDOR Ditolak: Siswa bukan anggota kelas perwalian Anda.' };
    }
    const waliEmp = state.employees.find((e) => e.id === waliId);

    applyBillPayment(bill.id, pay, 0);

    const seqTx = nextSeq('lastSeqTx');
    const seqKwt = nextSeq('lastSeqKwt');
    const seqJrn = nextSeq('lastSeqJurnal');
    const txId = 'tx-' + seqTx;
    const txNo = 'KMT-202612-' + seqTx;
    const kwtNo = `${state.pengaturan.prefixKuitansi}/${seqKwt}`;

    const newTx = {
      id: txId,
      nomorTransaksi: txNo,
      tanggal: nowStamp(),
      studentId: stu.id,
      studentName: stu.fullName,
      nis: stu.nis,
      classId: stu.classId,
      className: stu.className,
      academicYearId: state.meta.activeAcademicYearId,
      kategoriUtama: bill.kategori === 'DAFTAR_ULANG' ? 'Daftar Ulang' : bill.kategori,
      items: [{ tagihanId: bill.id, kategori: bill.kategori, label: bill.labelTagihan, nominal: pay, diskon: 0 }],
      totalBruto: pay,
      totalDiskon: 0,
      totalBayar: pay,
      metode: 'Tunai',
      sumber: 'wali_kelas',
      petugasId: waliEmp ? waliEmp.userId : 'usr-wali-1',
      petugasNama: waliEmp ? waliEmp.name : 'Wali Kelas',
      waliKelasId: waliId,
      statusPembayaran: 'sah',
      custodyStatus: 'di_wali_kelas',
      setoranId: null,
      kuitansiNomor: kwtNo,
      kuitansiUnlocked: true,
      catatan: catatan || ''
    };
    state.transaksi.unshift(newTx);

    state.arusKas.push({
      id: 'ak-' + seqJrn,
      nomorJurnal: 'JRN-202612-' + seqJrn,
      tanggal: newTx.tanggal,
      academicYearId: state.meta.activeAcademicYearId,
      jenisMutasi: 'pemasukan',
      akunKas: 'kas_wali_kelas',
      kategoriArus: bill.kategori,
      snpKode: null,
      arah: 'masuk',
      nominal: pay,
      isPendapatanRiil: true,
      refType: 'transaksi',
      refId: txId,
      keterangan: `${bill.labelTagihan} — ${stu.fullName} (via Wali Kelas ${stu.className} — Belum Disetor)`,
      dibuatOleh: waliEmp ? waliEmp.name : 'Wali Kelas'
    });

    addAudit('CATAT_PEMBAYARAN_WALI', `Wali kelas mencatat ${formatRp(pay)} dari ${stu.fullName} (${txNo}); langsung SAH, dana di penguasaan wali kelas.`);
    const link = state.parentLinks.find((l) => l.studentId === stu.id);
    if (link) addWaLog(link.phone, `Pembayaran ${bill.labelTagihan} an. ${stu.fullName} ${formatRp(pay)} diterima Wali Kelas (${waliEmp ? waliEmp.name : ''}). Sisa tagihan kini ${formatRp(bill.sisaTagihan)}.`);
    notify();
    return { ok: true, tx: newTx, updatedBill: bill };
  }

  function submitWaliSetoran({ waliKelasId, transaksiIds, metodeSetor, buktiNama, catatan }) {
    if (!can('submit_setoran_wali')) return { ok: false, error: 'Anda tidak berwenang membuat penyetoran wali kelas.' };
    const targetWaliId = waliKelasId || activeWaliEmployeeId;
    const ids = Array.isArray(transaksiIds) ? transaksiIds : [];
    const eligible = state.transaksi.filter((t) =>
      ids.includes(t.id) && t.sumber === 'wali_kelas' && t.waliKelasId === targetWaliId && t.statusPembayaran === 'sah' && t.custodyStatus === 'di_wali_kelas'
    );
    if (!eligible.length) return { ok: false, error: 'Pilih minimal 1 transaksi yang masih berstatus Belum Disetor.' };

    const totalNominal = eligible.reduce((s, t) => s + t.totalBayar, 0);
    const seqSet = nextSeq('lastSeqSetor');
    const setId = 'set-' + seqSet;
    const kodeSetoran = 'STR-202612-' + seqSet.slice(-3);
    const waliEmp = state.employees.find((e) => e.id === targetWaliId);
    const cls = state.classes.find((c) => c.homeroomTeacherId === targetWaliId);

    const batch = {
      id: setId,
      kodeSetoran,
      waliKelasId: targetWaliId,
      waliKelasNama: waliEmp ? waliEmp.name : 'Wali Kelas',
      className: cls ? cls.name : '-',
      tanggalSetor: nowStamp(),
      metodeSetor: metodeSetor || 'Tunai',
      buktiUrl: buktiNama || (metodeSetor === 'Transfer' ? 'bukti_transfer_setoran.jpg' : 'serah_terima_tunai.jpg'),
      transaksiIds: eligible.map((t) => t.id),
      totalNominal,
      status: 'menunggu_konfirmasi',
      catatanWali: catatan || `Penyetoran ${eligible.length} transaksi siswa`,
      catatanBendahara: '',
      penerimaNama: null,
      confirmedAt: null
    };

    eligible.forEach((t) => {
      t.custodyStatus = 'menunggu_setoran';
      t.setoranId = setId;
    });
    state.setoranWali.unshift(batch);
    addAudit('AJUKAN_SETORAN_WALI', `${batch.waliKelasNama} mengajukan setoran ${kodeSetoran} senilai ${formatRp(totalNominal)} (${eligible.length} transaksi).`);
    notify();
    return { ok: true, batch };
  }

  function confirmWaliSetoran({ setoranId, approve, catatan }) {
    if (!can('confirm_setoran_wali')) return { ok: false, error: 'Hanya Bendahara Komite yang berwenang mengonfirmasi setoran.' };
    const batch = state.setoranWali.find((s) => s.id === setoranId);
    if (!batch || batch.status !== 'menunggu_konfirmasi') return { ok: false, error: 'Batch setoran tidak valid atau sudah diproses.' };

    const bendaharaEmp = state.employees.find((e) => e.id === 'emp-bendahara');
    const bendaharaNama = bendaharaEmp ? bendaharaEmp.name : 'Bendahara Komite';

    if (approve) {
      batch.status = 'diterima';
      batch.penerimaNama = bendaharaNama;
      batch.confirmedAt = nowStamp();
      batch.catatanBendahara = catatan || 'Uang diterima lengkap sesuai rincian transaksi.';

      batch.transaksiIds.forEach((txId) => {
        const tx = state.transaksi.find((t) => t.id === txId);
        if (tx) tx.custodyStatus = 'disetor_bendahara';
      });

      const seqJrn = nextSeq('lastSeqJurnal');
      state.arusKas.push({
        id: 'ak-' + seqJrn,
        nomorJurnal: 'JRN-202612-' + seqJrn,
        tanggal: batch.confirmedAt,
        academicYearId: state.meta.activeAcademicYearId,
        jenisMutasi: 'perpindahan_kas',
        akunKas: batch.metodeSetor === 'Transfer' ? 'bank_komite' : 'kas_bendahara_tunai',
        kategoriArus: 'PENYETORAN_WALI',
        snpKode: null,
        arah: 'masuk',
        nominal: batch.totalNominal,
        isPendapatanRiil: false, // KRITIS: Nol pemasukan ganda!
        refType: 'setoran',
        refId: batch.id,
        keterangan: `Konfirmasi Setoran Wali Kelas ${batch.className} (${batch.kodeSetoran}) — Pemindahan ke Kas Bendahara (Bukan Pendapatan Baru)`,
        dibuatOleh: bendaharaNama
      });
      addAudit('KONFIRMASI_SETORAN_WALI', `Setoran ${batch.kodeSetoran} (${formatRp(batch.totalNominal)}) diterima Bendahara. Saldo kas dipindahkan tanpa penghitungan ganda.`);
    } else {
      if (!catatan || !catatan.trim()) return { ok: false, error: 'Alasan penolakan / koreksi wajib diisi.' };
      batch.status = 'ditolak';
      batch.penerimaNama = bendaharaNama;
      batch.confirmedAt = nowStamp();
      batch.catatanBendahara = catatan;

      batch.transaksiIds.forEach((txId) => {
        const tx = state.transaksi.find((t) => t.id === txId);
        if (tx) {
          tx.custodyStatus = 'di_wali_kelas';
          tx.setoranId = null;
        }
      });
      addAudit('TOLAK_SETORAN_WALI', `Setoran ${batch.kodeSetoran} dikembalikan ke status Belum Disetor. Alasan: ${catatan}`);
    }
    notify();
    return { ok: true, batch };
  }

  function submitPortalPayment({ studentId, allocations, pilihanMetode, rekeningId, qrisId, namaPengirim, buktiNama }) {
    if (!can('use_portal_ortu')) return { ok: false, error: 'Akses hanya untuk Portal Orang Tua.' };
    const stu = state.studentProfiles.find((s) => s.id === studentId);
    if (!stu) return { ok: false, error: 'Pilih anak terlebih dahulu.' };
    const valid = (allocations || []).filter((a) => (Number(a.nominal) || 0) > 0);
    if (!valid.length) return { ok: false, error: 'Pilih tagihan dan isi nominal pembayaran.' };

    if (pilihanMetode !== 'kontan' && !buktiNama) {
      return { ok: false, error: 'Mohon unggah file/nama bukti pembayaran QRIS atau transfer.' };
    }

    let total = 0;
    const items = [];
    const cats = new Set();
    for (const al of valid) {
      const b = state.tagihanSiswa.find((x) => x.id === al.tagihanId && x.studentId === studentId);
      if (!b) return { ok: false, error: 'Tagihan anak tidak ditemukan.' };
      const pay = Math.round(Number(al.nominal) || 0);
      if (pay <= 0 || pay > b.sisaTagihan) {
        return { ok: false, error: `Nominal untuk ${b.labelTagihan} harus antara Rp1 s.d. ${formatRp(b.sisaTagihan)}.` };
      }
      if (b.kategori === 'DSPT' && pay < state.pengaturan.minCicilanDspt && pay < b.sisaTagihan) {
        return { ok: false, error: `Cicilan minimal DSPT adalah ${formatRp(state.pengaturan.minCicilanDspt)} (kecuali pelunasan sisa).` };
      }
      total += pay;
      items.push({ tagihanId: b.id, kategori: b.kategori, label: b.labelTagihan, nominal: pay, diskon: 0 });
      cats.add(b.kategori);
    }

    const seqTx = nextSeq('lastSeqTx');
    const txNo = 'KMT-202612-' + seqTx;
    const link = state.parentLinks.find((l) => l.userId === activeParentUserId && l.studentId === studentId) || state.parentLinks.find((l) => l.studentId === studentId);
    const parentLabel = link ? `${link.parentName} (Wali Murid)` : 'Orang Tua / Wali';
    const metodeTxt = pilihanMetode === 'qris' ? 'QRIS' : (pilihanMetode === 'kontan' ? 'Kontan (Menunggu Setor/Konfirmasi)' : 'Transfer');

    const newTx = {
      id: 'tx-' + seqTx,
      nomorTransaksi: txNo,
      tanggal: nowStamp(),
      studentId: stu.id,
      studentName: stu.fullName,
      nis: stu.nis,
      classId: stu.classId,
      className: stu.className,
      academicYearId: state.meta.activeAcademicYearId,
      kategoriUtama: Array.from(cats).join(' & '),
      items,
      totalBruto: total,
      totalDiskon: 0,
      totalBayar: total,
      metode: metodeTxt,
      sumber: 'portal_ortu',
      petugasId: activeParentUserId,
      petugasNama: parentLabel,
      waliKelasId: null,
      // KRITIS: Upload bukti tidak membuat lunas / kuitansi terbuka!
      statusPembayaran: 'menunggu_verifikasi',
      custodyStatus: 'tidak_relevan',
      kuitansiNomor: null,
      kuitansiUnlocked: false,
      onlineInfo: {
        pilihanMetode,
        rekeningId: pilihanMetode === 'transfer' ? rekeningId : null,
        qrisId: pilihanMetode === 'qris' ? qrisId : null,
        namaPengirim: namaPengirim || (link ? link.parentName : 'Wali Murid'),
        tanggalTransfer: nowStamp(),
        buktiNama: pilihanMetode === 'kontan' ? 'Rencana Bayar Kontan via Loket/Wali Kelas' : buktiNama,
        alasanPenolakan: ''
      }
    };
    state.transaksi.unshift(newTx);
    addAudit('AJUKAN_BAYAR_PORTAL_ORTU', `Orang tua (${parentLabel}) mengirim konfirmasi bayar ${txNo} (${formatRp(total)}) — status Menunggu Verifikasi.`);
    notify();
    return { ok: true, tx: newTx };
  }

  function verifyPortalPayment({ transaksiId, approve, alasanPenolakan }) {
    if (!can('verify_online')) return { ok: false, error: 'Anda tidak berwenang memverifikasi pembayaran online.' };
    const tx = state.transaksi.find((t) => t.id === transaksiId);
    if (!tx || tx.statusPembayaran !== 'menunggu_verifikasi') {
      return { ok: false, error: 'Transaksi tidak berada dalam antrean Menunggu Verifikasi.' };
    }
    const roleObj = getActiveRole();
    const actorEmp = state.employees.find((e) => e.id === roleObj.employeeId);
    const verifierName = actorEmp ? actorEmp.name : roleObj.label;

    if (approve) {
      // Validasi nominal terhadap sisa terkini agar anti race-condition
      for (const item of tx.items) {
        const b = state.tagihanSiswa.find((x) => x.id === item.tagihanId);
        if (!b || item.nominal > b.sisaTagihan) {
          return { ok: false, error: `Gagal verifikasi: Sisa tagihan ${item.label} sudah berubah/kurang dari ${formatRp(item.nominal)}.` };
        }
      }
      tx.items.forEach((item) => applyBillPayment(item.tagihanId, item.nominal, 0));

      const seqKwt = nextSeq('lastSeqKwt');
      const seqJrn = nextSeq('lastSeqJurnal');
      const kwtNo = `${state.pengaturan.prefixKuitansi}/${seqKwt}`;

      tx.statusPembayaran = 'sah';
      tx.kuitansiNomor = kwtNo;
      tx.kuitansiUnlocked = true;
      tx.petugasNama = verifierName;
      if (tx.onlineInfo) tx.onlineInfo.verifiedBy = verifierName;

      const isKontan = tx.onlineInfo && tx.onlineInfo.pilihanMetode === 'kontan';
      state.arusKas.push({
        id: 'ak-' + seqJrn,
        nomorJurnal: 'JRN-202612-' + seqJrn,
        tanggal: nowStamp(),
        academicYearId: tx.academicYearId,
        jenisMutasi: 'pemasukan',
        akunKas: isKontan ? 'kas_bendahara_tunai' : 'bank_komite',
        kategoriArus: tx.items[0].kategori,
        snpKode: null,
        arah: 'masuk',
        nominal: tx.totalBayar,
        isPendapatanRiil: true,
        refType: 'transaksi',
        refId: tx.id,
        keterangan: `Verifikasi ${tx.metode} Portal Ortu — ${tx.studentName} (${tx.kategoriUtama})`,
        dibuatOleh: verifierName
      });

      addAudit('VERIFIKASI_PORTAL_ORTU', `Menyetujui bukti ${tx.nomorTransaksi} (${formatRp(tx.totalBayar)}); kuitansi ${kwtNo} dibuka.`);
      const link = state.parentLinks.find((l) => l.studentId === tx.studentId);
      if (link) addWaLog(link.phone, `Pembayaran Portal Ortu an. ${tx.studentName} (${formatRp(tx.totalBayar)}) telah DIVERIFIKASI. Kuitansi ${kwtNo} kini terbuka.`);
    } else {
      if (!alasanPenolakan || !alasanPenolakan.trim()) return { ok: false, error: 'Alasan penolakan wajib diisi agar orang tua mendapat kejelasan.' };
      tx.statusPembayaran = 'ditolak';
      tx.kuitansiUnlocked = false;
      if (tx.onlineInfo) {
        tx.onlineInfo.alasanPenolakan = alasanPenolakan;
        tx.onlineInfo.verifiedBy = verifierName;
      }
      addAudit('TOLAK_PORTAL_ORTU', `Menolak bukti ${tx.nomorTransaksi}. Alasan: ${alasanPenolakan}`);
      const link = state.parentLinks.find((l) => l.studentId === tx.studentId);
      if (link) addWaLog(link.phone, `Bukti pembayaran an. ${tx.studentName} (${tx.nomorTransaksi}) DITOLAK dengan alasan: ${alasanPenolakan}. Silakan unggah ulang.`);
    }
    notify();
    return { ok: true, tx };
  }

  function addPengeluaranSnp({ snpKode, nominal, akunKas, keterangan, lampiran }) {
    if (!can('edit_arus_kas')) return { ok: false, error: 'Hanya Bendahara Komite yang dapat mencatat Kas Keluar SNP.' };
    const nom = Math.round(Number(nominal) || 0);
    if (nom <= 0) return { ok: false, error: 'Nominal pengeluaran harus lebih dari Rp0.' };
    if (!keterangan || !keterangan.trim()) return { ok: false, error: 'Uraian/keterangan pengeluaran SNP wajib diisi.' };
    const metrics = getDashboardMetrics();
    if (nom > metrics.kasBendahara) {
      return { ok: false, error: `Saldo Kas Bendahara (${formatRp(metrics.kasBendahara)}) tidak mencukupi untuk pengeluaran ini.` };
    }

    const seqJrn = nextSeq('lastSeqJurnal');
    const roleObj = getActiveRole();
    const emp = state.employees.find((e) => e.id === roleObj.employeeId);
    const entry = {
      id: 'ak-' + seqJrn,
      nomorJurnal: 'JRN-202612-' + seqJrn,
      tanggal: nowStamp(),
      academicYearId: state.meta.activeAcademicYearId,
      jenisMutasi: 'pengeluaran',
      akunKas: akunKas || 'kas_bendahara_tunai',
      kategoriArus: 'PENGELUARAN_SNP',
      snpKode: snpKode || 'SNP-6',
      arah: 'keluar',
      nominal: nom,
      isPendapatanRiil: false,
      refType: 'pengeluaran',
      refId: 'out-' + seqJrn,
      lampiran: lampiran || 'nota_pengeluaran.pdf',
      keterangan,
      dibuatOleh: emp ? emp.name : roleObj.label
    };
    state.arusKas.push(entry);
    addAudit('KAS_KELUAR_SNP', `Pengeluaran ${snpKode} senilai ${formatRp(nom)}: ${keterangan}`);
    notify();
    return { ok: true, entry };
  }

  function addPemasukanManual({ kategori, nominal, akunKas, keterangan }) {
    if (!can('edit_arus_kas')) return { ok: false, error: 'Hanya Bendahara Komite yang dapat mencatat pemasukan manual.' };
    const nom = Math.round(Number(nominal) || 0);
    if (nom <= 0 || !keterangan || !keterangan.trim()) return { ok: false, error: 'Lengkapi nominal (>0) dan keterangan.' };
    const seqJrn = nextSeq('lastSeqJurnal');
    const emp = state.employees.find((e) => e.id === 'emp-bendahara');
    const entry = {
      id: 'ak-' + seqJrn,
      nomorJurnal: 'JRN-202612-' + seqJrn,
      tanggal: nowStamp(),
      academicYearId: state.meta.activeAcademicYearId,
      jenisMutasi: 'pemasukan',
      akunKas: akunKas || 'bank_komite',
      kategoriArus: kategori || 'PEMASUKAN_MANUAL',
      snpKode: null,
      arah: 'masuk',
      nominal: nom,
      isPendapatanRiil: true,
      refType: 'manual',
      refId: 'man-' + seqJrn,
      keterangan: `[Manual] ${keterangan}`,
      dibuatOleh: emp ? emp.name : 'Bendahara'
    };
    state.arusKas.push(entry);
    addAudit('PEMASUKAN_MANUAL', `Pemasukan manual ${formatRp(nom)}: ${keterangan}`);
    notify();
    return { ok: true, entry };
  }

  function koreksiTransaksi({ transaksiId, alasan }) {
    if (!can('koreksi_transaksi')) return { ok: false, error: 'Hanya Bendahara Komite yang berwenang melakukan koreksi/pembatalan resmi.' };
    const tx = state.transaksi.find((t) => t.id === transaksiId);
    if (!tx || tx.statusPembayaran !== 'sah') return { ok: false, error: 'Hanya transaksi berstatus SAH yang dapat dikoreksi.' };
    if (!alasan || !alasan.trim()) return { ok: false, error: 'Alasan koreksi/pembatalan wajib dicatat untuk audit trail.' };

    // Kembalikan sisa tagihan siswa
    tx.items.forEach((it) => {
      const bill = state.tagihanSiswa.find((b) => b.id === it.tagihanId);
      if (bill) {
        bill.nominalTerbayar = Math.max(0, bill.nominalTerbayar - it.nominal);
        bill.nominalDiskon = Math.max(0, bill.nominalDiskon - (it.diskon || 0));
        bill.nominalNetto = bill.nominalAwal - bill.nominalDiskon;
        bill.sisaTagihan = Math.max(0, bill.nominalNetto - bill.nominalTerbayar);
        bill.status = bill.sisaTagihan === 0 ? 'lunas' : (bill.nominalTerbayar > 0 ? 'sebagian' : 'belum_lunas');
      }
    });

    tx.statusPembayaran = 'dikoreksi';
    tx.kuitansiUnlocked = false;
    tx.alasanKoreksi = alasan;

    const seqJrn = nextSeq('lastSeqJurnal');
    state.arusKas.push({
      id: 'ak-' + seqJrn,
      nomorJurnal: 'JRN-202612-' + seqJrn,
      tanggal: nowStamp(),
      academicYearId: tx.academicYearId,
      jenisMutasi: 'koreksi',
      akunKas: tx.sumber === 'wali_kelas' && tx.custodyStatus !== 'disetor_bendahara' ? 'kas_wali_kelas' : (tx.metode === 'Tunai' ? 'kas_bendahara_tunai' : 'bank_komite'),
      kategoriArus: tx.items[0].kategori,
      snpKode: null,
      arah: 'keluar',
      nominal: tx.totalBayar,
      isPendapatanRiil: false,
      refType: 'koreksi',
      refId: tx.id,
      keterangan: `Jurnal Pembalik (Koreksi) ${tx.nomorTransaksi} an. ${tx.studentName} — Alasan: ${alasan}`,
      dibuatOleh: 'Hj. Baiq Rahmawati, S.Pd.'
    });

    addAudit('KOREKSI_TRANSAKSI', `Koreksi resmi atas ${tx.nomorTransaksi} (${formatRp(tx.totalBayar)}) — tidak dihapus permanen. Alasan: ${alasan}`);
    notify();
    return { ok: true, tx };
  }

  function addTagihanSiswa({ studentId, kategori, labelTagihan, nominal }) {
    if (!can('edit_tagihan')) return { ok: false, error: 'Hanya Bendahara Komite yang dapat membuat/mengatur tagihan.' };
    const stu = state.studentProfiles.find((s) => s.id === studentId);
    const nom = Math.round(Number(nominal) || 0);
    if (!stu || !labelTagihan || nom <= 0) return { ok: false, error: 'Lengkapi siswa, nama tagihan, dan nominal.' };
    const id = 'tgh-' + Date.now();
    state.tagihanSiswa.unshift({
      id,
      studentId: stu.id,
      academicYearId: state.meta.activeAcademicYearId,
      tahunAjaran: state.meta.activeAcademicYearLabel,
      kategori,
      jenisSub: kategori === 'SPP' ? 'SPP_BERJALAN' : kategori,
      periodeKode: '2026-NEW',
      labelTagihan,
      nominalAwal: nom,
      nominalDiskon: 0,
      nominalNetto: nom,
      nominalTerbayar: 0,
      sisaTagihan: nom,
      status: 'belum_lunas'
    });
    addAudit('TAMBAH_TAGIHAN', `Menambahkan tagihan ${kategori} (${labelTagihan}) ${formatRp(nom)} untuk ${stu.fullName}.`);
    notify();
    return { ok: true };
  }

  function toggleRekeningPortal(rekId) {
    if (!can('edit_pengaturan_keuangan')) return { ok: false, error: 'Hanya Bendahara Komite yang berwenang mengubah rekening.' };
    const r = state.rekeningList.find((x) => x.id === rekId);
    if (r) {
      r.isActive = !r.isActive;
      r.tampilPortalOrtu = r.isActive;
      addAudit('UBAH_REKENING', `Rekening ${r.namaBank} (${r.nomorRekening}) kini ${r.isActive ? 'AKTIF' : 'NONAKTIF'} di Portal Ortu.`);
      notify();
    }
    return { ok: true };
  }

  function addRekening({ namaBank, nomorRekening, atasNama, cabang }) {
    if (!can('edit_pengaturan_keuangan')) return { ok: false, error: 'Hanya Bendahara Komite yang berwenang.' };
    if (!namaBank || !nomorRekening || !atasNama) return { ok: false, error: 'Lengkapi Nama Bank, No. Rekening, dan Atas Nama.' };
    state.rekeningList.push({
      id: 'rek-' + Date.now(),
      namaBank, nomorRekening, atasNama, cabang: cabang || 'Selong',
      isActive: true, tampilPortalOrtu: true
    });
    addAudit('TAMBAH_REKENING', `Menambah rekening ${namaBank} - ${nomorRekening}`);
    notify();
    return { ok: true };
  }

  function updatePengaturan(patch) {
    if (patch.modulAktif !== undefined) {
      if (!can('toggle_modul_admin')) return { ok: false, error: 'Hanya Admin Sistem yang mengaktifkan/menonaktifkan modul.' };
      state.pengaturan.modulAktif = Boolean(patch.modulAktif);
      addAudit('ADMIN_MODUL_TOGGLE', `Status Modul Komite diubah menjadi: ${state.pengaturan.modulAktif ? 'AKTIF' : 'NONAKTIF'}`);
      notify();
      return { ok: true };
    }
    if (!can('edit_pengaturan_keuangan')) return { ok: false, error: 'Hanya Bendahara Komite yang berwenang mengubah pengaturan keuangan.' };
    Object.assign(state.pengaturan, patch);
    addAudit('UBAH_PENGATURAN_KOMITE', 'Memperbarui konfigurasi WA / QRIS / Kontan / Diskon Komite.');
    notify();
    return { ok: true };
  }

  function resetDemoData() {
    state = createSeedState();
    notify();
    return { ok: true };
  }

  function exportCsv(filename, headers, rows) {
    const csvLines = [headers.join(',')];
    rows.forEach((r) => {
      csvLines.push(r.map((cell) => '"' + String(cell == null ? '' : cell).replace(/"/g, '""') + '"').join(','));
    });
    const blob = new Blob(['\uFEFF' + csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function getPublicSnapshot() {
    return {
      state,
      ROLES,
      SNP_CATEGORIES,
      activeRoleId,
      activeRole: getActiveRole(),
      activeWaliEmployeeId,
      activeParentUserId,
      activeParentStudentId,
      activeAcademicYearFilter,
      activePeriodFilter,
      selectedStudentDetailId,
      accessibleScreens: getAccessibleScreens(),
      metrics: getDashboardMetrics()
    };
  }

  function subscribe(fn) {
    listeners.push(fn);
    return () => { listeners = listeners.filter((x) => x !== fn); };
  }

  global.KomiteEngine = {
    ROLES,
    SNP_CATEGORIES,
    formatRp,
    esc,
    can,
    subscribe,
    getSnapshot: getPublicSnapshot,
    getAccessibleScreens,
    getScopedClasses,
    getScopedStudents,
    getLinkedStudentsForParent,
    getDashboardMetrics,
    getStudentSummary,
    getWaliKelasSummary,
    getBkuLedger,
    getRekapKelas,
    getRekapSnp,
    setRole,
    setActiveWali,
    setActiveParentStudent,
    setFilters,
    setSelectedStudent,
    recordKasirPayment,
    recordWaliPayment,
    submitWaliSetoran,
    confirmWaliSetoran,
    submitPortalPayment,
    verifyPortalPayment,
    addPengeluaranSnp,
    addPemasukanManual,
    koreksiTransaksi,
    addTagihanSiswa,
    toggleRekeningPortal,
    addRekening,
    updatePengaturan,
    resetDemoData,
    exportCsv
  };
})(window);
