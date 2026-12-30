import crypto from "crypto";
import ExcelJS from "exceljs";
import { and, asc, desc, eq, gte, inArray, lte, or, sql } from "drizzle-orm";
import { db } from "../../db";
import {
  academicYears,
  classes,
  employees,
  komiteArusKas,
  komiteKuitansi,
  komitePembayaranOnline,
  komitePengaturan,
  komitePetugasAkses,
  komiteQris,
  komiteRekening,
  komiteSetoranWali,
  komiteSetoranWaliItem,
  komiteTagihanSiswa,
  komiteTarifMaster,
  komiteTransaksi,
  komiteTransaksiDetail,
  parentLinks,
  studentProfiles,
  user,
} from "../../db/schema";
import { sendWhatsApp } from "../../lib/whatsapp";
import { AcademicPeriodService } from "../academic-periods/service";
import { KomiteAccessProfile } from "./permissions";

export class KomiteError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

export const SNP_CATEGORIES = [
  { kode: "SNP-1", nama: "Standar Isi (Pengembangan Kurikulum)" },
  { kode: "SNP-2", nama: "Standar Proses (Kegiatan KBM & Ekstra)" },
  { kode: "SNP-3", nama: "Standar Kompetensi Lulusan (Lomba & Ujian)" },
  { kode: "SNP-4", nama: "Standar PTK (Pembinaan & Honorarium)" },
  { kode: "SNP-5", nama: "Standar Sarana & Prasarana" },
  { kode: "SNP-6", nama: "Standar Pengelolaan (Operasional Komite)" },
  { kode: "SNP-7", nama: "Standar Pembiayaan (Bantuan Siswa)" },
  { kode: "SNP-8", nama: "Standar Penilaian (Evaluasi & Rapor)" },
];

function makeCode(prefix: string): string {
  const d = new Date();
  const ym = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}`;
  const rnd = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `${prefix}-${ym}-${rnd}`;
}

async function resolveActiveAcademicYear(preferredId?: string | null) {
  if (preferredId) {
    const [found] = await db.select().from(academicYears).where(eq(academicYears.id, preferredId)).limit(1);
    if (found) return found;
  }
  const [active] = await db.select().from(academicYears).where(eq(academicYears.isActive, true)).limit(1);
  if (active) return active;
  const [latest] = await db.select().from(academicYears).orderBy(desc(academicYears.createdAt)).limit(1);
  if (!latest) throw new KomiteError("Tahun pelajaran belum tersedia di sistem master.", 400);
  return latest;
}

async function lockRows(txDb: any, tableName: string, ids: string[]) {
  if (!ids.length) return;
  await txDb.execute(
    sql`SELECT id FROM ${sql.raw(tableName)} WHERE id IN (${sql.join(ids.map((i) => sql`${i}::uuid`), sql`, `)}) FOR UPDATE`
  );
}

/** Records a cash transfer journal entry for verified wali setoran without counting new income. */
async function insertSetoranCashTransferJournal(
  txDb: any,
  params: {
    academicYearId: string;
    metodeSetor: string;
    nominal: number;
    batchId: string;
    kodeSetoran: string;
    userId: string;
    keteranganPrefix: string;
  }
) {
  await txDb.insert(komiteArusKas).values({
    nomorJurnal: makeCode("JRN"),
    academicYearId: params.academicYearId,
    jenisMutasi: "perpindahan_kas",
    akunKas: params.metodeSetor === "transfer" ? "bank_komite" : "kas_bendahara_tunai",
    kategoriArus: "PENYETORAN_WALI",
    arah: "masuk",
    nominal: params.nominal,
    isPendapatanRiil: false,
    referensiType: "setoran",
    referensiId: params.batchId,
    keterangan: `${params.keteranganPrefix} (${params.kodeSetoran}) — Pemindahan kas ke Bendahara (Bukan Pendapatan Baru)`,
    dibuatOleh: params.userId,
  });
}

/**
 * Enforces mandatory sequential SPP payment starting from oldest unpaid/partial month (FIFO).
 */
async function assertSppFifoOrder(
  txDb: any,
  studentId: string,
  allocations: Array<{ tagihanId: string; nominalBayar: number; nominalDiskon?: number }>
) {
  const allocMap = new Map(allocations.map((a) => [a.tagihanId, a]));
  const openSppBills = await txDb
    .select()
    .from(komiteTagihanSiswa)
    .where(
      and(
        eq(komiteTagihanSiswa.studentId, studentId),
        eq(komiteTagihanSiswa.kategori, "SPP"),
        inArray(komiteTagihanSiswa.status, ["belum_lunas", "sebagian"])
      )
    )
    .orderBy(asc(komiteTagihanSiswa.periodeUrut), asc(komiteTagihanSiswa.createdAt));

  const paidSppIds = openSppBills
    .filter((b: any) => allocMap.has(b.id))
    .map((b: any) => b);
  if (!paidSppIds.length) return;

  const maxPaidOrder = Math.max(...paidSppIds.map((b: any) => Number(b.periodeUrut || 0)));

  for (const older of openSppBills) {
    if (Number(older.periodeUrut || 0) < maxPaidOrder) {
      const al = allocMap.get(older.id);
      const settledInBatch = al ? al.nominalBayar + (al.nominalDiskon || 0) : 0;
      if (settledInBatch < older.sisaTagihan) {
        throw new KomiteError(
          `Pembayaran SPP wajib berurutan dari bulan tunggakan terlama (${older.labelTagihan}). Lunasi item terdahulu terlebih dahulu.`,
          400
        );
      }
    }
  }
}

async function notifyParentWaAsync(studentId: string, message: string) {
  try {
    const [cfg] = await db.select().from(komitePengaturan).limit(1);
    if (cfg && !cfg.waNotifOtomatis) return;
    const links = await db
      .select({ phone: parentLinks.phone, notifWa: parentLinks.notificationWa })
      .from(parentLinks)
      .where(eq(parentLinks.studentId, studentId));
    for (const l of links) {
      if (l.phone && l.notifWa !== false) {
        sendWhatsApp(l.phone, message).catch(() => {});
      }
    }
  } catch {
    // Non-blocking notification
  }
}

async function buildReceiptPayload(
  txDb: any,
  txRow: any,
  studentRow: any,
  classRow: any,
  items: any[],
  petugasName: string,
  signatureUrl: string | null
) {
  const [cfg] = await txDb.select().from(komitePengaturan).limit(1);
  const prefix = cfg?.prefixKuitansi || "KMT";
  const kuitansiNomor = makeCode(prefix);
  const hash = crypto
    .createHash("sha256")
    .update(`${txRow.id}:${kuitansiNomor}:${txRow.totalBayar}:${Date.now()}`)
    .digest("hex")
    .slice(0, 24);

  const snapshotJson = {
    nomorKuitansi: kuitansiNomor,
    nomorTransaksi: txRow.nomorTransaksi,
    tanggal: txRow.tanggalTransaksi,
    siswa: {
      nama: studentRow?.fullName || "-",
      nis: studentRow?.nis || "-",
      nisn: studentRow?.nisn || "-",
      kelas: classRow?.name || studentRow?.className || "-",
    },
    sumber: txRow.sumberPenerimaan,
    metode: txRow.metodePembayaran,
    custodyStatus: txRow.custodyStatus,
    totalBruto: txRow.totalBruto,
    totalDiskon: txRow.totalDiskon,
    totalBayar: txRow.totalBayar,
    alasanDiskon: txRow.alasanDiskon || null,
    petugasNama: petugasName,
    items,
  };

  const [kwt] = await txDb
    .insert(komiteKuitansi)
    .values({
      transaksiId: txRow.id,
      nomorKuitansi: kuitansiNomor,
      verifikasiHash: hash,
      petugasNamaSnapshot: petugasName,
      petugasSignatureUrl: signatureUrl,
      snapshotJson,
      isActive: true,
    })
    .returning();

  return kwt;
}

async function insertPaymentArusKas(
  txDb: any,
  params: {
    academicYearId: string;
    akunKas: string;
    detailRecords: Array<{ kategori: string; labelSnapshot: string; nominalDibayar: number }>;
    referensiId: string;
    keteranganPrefix: string;
    userId: string;
  }
) {
  const byCategory = new Map<string, { nominal: number; labels: string[] }>();
  for (const d of params.detailRecords) {
    const nom = Math.round(Number(d.nominalDibayar) || 0);
    if (nom <= 0) continue;
    const cur = byCategory.get(d.kategori) || { nominal: 0, labels: [] };
    cur.nominal += nom;
    cur.labels.push(d.labelSnapshot);
    byCategory.set(d.kategori, cur);
  }

  for (const [kategori, grp] of byCategory.entries()) {
    await txDb.insert(komiteArusKas).values({
      nomorJurnal: makeCode("JRN"),
      academicYearId: params.academicYearId,
      jenisMutasi: "pemasukan",
      akunKas: params.akunKas,
      kategoriArus: kategori,
      arah: "masuk",
      nominal: grp.nominal,
      isPendapatanRiil: true,
      referensiType: "transaksi",
      referensiId: params.referensiId,
      keterangan: `${params.keteranganPrefix} — ${grp.labels.join(", ")}`,
      dibuatOleh: params.userId,
    });
  }
}

export class KomiteService {
  static async getActiveChannels() {
    const [rekening, qris] = await Promise.all([
      db.select().from(komiteRekening).where(eq(komiteRekening.isActive, true)).orderBy(asc(komiteRekening.urutan)),
      db.select().from(komiteQris).where(eq(komiteQris.isActive, true)).orderBy(desc(komiteQris.createdAt)),
    ]);
    return { rekening, qris };
  }

  static async getAccountBalances(txDb: any = db) {
    const rows = await txDb
      .select({
        akunKas: komiteArusKas.akunKas,
        arah: komiteArusKas.arah,
        nominal: komiteArusKas.nominal,
      })
      .from(komiteArusKas)
      .where(inArray(komiteArusKas.akunKas, ["kas_bendahara_tunai", "bank_komite"]));

    let kasTunai = 0;
    let bankKomite = 0;
    for (const r of rows) {
      const delta = r.arah === "masuk" ? r.nominal : -r.nominal;
      if (r.akunKas === "kas_bendahara_tunai") kasTunai += delta;
      else if (r.akunKas === "bank_komite") bankKomite += delta;
    }
    return {
      kas_bendahara_tunai: kasTunai,
      bank_komite: bankKomite,
      totalBendahara: kasTunai + bankKomite,
    };
  }
  // ─── Dashboard & Summary ──────────────────────────────────────────────
  static async getDashboardSummary(access: KomiteAccessProfile, filters: { academicYearId?: string; startDate?: string; endDate?: string }) {
    const scopedClassIds = access.hasGlobalScope ? null : access.ownedClassIds;

    // 1. Tagihan Piutang (Non-Kas) — dipisahkan DSPT vs SPP vs Daftar Ulang
    const billConditions: any[] = [sql`${komiteTagihanSiswa.status} != 'nonaktif_mutasi'`];
    if (filters.academicYearId) billConditions.push(eq(komiteTagihanSiswa.academicYearId, filters.academicYearId));

    const billRows = await db
      .select({
        studentId: komiteTagihanSiswa.studentId,
        kategori: komiteTagihanSiswa.kategori,
        nominalNetto: komiteTagihanSiswa.nominalNetto,
        nominalTerbayar: komiteTagihanSiswa.nominalTerbayar,
        sisaTagihan: komiteTagihanSiswa.sisaTagihan,
        status: komiteTagihanSiswa.status,
        classId: studentProfiles.classId,
      })
      .from(komiteTagihanSiswa)
      .innerJoin(studentProfiles, eq(komiteTagihanSiswa.studentId, studentProfiles.id))
      .where(and(...billConditions));

    const filteredBills = scopedClassIds
      ? billRows.filter((r) => r.classId && scopedClassIds.includes(r.classId))
      : billRows;

    const waliTargetSisa = filteredBills.reduce((s, b) => s + b.sisaTagihan, 0);
    const waliTotalTagihan = filteredBills.reduce((s, b) => s + b.nominalNetto, 0);
    const waliSiswaMenunggakCount = new Set(
      filteredBills.filter((b) => b.sisaTagihan > 0).map((b) => b.studentId)
    ).size;

    const sumCat = (cat: string) => {
      const items = filteredBills.filter((b) => b.kategori === cat);
      return {
        totalTagihan: items.reduce((s, b) => s + b.nominalNetto, 0),
        totalTerbayar: items.reduce((s, b) => s + b.nominalTerbayar, 0),
        totalTunggakan: items.reduce((s, b) => s + b.sisaTagihan, 0),
        lunasCount: items.filter((b) => b.status === "lunas").length,
        totalItems: items.length,
      };
    };

    // 2. Kas Riil (Kas Bendahara hanya untuk Bendahara Komite, Kamad & Wakamad)
    const [activePetugasRows, activeRekRows, activeQrisRows] = await Promise.all([
      db.select({ id: komitePetugasAkses.id }).from(komitePetugasAkses).where(eq(komitePetugasAkses.isActive, true)),
      db.select({ id: komiteRekening.id }).from(komiteRekening).where(eq(komiteRekening.isActive, true)),
      db.select({ id: komiteQris.id }).from(komiteQris).where(eq(komiteQris.isActive, true)),
    ]);

    let kasSummary: any = {
      totalPemasukan: 0,
      totalPengeluaran: 0,
      totalKoreksi: 0,
      saldoKasTotal: null,
      kasBendahara: null,
      kasWaliTotal: 0,
      kasWaliBelumDisetor: 0,
      kasWaliMenungguKonfirmasi: 0,
      totalSetoranDikonfirmasi: 0,
      pendingOnlineCount: 0,
      pendingOnlineNominal: 0,
      pendingSetoranCount: 0,
      pendingSetoranNominal: 0,
      unsubmittedWaliTxCount: 0,
      waliTargetSisa,
      waliTotalTagihan,
      waliSiswaMenunggakCount,
      petugasAktifCount: activePetugasRows.length,
      rekeningAktifCount: activeRekRows.length,
      qrisAktifCount: activeQrisRows.length,
      kasirTotalDiterima: 0,
    };

    if (access.hasGlobalScope) {
      const kasConds: any[] = [];
      if (filters.academicYearId) kasConds.push(eq(komiteArusKas.academicYearId, filters.academicYearId));
      if (filters.startDate) kasConds.push(gte(komiteArusKas.tanggalMutasi, new Date(filters.startDate)));
      if (filters.endDate) kasConds.push(lte(komiteArusKas.tanggalMutasi, new Date(filters.endDate + "T23:59:59")));

      const arusRows = await db
        .select()
        .from(komiteArusKas)
        .where(kasConds.length ? and(...kasConds) : undefined);

      const totalPemasukan = arusRows
        .filter((a) => a.jenisMutasi === "pemasukan" && a.isPendapatanRiil)
        .reduce((s, a) => s + a.nominal, 0);
      const totalPengeluaran = arusRows
        .filter((a) => a.jenisMutasi === "pengeluaran")
        .reduce((s, a) => s + a.nominal, 0);
      const totalKoreksi = arusRows
        .filter((a) => a.jenisMutasi === "koreksi")
        .reduce((s, a) => s + a.nominal, 0);

      const txFilterConds: any[] = [];
      if (filters.academicYearId) txFilterConds.push(eq(komiteTransaksi.academicYearId, filters.academicYearId));
      if (filters.startDate) txFilterConds.push(gte(komiteTransaksi.tanggalTransaksi, new Date(filters.startDate)));
      if (filters.endDate) txFilterConds.push(lte(komiteTransaksi.tanggalTransaksi, new Date(filters.endDate + "T23:59:59")));

      const waliHeld = await db
        .select({
          totalBayar: komiteTransaksi.totalBayar,
          custodyStatus: komiteTransaksi.custodyStatus,
        })
        .from(komiteTransaksi)
        .where(
          and(
            eq(komiteTransaksi.statusPembayaran, "sah"),
            eq(komiteTransaksi.sumberPenerimaan, "wali_kelas"),
            inArray(komiteTransaksi.custodyStatus, ["di_wali_kelas", "menunggu_setoran"]),
            ...txFilterConds
          )
        );

      const kasirTxs = await db
        .select({ totalBayar: komiteTransaksi.totalBayar })
        .from(komiteTransaksi)
        .where(and(eq(komiteTransaksi.statusPembayaran, "sah"), eq(komiteTransaksi.sumberPenerimaan, "kasir"), ...txFilterConds));
      const kasirTotalDiterima = kasirTxs.reduce((s, t) => s + t.totalBayar, 0);

      const kasWaliBelumDisetor = waliHeld
        .filter((t) => t.custodyStatus === "di_wali_kelas")
        .reduce((s, t) => s + t.totalBayar, 0);
      const kasWaliMenungguKonfirmasi = waliHeld
        .filter((t) => t.custodyStatus === "menunggu_setoran")
        .reduce((s, t) => s + t.totalBayar, 0);
      const kasWaliTotal = kasWaliBelumDisetor + kasWaliMenungguKonfirmasi;

      const saldoKasTotal = totalPemasukan - totalPengeluaran - totalKoreksi;
      const kasBendahara = saldoKasTotal - kasWaliTotal;

      const setoranRows = await db.select().from(komiteSetoranWali);
      const filteredDiterimaSetoran = setoranRows.filter((s) => {
        if (s.status !== "diterima") return false;
        if (filters.startDate && new Date(s.tanggalSetor) < new Date(filters.startDate)) return false;
        if (filters.endDate && new Date(s.tanggalSetor) > new Date(filters.endDate + "T23:59:59")) return false;
        return true;
      });
      const totalSetoranDikonfirmasi = filteredDiterimaSetoran.reduce((s, r) => s + r.totalNominal, 0);
      const pendingSetoran = setoranRows.filter((s) => s.status === "menunggu_konfirmasi");

      const pendingOnline = await db
        .select({ nominal: komitePembayaranOnline.nominalDiajukan })
        .from(komitePembayaranOnline)
        .where(inArray(komitePembayaranOnline.statusVerifikasi, ["menunggu_verifikasi", "janji_bayar_kontan"]));

      kasSummary = {
        ...kasSummary,
        totalPemasukan: access.canViewKasBendahara ? totalPemasukan : 0,
        totalPengeluaran: access.canViewKasBendahara ? totalPengeluaran : 0,
        totalKoreksi: access.canViewKasBendahara ? totalKoreksi : 0,
        saldoKasTotal: access.canViewKasBendahara ? saldoKasTotal : null,
        kasBendahara: access.canViewKasBendahara ? kasBendahara : null,
        kasWaliTotal,
        kasWaliBelumDisetor,
        kasWaliMenungguKonfirmasi,
        totalSetoranDikonfirmasi,
        pendingOnlineCount: pendingOnline.length,
        pendingOnlineNominal: pendingOnline.reduce((s, r) => s + r.nominal, 0),
        pendingSetoranCount: access.canConfirmSetoran ? pendingSetoran.length : 0,
        pendingSetoranQueueCount: pendingSetoran.length,
        pendingSetoranNominal: pendingSetoran.reduce((s, r) => s + r.totalNominal, 0),
        unsubmittedWaliTxCount: waliHeld.filter((t) => t.custodyStatus === "di_wali_kelas").length,
        kasirTotalDiterima,
      };
    } else if (access.employeeId) {
      const waliConds: any[] = [
        eq(komiteTransaksi.sumberPenerimaan, "wali_kelas"),
        eq(komiteTransaksi.waliKelasId, access.employeeId),
        eq(komiteTransaksi.statusPembayaran, "sah"),
      ];
      if (filters.academicYearId) waliConds.push(eq(komiteTransaksi.academicYearId, filters.academicYearId));
      if (filters.startDate) waliConds.push(gte(komiteTransaksi.tanggalTransaksi, new Date(filters.startDate)));
      if (filters.endDate) waliConds.push(lte(komiteTransaksi.tanggalTransaksi, new Date(filters.endDate + "T23:59:59")));

      const myTxs = await db
        .select()
        .from(komiteTransaksi)
        .where(and(...waliConds));
      kasSummary.totalPemasukan = myTxs.reduce((s, t) => s + t.totalBayar, 0);
      kasSummary.kasWaliBelumDisetor = myTxs
        .filter((t) => t.custodyStatus === "di_wali_kelas")
        .reduce((s, t) => s + t.totalBayar, 0);
      kasSummary.kasWaliMenungguKonfirmasi = myTxs
        .filter((t) => t.custodyStatus === "menunggu_setoran")
        .reduce((s, t) => s + t.totalBayar, 0);
      kasSummary.totalSetoranDikonfirmasi = myTxs
        .filter((t) => t.custodyStatus === "disetor_bendahara")
        .reduce((s, t) => s + t.totalBayar, 0);
      kasSummary.kasWaliTotal = kasSummary.kasWaliBelumDisetor + kasSummary.kasWaliMenungguKonfirmasi;
      kasSummary.unsubmittedWaliTxCount = myTxs.filter((t) => t.custodyStatus === "di_wali_kelas").length;
    }

    // 3. Transaksi Terbaru (scoped)
    const txQuery = db
      .select({
        id: komiteTransaksi.id,
        nomorTransaksi: komiteTransaksi.nomorTransaksi,
        tanggalTransaksi: komiteTransaksi.tanggalTransaksi,
        sumberPenerimaan: komiteTransaksi.sumberPenerimaan,
        metodePembayaran: komiteTransaksi.metodePembayaran,
        totalBayar: komiteTransaksi.totalBayar,
        statusPembayaran: komiteTransaksi.statusPembayaran,
        custodyStatus: komiteTransaksi.custodyStatus,
        studentName: studentProfiles.fullName,
        className: studentProfiles.className,
        classId: studentProfiles.classId,
      })
      .from(komiteTransaksi)
      .leftJoin(studentProfiles, eq(komiteTransaksi.studentId, studentProfiles.id))
      .orderBy(desc(komiteTransaksi.tanggalTransaksi))
      .limit(12);

    const recentRaw = await txQuery;
    const recentTransactions = scopedClassIds
      ? recentRaw.filter((t) => t.classId && scopedClassIds.includes(t.classId)).slice(0, 6)
      : recentRaw.slice(0, 6);

    return {
      dspt: sumCat("DSPT"),
      spp: sumCat("SPP"),
      daftarUlang: sumCat("DAFTAR_ULANG"),
      kas: kasSummary,
      recentTransactions,
    };
  }

  // ─── Tarif & Tagihan DSPT / SPP ───────────────────────────────────────
  static async listTarif() {
    return db
      .select({
        id: komiteTarifMaster.id,
        kategori: komiteTarifMaster.kategori,
        namaTarif: komiteTarifMaster.namaTarif,
        academicYearId: komiteTarifMaster.academicYearId,
        tahunAjaran: academicYears.tahunAjaran,
        angkatanKode: komiteTarifMaster.angkatanKode,
        tingkat: komiteTarifMaster.tingkat,
        nominalDefault: komiteTarifMaster.nominalDefault,
        isActive: komiteTarifMaster.isActive,
      })
      .from(komiteTarifMaster)
      .leftJoin(academicYears, eq(komiteTarifMaster.academicYearId, academicYears.id))
      .orderBy(desc(komiteTarifMaster.createdAt));
  }

  static async createTarif(data: any) {
    await AcademicPeriodService.assertAcademicYearWritable(data?.academicYearId);
    const [row] = await db.insert(komiteTarifMaster).values(data).returning();
    return row;
  }

  static async updateTarif(id: string, data: any) {
    const [existing] = await db
      .select({ academicYearId: komiteTarifMaster.academicYearId })
      .from(komiteTarifMaster)
      .where(eq(komiteTarifMaster.id, id))
      .limit(1);
    if (!existing) throw new KomiteError("Tarif master tidak ditemukan.", 404);
    await AcademicPeriodService.assertAcademicYearWritable(existing.academicYearId);
    if (data?.academicYearId && data.academicYearId !== existing.academicYearId) {
      await AcademicPeriodService.assertAcademicYearWritable(data.academicYearId);
    }

    const [row] = await db
      .update(komiteTarifMaster)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(komiteTarifMaster.id, id))
      .returning();
    if (!row) throw new KomiteError("Tarif master tidak ditemukan.", 404);
    return row;
  }

  static async deleteTarif(id: string) {
    const [existing] = await db
      .select({ academicYearId: komiteTarifMaster.academicYearId })
      .from(komiteTarifMaster)
      .where(eq(komiteTarifMaster.id, id))
      .limit(1);
    if (!existing) throw new KomiteError("Tarif master tidak ditemukan.", 404);
    await AcademicPeriodService.assertAcademicYearWritable(existing.academicYearId);

    const [row] = await db.delete(komiteTarifMaster).where(eq(komiteTarifMaster.id, id)).returning();
    if (!row) throw new KomiteError("Tarif master tidak ditemukan.", 404);
    return { success: true, id: row.id };
  }

  static async listTagihan(
    access: KomiteAccessProfile,
    filters: { kategori?: string; academicYearId?: string; classId?: string; status?: string; search?: string }
  ) {
    const conds: any[] = [];
    if (filters.kategori) conds.push(eq(komiteTagihanSiswa.kategori, filters.kategori));
    if (filters.academicYearId) conds.push(eq(komiteTagihanSiswa.academicYearId, filters.academicYearId));
    if (filters.status && filters.status !== "ALL") conds.push(eq(komiteTagihanSiswa.status, filters.status));

    const rows = await db
      .select({
        id: komiteTagihanSiswa.id,
        studentId: komiteTagihanSiswa.studentId,
        studentName: studentProfiles.fullName,
        nis: studentProfiles.nis,
        nisn: studentProfiles.nisn,
        studentStatus: studentProfiles.status,
        classId: studentProfiles.classId,
        className: studentProfiles.className,
        academicYearId: komiteTagihanSiswa.academicYearId,
        tahunAjaran: academicYears.tahunAjaran,
        kategori: komiteTagihanSiswa.kategori,
        jenisSub: komiteTagihanSiswa.jenisSub,
        periodeKode: komiteTagihanSiswa.periodeKode,
        periodeUrut: komiteTagihanSiswa.periodeUrut,
        labelTagihan: komiteTagihanSiswa.labelTagihan,
        nominalAwal: komiteTagihanSiswa.nominalAwal,
        nominalDiskon: komiteTagihanSiswa.nominalDiskon,
        nominalNetto: komiteTagihanSiswa.nominalNetto,
        nominalTerbayar: komiteTagihanSiswa.nominalTerbayar,
        sisaTagihan: komiteTagihanSiswa.sisaTagihan,
        status: komiteTagihanSiswa.status,
        nonaktifAlasan: komiteTagihanSiswa.nonaktifAlasan,
      })
      .from(komiteTagihanSiswa)
      .innerJoin(studentProfiles, eq(komiteTagihanSiswa.studentId, studentProfiles.id))
      .leftJoin(academicYears, eq(komiteTagihanSiswa.academicYearId, academicYears.id))
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(asc(komiteTagihanSiswa.periodeUrut), asc(studentProfiles.fullName));

    const q = filters.search?.trim().toLowerCase();
    return rows.filter((r) => {
      if (!access.hasGlobalScope && (!r.classId || !access.ownedClassIds.includes(r.classId))) return false;
      if (filters.classId && filters.classId !== "ALL" && r.classId !== filters.classId) return false;
      if (q) {
        const hit =
          (r.studentName || "").toLowerCase().includes(q) ||
          (r.nis || "").toLowerCase().includes(q) ||
          (r.nisn || "").toLowerCase().includes(q) ||
          r.labelTagihan.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }

  static async generateTagihan(input: {
    academicYearId: string;
    kategori: "DSPT" | "SPP" | "DAFTAR_ULANG";
    jenisSub: string;
    periodeKode: string;
    periodeUrut: number;
    labelTagihan: string;
    nominalAwal: number;
    classId?: string | null;
    studentId?: string | null;
    tarifId?: string | null;
  }) {
    await AcademicPeriodService.assertAcademicYearWritable(input.academicYearId);
    let targetStudents: Array<{ id: string; classId: string | null }> = [];
    if (input.studentId) {
      const [s] = await db
        .select({ id: studentProfiles.id, classId: studentProfiles.classId, status: studentProfiles.status })
        .from(studentProfiles)
        .where(eq(studentProfiles.id, input.studentId))
        .limit(1);
      if (!s) throw new KomiteError("Siswa tidak ditemukan.", 404);
      targetStudents = [s];
    } else {
      const conds: any[] = [inArray(studentProfiles.status, ["active", "Aktif"])];
      if (input.classId) conds.push(eq(studentProfiles.classId, input.classId));
      targetStudents = await db
        .select({ id: studentProfiles.id, classId: studentProfiles.classId })
        .from(studentProfiles)
        .where(and(...conds));
    }

    if (!targetStudents.length) throw new KomiteError("Tidak ada siswa aktif yang memenuhi kriteria.", 400);

    let createdCount = 0;
    for (const s of targetStudents) {
      const res = await db
        .insert(komiteTagihanSiswa)
        .values({
          studentId: s.id,
          academicYearId: input.academicYearId,
          tarifId: input.tarifId || null,
          classIdSnapshot: s.classId,
          kategori: input.kategori,
          jenisSub: input.jenisSub,
          periodeKode: input.periodeKode,
          periodeUrut: input.periodeUrut,
          labelTagihan: input.labelTagihan,
          nominalAwal: input.nominalAwal,
          nominalDiskon: 0,
          nominalNetto: input.nominalAwal,
          nominalTerbayar: 0,
          sisaTagihan: input.nominalAwal,
          status: "belum_lunas",
        })
        .onConflictDoNothing()
        .returning({ id: komiteTagihanSiswa.id });
      if (res.length) createdCount++;
    }

    return { createdCount, totalTargets: targetStudents.length };
  }

  static async updateTagihan(tagihanId: string, patch: any) {
    return db.transaction(async (txDb) => {
      await lockRows(txDb, "komite_tagihan_siswa", [tagihanId]);
      const [cur] = await txDb.select().from(komiteTagihanSiswa).where(eq(komiteTagihanSiswa.id, tagihanId)).limit(1);
      if (!cur) throw new KomiteError("Tagihan tidak ditemukan.", 404);
      if (patch?.status !== "nonaktif_mutasi") {
        await AcademicPeriodService.assertAcademicYearWritable(cur.academicYearId);
      }

      const newAwal = patch.nominalAwal !== undefined ? patch.nominalAwal : cur.nominalAwal;
      const newDiskon = patch.nominalDiskon !== undefined ? patch.nominalDiskon : cur.nominalDiskon;
      const newNetto = Math.max(0, newAwal - newDiskon);
      if (newNetto < cur.nominalTerbayar) {
        throw new KomiteError("Nominal netto baru tidak boleh lebih kecil dari dana yang sudah terbayar.", 400);
      }
      const newSisa = newNetto - cur.nominalTerbayar;
      const derivedStatus =
        patch.status === "nonaktif_mutasi"
          ? "nonaktif_mutasi"
          : newSisa === 0
            ? "lunas"
            : cur.nominalTerbayar > 0
              ? "sebagian"
              : "belum_lunas";

      const [updated] = await txDb
        .update(komiteTagihanSiswa)
        .set({
          nominalAwal: newAwal,
          nominalDiskon: newDiskon,
          nominalNetto: newNetto,
          sisaTagihan: newSisa,
          labelTagihan: patch.labelTagihan ?? cur.labelTagihan,
          status: derivedStatus,
          nonaktifAlasan: derivedStatus === "nonaktif_mutasi" ? (patch.nonaktifAlasan || "Dinonaktifkan petugas") : null,
          nonaktifAt: derivedStatus === "nonaktif_mutasi" ? new Date() : null,
          updatedAt: new Date(),
        })
        .where(eq(komiteTagihanSiswa.id, tagihanId))
        .returning();

      return updated;
    });
  }

  /**
   * Automatically deactivates open Komite bills when a student mutates out / graduates.
   * Implements approved policy: "nonaktif sejak mutasi".
   */
  static async deactivateBillsOnStudentMutation(studentId: string, reason: string) {
    return db
      .update(komiteTagihanSiswa)
      .set({
        status: "nonaktif_mutasi",
        nonaktifAlasan: reason,
        nonaktifAt: new Date(),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(komiteTagihanSiswa.studentId, studentId),
          inArray(komiteTagihanSiswa.status, ["belum_lunas", "sebagian"])
        )
      )
      .returning({ id: komiteTagihanSiswa.id });
  }

  static async getStudentFinanceDetail(access: KomiteAccessProfile, studentId: string) {
    const [stu] = await db
      .select({
        id: studentProfiles.id,
        fullName: studentProfiles.fullName,
        nis: studentProfiles.nis,
        nisn: studentProfiles.nisn,
        classId: studentProfiles.classId,
        className: studentProfiles.className,
        status: studentProfiles.status,
      })
      .from(studentProfiles)
      .where(eq(studentProfiles.id, studentId))
      .limit(1);

    if (!stu) throw new KomiteError("Siswa tidak ditemukan.", 404);
    if (!access.hasGlobalScope && (!stu.classId || !access.ownedClassIds.includes(stu.classId))) {
      throw new KomiteError("IDOR Ditolak: Siswa bukan anggota kelas binaan Anda.", 403);
    }

    const [cls] = stu.classId
      ? await db
          .select({ id: classes.id, name: classes.name, homeroomTeacherId: classes.homeroomTeacherId, waliName: employees.name })
          .from(classes)
          .leftJoin(employees, eq(classes.homeroomTeacherId, employees.id))
          .where(eq(classes.id, stu.classId))
          .limit(1)
      : [null];

    const bills = await db
      .select({
        id: komiteTagihanSiswa.id,
        academicYearId: komiteTagihanSiswa.academicYearId,
        tahunAjaran: academicYears.tahunAjaran,
        kategori: komiteTagihanSiswa.kategori,
        jenisSub: komiteTagihanSiswa.jenisSub,
        periodeKode: komiteTagihanSiswa.periodeKode,
        periodeUrut: komiteTagihanSiswa.periodeUrut,
        labelTagihan: komiteTagihanSiswa.labelTagihan,
        nominalAwal: komiteTagihanSiswa.nominalAwal,
        nominalDiskon: komiteTagihanSiswa.nominalDiskon,
        nominalNetto: komiteTagihanSiswa.nominalNetto,
        nominalTerbayar: komiteTagihanSiswa.nominalTerbayar,
        sisaTagihan: komiteTagihanSiswa.sisaTagihan,
        status: komiteTagihanSiswa.status,
        nonaktifAlasan: komiteTagihanSiswa.nonaktifAlasan,
      })
      .from(komiteTagihanSiswa)
      .leftJoin(academicYears, eq(komiteTagihanSiswa.academicYearId, academicYears.id))
      .where(eq(komiteTagihanSiswa.studentId, studentId))
      .orderBy(asc(komiteTagihanSiswa.periodeUrut));

    const txs = await db
      .select({
        id: komiteTransaksi.id,
        nomorTransaksi: komiteTransaksi.nomorTransaksi,
        tanggalTransaksi: komiteTransaksi.tanggalTransaksi,
        sumberPenerimaan: komiteTransaksi.sumberPenerimaan,
        metodePembayaran: komiteTransaksi.metodePembayaran,
        totalBruto: komiteTransaksi.totalBruto,
        totalDiskon: komiteTransaksi.totalDiskon,
        totalBayar: komiteTransaksi.totalBayar,
        statusPembayaran: komiteTransaksi.statusPembayaran,
        custodyStatus: komiteTransaksi.custodyStatus,
        kuitansiNomor: komiteKuitansi.nomorKuitansi,
        kuitansiActive: komiteKuitansi.isActive,
      })
      .from(komiteTransaksi)
      .leftJoin(komiteKuitansi, eq(komiteTransaksi.id, komiteKuitansi.transaksiId))
      .where(eq(komiteTransaksi.studentId, studentId))
      .orderBy(desc(komiteTransaksi.tanggalTransaksi));

    const activeBills = bills.filter((b) => b.status !== "nonaktif_mutasi");
    return {
      student: stu,
      classInfo: cls || null,
      bills,
      summary: {
        totalTagihan: activeBills.reduce((s, b) => s + b.nominalNetto, 0),
        totalTerbayar: activeBills.reduce((s, b) => s + b.nominalTerbayar, 0),
        totalSisa: activeBills.reduce((s, b) => s + b.sisaTagihan, 0),
      },
      transactions: txs,
    };
  }

  // ─── Core Atomic Payment Allocator ────────────────────────────────────
  private static async settleBillsInternal(
    txDb: any,
    studentId: string,
    allocations: Array<{ tagihanId: string; nominalBayar: number; nominalDiskon?: number }>
  ) {
    const billIds = allocations.map((a) => a.tagihanId);
    await lockRows(txDb, "komite_tagihan_siswa", billIds);
    await assertSppFifoOrder(txDb, studentId, allocations);

    const lockedBills = await txDb
      .select()
      .from(komiteTagihanSiswa)
      .where(and(eq(komiteTagihanSiswa.studentId, studentId), inArray(komiteTagihanSiswa.id, billIds)));

    if (lockedBills.length !== billIds.length) {
      throw new KomiteError("Satu atau lebih item tagihan siswa tidak valid.", 400);
    }

    const billMap = new Map<string, any>(lockedBills.map((b: any) => [b.id, b]));
    let totalBruto = 0;
    let totalDiskon = 0;
    let totalBayar = 0;
    const detailRecords: any[] = [];

    for (const al of allocations) {
      const b = billMap.get(al.tagihanId);
      if (b.status === "nonaktif_mutasi") {
        throw new KomiteError(`Tagihan "${b.labelTagihan}" sudah dinonaktifkan karena mutasi/lulus.`, 400);
      }
      const bayar = Math.round(al.nominalBayar || 0);
      const disc = Math.round(al.nominalDiskon || 0);
      if (bayar < 0 || disc < 0 || (bayar === 0 && disc === 0)) {
        throw new KomiteError(`Nominal pembayaran untuk "${b.labelTagihan}" harus lebih dari Rp0.`, 400);
      }
      if (bayar + disc > b.sisaTagihan) {
        throw new KomiteError(
          `Pembayaran + diskon (${bayar + disc}) melebihi sisa tagihan "${b.labelTagihan}" (${b.sisaTagihan}).`,
          400
        );
      }

      const newDiskon = b.nominalDiskon + disc;
      const newNetto = b.nominalAwal - newDiskon;
      const newTerbayar = b.nominalTerbayar + bayar;
      const newSisa = newNetto - newTerbayar;
      const newStatus = newSisa === 0 ? "lunas" : newTerbayar > 0 ? "sebagian" : "belum_lunas";

      await txDb
        .update(komiteTagihanSiswa)
        .set({
          nominalDiskon: newDiskon,
          nominalNetto: newNetto,
          nominalTerbayar: newTerbayar,
          sisaTagihan: newSisa,
          status: newStatus,
          updatedAt: new Date(),
        })
        .where(eq(komiteTagihanSiswa.id, b.id));

      totalBruto += bayar + disc;
      totalDiskon += disc;
      totalBayar += bayar;
      detailRecords.push({
        tagihanId: b.id,
        kategori: b.kategori,
        labelSnapshot: b.labelTagihan,
        nominalDibayar: bayar,
        nominalDiskon: disc,
      });
    }

    if (totalBayar <= 0) {
      throw new KomiteError("Total uang diterima bersih harus lebih besar dari Rp0.", 400);
    }

    return { totalBruto, totalDiskon, totalBayar, detailRecords };
  }

  // ─── Jalur 2: Kasir Daftar Ulang ──────────────────────────────────────
  static async recordKasirPayment(access: KomiteAccessProfile, input: any) {
    // Idempotency replay check
    const [existing] = await db
      .select()
      .from(komiteTransaksi)
      .where(eq(komiteTransaksi.idempotencyKey, input.idempotencyKey))
      .limit(1);
    if (existing) return { idempotentReplay: true, transaction: existing };

    const hasDiscount = input.allocations.some((a: any) => (a.nominalDiskon || 0) > 0);
    if (hasDiscount && !access.canDiscount) {
      throw new KomiteError("Kebijakan Madrasah: Pemberian diskon hanya berwenang dilakukan oleh Bendahara Komite atau Kepala Madrasah.", 403);
    }

    const activeYear = await resolveActiveAcademicYear();

    const result = await db.transaction(async (txDb) => {
      const [stu] = await txDb
        .select()
        .from(studentProfiles)
        .where(eq(studentProfiles.id, input.studentId))
        .limit(1);
      if (!stu) throw new KomiteError("Siswa tidak ditemukan.", 404);

      const [cls] = stu.classId
        ? await txDb.select().from(classes).where(eq(classes.id, stu.classId)).limit(1)
        : [null];

      const settled = await this.settleBillsInternal(txDb, stu.id, input.allocations);
      const nomorTx = makeCode("KMT");

      const [txRow] = await txDb
        .insert(komiteTransaksi)
        .values({
          nomorTransaksi: nomorTx,
          idempotencyKey: input.idempotencyKey,
          studentId: stu.id,
          classIdSnapshot: stu.classId,
          academicYearId: activeYear.id,
          sumberPenerimaan: "kasir",
          metodePembayaran: input.metodePembayaran,
          rekeningId: input.rekeningId || null,
          qrisId: input.qrisId || null,
          petugasUserId: access.userId,
          totalBruto: settled.totalBruto,
          totalDiskon: settled.totalDiskon,
          totalBayar: settled.totalBayar,
          alasanDiskon: input.alasanDiskon || null,
          statusPembayaran: "sah",
          custodyStatus: "tidak_relevan",
          catatan: input.catatan || null,
        })
        .returning();

      for (const d of settled.detailRecords) {
        await txDb.insert(komiteTransaksiDetail).values({
          transaksiId: txRow.id,
          ...d,
        });
      }

      const petugasName = access.employeeName || "Petugas Kasir Komite";
      const kwt = await buildReceiptPayload(txDb, txRow, stu, cls, settled.detailRecords, petugasName, access.signatureUrl);

      const akunKas = input.metodePembayaran === "tunai" ? "kas_bendahara_tunai" : "bank_komite";
      await insertPaymentArusKas(txDb, {
        academicYearId: activeYear.id,
        akunKas,
        detailRecords: settled.detailRecords,
        referensiId: txRow.id,
        keteranganPrefix: `Kasir (${input.metodePembayaran.toUpperCase()}): ${stu.fullName}`,
        userId: access.userId,
      });

      return { transaction: txRow, kuitansi: kwt, studentName: stu.fullName };
    });

    notifyParentWaAsync(
      input.studentId,
      `Kuitansi ${result.kuitansi.nomorKuitansi}: Pembayaran Komite an. ${result.studentName} sebesar Rp${result.transaction.totalBayar.toLocaleString("id-ID")} diterima via Kasir MandaApp.`
    );

    return result;
  }

  // ─── Jalur 1: Wali Kelas Pembayaran & Penyetoran ──────────────────────
  static async recordWaliPayment(access: KomiteAccessProfile, input: any) {
    const [existing] = await db
      .select()
      .from(komiteTransaksi)
      .where(eq(komiteTransaksi.idempotencyKey, input.idempotencyKey))
      .limit(1);
    if (existing) return { idempotentReplay: true, transaction: existing };

    if (!access.employeeId) {
      throw new KomiteError("Akun Anda belum terhubung ke profil pegawai/wali kelas.", 400);
    }

    const activeYear = await resolveActiveAcademicYear();

    const result = await db.transaction(async (txDb) => {
      const [stu] = await txDb
        .select()
        .from(studentProfiles)
        .where(eq(studentProfiles.id, input.studentId))
        .limit(1);
      if (!stu) throw new KomiteError("Siswa tidak ditemukan.", 404);

      if (!access.hasGlobalScope && (!stu.classId || !access.ownedClassIds.includes(stu.classId))) {
        throw new KomiteError("IDOR Ditolak: Anda hanya berwenang menerima pembayaran siswa di kelas binaan Anda.", 403);
      }

      const [cls] = stu.classId
        ? await txDb.select().from(classes).where(eq(classes.id, stu.classId)).limit(1)
        : [null];

      const settled = await this.settleBillsInternal(txDb, stu.id, input.allocations);
      const waliEmpId = cls?.homeroomTeacherId || access.employeeId!;

      const [txRow] = await txDb
        .insert(komiteTransaksi)
        .values({
          nomorTransaksi: makeCode("KMT"),
          idempotencyKey: input.idempotencyKey,
          studentId: stu.id,
          classIdSnapshot: stu.classId,
          academicYearId: activeYear.id,
          sumberPenerimaan: "wali_kelas",
          metodePembayaran: "tunai",
          petugasUserId: access.userId,
          waliKelasId: waliEmpId,
          totalBruto: settled.totalBruto,
          totalDiskon: 0,
          totalBayar: settled.totalBayar,
          statusPembayaran: "sah", // Pembayaran siswa langsung diakui sah!
          custodyStatus: "di_wali_kelas", // Uang belum disetorkan ke Bendahara
          catatan: input.catatan || null,
        })
        .returning();

      for (const d of settled.detailRecords) {
        await txDb.insert(komiteTransaksiDetail).values({ transaksiId: txRow.id, ...d });
      }

      const waliName = access.employeeName || "Wali Kelas";
      const kwt = await buildReceiptPayload(txDb, txRow, stu, cls, settled.detailRecords, waliName, access.signatureUrl);

      await insertPaymentArusKas(txDb, {
        academicYearId: activeYear.id,
        akunKas: "kas_wali_kelas",
        detailRecords: settled.detailRecords,
        referensiId: txRow.id,
        keteranganPrefix: `Wali Kelas (${cls?.name || "-"}): ${stu.fullName}`,
        userId: access.userId,
      });

      return { transaction: txRow, kuitansi: kwt, studentName: stu.fullName };
    });

    notifyParentWaAsync(
      input.studentId,
      `Bukti Terima Wali Kelas ${result.kuitansi.nomorKuitansi}: Pembayaran an. ${result.studentName} Rp${result.transaction.totalBayar.toLocaleString("id-ID")} telah SAH dicatat.`
    );

    return result;
  }

  static async getWaliWorkspace(access: KomiteAccessProfile, filterWaliId?: string) {
    const canSeeGlobalSetoran = Boolean(access.canConfirmSetoran || access.hasGlobalScope);
    const computeTxSummary = (list: any[]) => {
      const sah = list.filter((t) => t.statusPembayaran === "sah");
      return {
        totalDiterima: sah.reduce((s, t) => s + t.totalBayar, 0),
        belumDisetor: sah.filter((t) => t.custodyStatus === "di_wali_kelas").reduce((s, t) => s + t.totalBayar, 0),
        menungguKonfirmasi: sah.filter((t) => t.custodyStatus === "menunggu_setoran").reduce((s, t) => s + t.totalBayar, 0),
        sudahDisetor: sah.filter((t) => t.custodyStatus === "disetor_bendahara").reduce((s, t) => s + t.totalBayar, 0),
      };
    };

    const queryWaliTxs = async (empId?: string | null, allGlobal = false) => {
      if (!empId && !allGlobal) return [];
      const conds: any[] = [eq(komiteTransaksi.sumberPenerimaan, "wali_kelas")];
      if (!allGlobal && empId) conds.push(eq(komiteTransaksi.waliKelasId, empId));
      return db
        .select({
          id: komiteTransaksi.id,
          nomorTransaksi: komiteTransaksi.nomorTransaksi,
          tanggalTransaksi: komiteTransaksi.tanggalTransaksi,
          studentId: komiteTransaksi.studentId,
          studentName: studentProfiles.fullName,
          nis: studentProfiles.nis,
          className: studentProfiles.className,
          waliKelasId: komiteTransaksi.waliKelasId,
          waliKelasNama: employees.name,
          totalBayar: komiteTransaksi.totalBayar,
          statusPembayaran: komiteTransaksi.statusPembayaran,
          custodyStatus: komiteTransaksi.custodyStatus,
          kuitansiNomor: komiteKuitansi.nomorKuitansi,
        })
        .from(komiteTransaksi)
        .leftJoin(studentProfiles, eq(komiteTransaksi.studentId, studentProfiles.id))
        .leftJoin(employees, eq(komiteTransaksi.waliKelasId, employees.id))
        .leftJoin(komiteKuitansi, eq(komiteTransaksi.id, komiteKuitansi.transaksiId))
        .where(and(...conds))
        .orderBy(desc(komiteTransaksi.tanggalTransaksi));
    };

    const isAllWaliFilter = canSeeGlobalSetoran && filterWaliId === "ALL";
    const selectedEmpId = canSeeGlobalSetoran && filterWaliId && filterWaliId !== "ALL"
      ? filterWaliId
      : access.employeeId;

    const myTransactions = await queryWaliTxs(access.employeeId, false);
    const allGlobalTransactions = canSeeGlobalSetoran ? await queryWaliTxs(null, true) : null;
    const transactions = isAllWaliFilter
      ? allGlobalTransactions || []
      : selectedEmpId === access.employeeId
        ? myTransactions
        : await queryWaliTxs(selectedEmpId, false);

    // Kelompok kas yang masih di penguasaan Wali Kelas (di_wali_kelas / belum diajukan setoran)
    const heldSource = canSeeGlobalSetoran
      ? (filterWaliId && filterWaliId !== "ALL" ? transactions : allGlobalTransactions || [])
      : myTransactions;
    const unsubmittedMap = new Map<
      string,
      {
        waliKelasId: string;
        waliKelasNama: string;
        classSet: Set<string>;
        totalNominal: number;
        txCount: number;
        transactions: any[];
      }
    >();
    for (const t of heldSource) {
      if (t.statusPembayaran !== "sah" || t.custodyStatus !== "di_wali_kelas") continue;
      const gKey = t.waliKelasId || "__unassigned__";
      if (!unsubmittedMap.has(gKey)) {
        unsubmittedMap.set(gKey, {
          waliKelasId: t.waliKelasId || "",
          waliKelasNama: t.waliKelasNama || "Wali Kelas",
          classSet: new Set<string>(),
          totalNominal: 0,
          txCount: 0,
          transactions: [],
        });
      }
      const grp = unsubmittedMap.get(gKey)!;
      if (t.className) grp.classSet.add(t.className);
      grp.totalNominal += Number(t.totalBayar) || 0;
      grp.txCount += 1;
      grp.transactions.push(t);
    }
    const unsubmittedByWali = Array.from(unsubmittedMap.values())
      .map((g) => ({
        waliKelasId: g.waliKelasId,
        waliKelasNama: g.waliKelasNama,
        classes: Array.from(g.classSet).sort((a, b) => a.localeCompare(b, "id")),
        totalNominal: g.totalNominal,
        txCount: g.txCount,
        transactions: g.transactions,
      }))
      .sort((a, b) => b.totalNominal - a.totalNominal);

    // Antrean & Riwayat Setoran: Bendahara / petugas konfirmasi / pengawas global WAJIB melihat semua antrean!
    let setoranRaw: any[] = [];
    if (canSeeGlobalSetoran || access.employeeId) {
      const setorConds: any[] = [];
      if (!canSeeGlobalSetoran) {
        setorConds.push(eq(komiteSetoranWali.waliKelasId, access.employeeId!));
      } else if (filterWaliId && filterWaliId !== "ALL") {
        setorConds.push(eq(komiteSetoranWali.waliKelasId, filterWaliId));
      }

      setoranRaw = await db
        .select({
          id: komiteSetoranWali.id,
          kodeSetoran: komiteSetoranWali.kodeSetoran,
          waliKelasId: komiteSetoranWali.waliKelasId,
          waliKelasNama: employees.name,
          tanggalSetor: komiteSetoranWali.tanggalSetor,
          totalNominal: komiteSetoranWali.totalNominal,
          metodeSetor: komiteSetoranWali.metodeSetor,
          buktiSetorUrl: komiteSetoranWali.buktiSetorUrl,
          status: komiteSetoranWali.status,
          catatanWali: komiteSetoranWali.catatanWali,
          catatanBendahara: komiteSetoranWali.catatanBendahara,
          confirmedAt: komiteSetoranWali.confirmedAt,
        })
        .from(komiteSetoranWali)
        .leftJoin(employees, eq(komiteSetoranWali.waliKelasId, employees.id))
        .where(setorConds.length ? and(...setorConds) : undefined)
        .orderBy(
          sql`CASE WHEN ${komiteSetoranWali.status} = 'menunggu_konfirmasi' THEN 0 ELSE 1 END`,
          desc(komiteSetoranWali.tanggalSetor)
        );
    }

    let setoran = setoranRaw;
    if (setoranRaw.length > 0) {
      const batchIds = setoranRaw.map((s) => s.id);
      const itemRows = await db
        .select({
          setoranId: komiteSetoranWaliItem.setoranId,
          transaksiId: komiteSetoranWaliItem.transaksiId,
          nominal: komiteSetoranWaliItem.nominal,
          nomorTransaksi: komiteTransaksi.nomorTransaksi,
          tanggalTransaksi: komiteTransaksi.tanggalTransaksi,
          studentName: studentProfiles.fullName,
          className: studentProfiles.className,
        })
        .from(komiteSetoranWaliItem)
        .leftJoin(komiteTransaksi, eq(komiteSetoranWaliItem.transaksiId, komiteTransaksi.id))
        .leftJoin(studentProfiles, eq(komiteTransaksi.studentId, studentProfiles.id))
        .where(inArray(komiteSetoranWaliItem.setoranId, batchIds));

      setoran = setoranRaw.map((s) => ({
        ...s,
        items: itemRows.filter((it) => it.setoranId === s.id),
      }));
    }

    return {
      transactions,
      myTransactions,
      setoran,
      unsubmittedByWali,
      summary: computeTxSummary(transactions),
      mySummary: computeTxSummary(myTransactions),
      pendingQueueCount: setoran.filter((s) => s.status === "menunggu_konfirmasi").length,
    };
  }

  static async submitWaliSetoran(access: KomiteAccessProfile, input: any) {
    if (!access.employeeId) throw new KomiteError("Akun pegawai tidak ditemukan.", 400);

    return db.transaction(async (txDb) => {
      await lockRows(txDb, "komite_transaksi", input.transaksiIds);

      const txs = await txDb
        .select()
        .from(komiteTransaksi)
        .where(inArray(komiteTransaksi.id, input.transaksiIds));

      if (txs.length !== input.transaksiIds.length) {
        throw new KomiteError("Sebagian transaksi tidak ditemukan.", 400);
      }

      for (const t of txs) {
        if (t.sumberPenerimaan !== "wali_kelas" || t.statusPembayaran !== "sah" || t.custodyStatus !== "di_wali_kelas") {
          throw new KomiteError(`Transaksi ${t.nomorTransaksi} tidak berstatus Belum Disetor.`, 400);
        }
        if (!access.hasGlobalScope && t.waliKelasId !== access.employeeId) {
          throw new KomiteError(`Anda tidak berhak menyetor transaksi milik wali kelas lain.`, 403);
        }
      }

      const distinctWaliIds = Array.from(new Set(txs.map((t: any) => t.waliKelasId).filter(Boolean)));
      if (distinctWaliIds.length > 1) {
        throw new KomiteError("Satu batch setoran hanya boleh berisi transaksi milik satu Wali Kelas yang sama.", 400);
      }

      const waliId = distinctWaliIds[0] || access.employeeId;
      if (!waliId) throw new KomiteError("Wali kelas tidak valid untuk setoran ini.", 400);
      const totalNominal = txs.reduce((s: number, t: any) => s + t.totalBayar, 0);

      const [batch] = await txDb
        .insert(komiteSetoranWali)
        .values({
          kodeSetoran: makeCode("STR"),
          waliKelasId: waliId,
          classIdSnapshot: txs[0].classIdSnapshot,
          totalNominal,
          metodeSetor: input.metodeSetor,
          buktiSetorUrl: input.buktiSetorUrl || null,
          status: "menunggu_konfirmasi",
          catatanWali: input.catatanWali || null,
        })
        .returning();

      for (const t of txs) {
        await txDb.insert(komiteSetoranWaliItem).values({
          setoranId: batch.id,
          transaksiId: t.id,
          nominal: t.totalBayar,
          isActiveClaim: true,
        });
      }

      await txDb
        .update(komiteTransaksi)
        .set({ custodyStatus: "menunggu_setoran", updatedAt: new Date() })
        .where(inArray(komiteTransaksi.id, input.transaksiIds));

      return batch;
    });
  }

  static async confirmWaliSetoran(access: KomiteAccessProfile, setoranId: string, approve: boolean, catatanBendahara?: string | null) {
    if (!approve && (!catatanBendahara || !catatanBendahara.trim())) {
      throw new KomiteError("Alasan penolakan setoran wali kelas wajib diisi.", 400);
    }

    return db.transaction(async (txDb) => {
      await lockRows(txDb, "komite_setoran_wali", [setoranId]);
      const [batch] = await txDb.select().from(komiteSetoranWali).where(eq(komiteSetoranWali.id, setoranId)).limit(1);
      if (!batch) throw new KomiteError("Batch setoran tidak ditemukan.", 404);
      if (batch.status !== "menunggu_konfirmasi") {
        throw new KomiteError("Setoran ini sudah diproses sebelumnya.", 400);
      }

      const items = await txDb
        .select()
        .from(komiteSetoranWaliItem)
        .where(eq(komiteSetoranWaliItem.setoranId, setoranId));
      const txIds = items.map((i: any) => i.transaksiId);
      const activeYear = await resolveActiveAcademicYear();

      if (approve) {
        if (txIds.length) {
          await lockRows(txDb, "komite_transaksi", txIds);
          const linkedTxs = await txDb.select().from(komiteTransaksi).where(inArray(komiteTransaksi.id, txIds));
          for (const lt of linkedTxs) {
            if (lt.statusPembayaran !== "sah" || lt.custodyStatus !== "menunggu_setoran") {
              throw new KomiteError(
                `Transaksi ${lt.nomorTransaksi} pada batch ini sudah berubah status (${lt.statusPembayaran}/${lt.custodyStatus}). Tolak batch setoran terlebih dahulu.`,
                400
              );
            }
          }
        }

        await txDb
          .update(komiteSetoranWali)
          .set({
            status: "diterima",
            penerimaBendaharaId: access.userId,
            catatanBendahara: catatanBendahara || "Diterima sesuai rincian transaksi.",
            confirmedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(komiteSetoranWali.id, setoranId));

        if (txIds.length) {
          await txDb
            .update(komiteTransaksi)
            .set({ custodyStatus: "disetor_bendahara", updatedAt: new Date() })
            .where(inArray(komiteTransaksi.id, txIds));
        }

        // KRITIS ANTI-DOUBLE COUNTING: dicatat sebagai perpindahan kas (isPendapatanRiil = false)
        await insertSetoranCashTransferJournal(txDb, {
          academicYearId: activeYear.id,
          metodeSetor: batch.metodeSetor,
          nominal: batch.totalNominal,
          batchId: batch.id,
          kodeSetoran: batch.kodeSetoran,
          userId: access.userId,
          keteranganPrefix: "Konfirmasi Setoran Wali Kelas",
        });

        return { status: "diterima", kodeSetoran: batch.kodeSetoran };
      } else {
        await txDb
          .update(komiteSetoranWali)
          .set({
            status: "ditolak",
            penerimaBendaharaId: access.userId,
            catatanBendahara,
            confirmedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(komiteSetoranWali.id, setoranId));

        await txDb
          .update(komiteSetoranWaliItem)
          .set({ isActiveClaim: false })
          .where(eq(komiteSetoranWaliItem.setoranId, setoranId));

        if (txIds.length) {
          await txDb
            .update(komiteTransaksi)
            .set({ custodyStatus: "di_wali_kelas", updatedAt: new Date() })
            .where(inArray(komiteTransaksi.id, txIds));
        }

        return { status: "ditolak", kodeSetoran: batch.kodeSetoran };
      }
    });
  }

  /** Direct settlement confirmation by Bendahara for wali-held transactions (di_wali_kelas -> disetor_bendahara). */
  static async confirmDirectWaliSetoran(access: KomiteAccessProfile, input: any) {
    return db.transaction(async (txDb) => {
      await lockRows(txDb, "komite_transaksi", input.transaksiIds);

      const txs = await txDb
        .select()
        .from(komiteTransaksi)
        .where(inArray(komiteTransaksi.id, input.transaksiIds));

      if (txs.length !== input.transaksiIds.length) {
        throw new KomiteError("Sebagian transaksi tidak ditemukan.", 400);
      }

      for (const t of txs) {
        if (t.sumberPenerimaan !== "wali_kelas" || t.statusPembayaran !== "sah" || t.custodyStatus !== "di_wali_kelas") {
          throw new KomiteError(
            `Transaksi ${t.nomorTransaksi} sudah berubah status (${t.statusPembayaran}/${t.custodyStatus}). Muat ulang data terlebih dahulu.`,
            400
          );
        }
      }

      const distinctWaliIds = Array.from(new Set(txs.map((t: any) => t.waliKelasId).filter(Boolean)));
      if (distinctWaliIds.length > 1) {
        throw new KomiteError("Konfirmasi langsung hanya dapat memproses nota milik satu Wali Kelas dalam satu batch.", 400);
      }

      const targetWaliId = distinctWaliIds[0] || access.employeeId;
      if (!targetWaliId) {
        throw new KomiteError("Data pegawai Wali Kelas untuk transaksi ini tidak ditemukan.", 400);
      }

      const totalNominal = txs.reduce((s: number, t: any) => s + t.totalBayar, 0);
      const metode = input.metodeSetor === "transfer" ? "transfer" : "tunai";
      const activeYear = await resolveActiveAcademicYear();

      const [batch] = await txDb
        .insert(komiteSetoranWali)
        .values({
          kodeSetoran: makeCode("STR"),
          waliKelasId: targetWaliId,
          classIdSnapshot: txs[0].classIdSnapshot,
          penerimaBendaharaId: access.userId,
          totalNominal,
          metodeSetor: metode,
          buktiSetorUrl: input.buktiSetorUrl || null,
          status: "diterima",
          catatanWali: "Penyerahan langsung tanpa pengajuan awal.",
          catatanBendahara: input.catatanBendahara?.trim() || "Diterima & dikonfirmasi langsung oleh Bendahara Komite.",
          confirmedAt: new Date(),
        })
        .returning();

      for (const t of txs) {
        await txDb.insert(komiteSetoranWaliItem).values({
          setoranId: batch.id,
          transaksiId: t.id,
          nominal: t.totalBayar,
          isActiveClaim: true,
        });
      }

      await txDb
        .update(komiteTransaksi)
        .set({ custodyStatus: "disetor_bendahara", updatedAt: new Date() })
        .where(inArray(komiteTransaksi.id, input.transaksiIds));

      // KRITIS ANTI-DOUBLE COUNTING: pemindahan kas ke Bendahara (isPendapatanRiil = false)
      await insertSetoranCashTransferJournal(txDb, {
        academicYearId: activeYear.id,
        metodeSetor: metode,
        nominal: totalNominal,
        batchId: batch.id,
        kodeSetoran: batch.kodeSetoran,
        userId: access.userId,
        keteranganPrefix: "Konfirmasi Langsung Setoran Wali Kelas",
      });

      return {
        id: batch.id,
        status: "diterima",
        kodeSetoran: batch.kodeSetoran,
        totalNominal,
        txCount: txs.length,
      };
    });
  }

  // ─── Jalur 3: Portal Orang Tua & Verifikasi Online ────────────────────
  static async getParentFinanceForStudent(parentUserId: string, studentId: string) {
    const [cfg] = await db.select().from(komitePengaturan).limit(1);
    if (cfg && !cfg.modulAktif) {
      return { modulAktif: false, bills: [], rekening: [], qris: [], transactions: [], pengaturan: cfg };
    }

    const bills = await db
      .select({
        id: komiteTagihanSiswa.id,
        academicYearId: komiteTagihanSiswa.academicYearId,
        tahunAjaran: academicYears.tahunAjaran,
        kategori: komiteTagihanSiswa.kategori,
        jenisSub: komiteTagihanSiswa.jenisSub,
        periodeKode: komiteTagihanSiswa.periodeKode,
        periodeUrut: komiteTagihanSiswa.periodeUrut,
        labelTagihan: komiteTagihanSiswa.labelTagihan,
        nominalAwal: komiteTagihanSiswa.nominalAwal,
        nominalDiskon: komiteTagihanSiswa.nominalDiskon,
        nominalNetto: komiteTagihanSiswa.nominalNetto,
        nominalTerbayar: komiteTagihanSiswa.nominalTerbayar,
        sisaTagihan: komiteTagihanSiswa.sisaTagihan,
        status: komiteTagihanSiswa.status,
      })
      .from(komiteTagihanSiswa)
      .leftJoin(academicYears, eq(komiteTagihanSiswa.academicYearId, academicYears.id))
      .where(and(eq(komiteTagihanSiswa.studentId, studentId), sql`${komiteTagihanSiswa.status} != 'nonaktif_mutasi'`))
      .orderBy(asc(komiteTagihanSiswa.periodeUrut));

    const rekening = await db
      .select()
      .from(komiteRekening)
      .where(and(eq(komiteRekening.isActive, true), eq(komiteRekening.tampilPortalOrtu, true)))
      .orderBy(asc(komiteRekening.urutan));

    const qris = await db
      .select()
      .from(komiteQris)
      .where(and(eq(komiteQris.isActive, true), eq(komiteQris.tampilPortalOrtu, true)));

    const transactions = await db
      .select({
        id: komiteTransaksi.id,
        nomorTransaksi: komiteTransaksi.nomorTransaksi,
        tanggalTransaksi: komiteTransaksi.tanggalTransaksi,
        sumberPenerimaan: komiteTransaksi.sumberPenerimaan,
        metodePembayaran: komiteTransaksi.metodePembayaran,
        totalBayar: komiteTransaksi.totalBayar,
        statusPembayaran: komiteTransaksi.statusPembayaran,
        buktiUrl: komitePembayaranOnline.buktiUrl,
        alasanPenolakan: komitePembayaranOnline.alasanPenolakan,
        kontanDeadlineAt: komitePembayaranOnline.kontanDeadlineAt,
        kontanKodeBooking: komitePembayaranOnline.kontanKodeBooking,
        kuitansiNomor: komiteKuitansi.nomorKuitansi,
        kuitansiUnlocked: komiteKuitansi.isActive,
      })
      .from(komiteTransaksi)
      .leftJoin(komitePembayaranOnline, eq(komiteTransaksi.id, komitePembayaranOnline.transaksiId))
      .leftJoin(komiteKuitansi, eq(komiteTransaksi.id, komiteKuitansi.transaksiId))
      .where(eq(komiteTransaksi.studentId, studentId))
      .orderBy(desc(komiteTransaksi.tanggalTransaksi));

    return { modulAktif: true, bills, rekening, qris, transactions, pengaturan: cfg || null, parentUserId };
  }

  static async submitParentPayment(parentUserId: string, studentId: string, input: any) {
    const [existing] = await db
      .select()
      .from(komiteTransaksi)
      .where(eq(komiteTransaksi.idempotencyKey, input.idempotencyKey))
      .limit(1);
    if (existing) return { idempotentReplay: true, transaction: existing };

    const [cfg] = await db.select().from(komitePengaturan).limit(1);
    if (cfg && !cfg.modulAktif) throw new KomiteError("Modul pembayaran Komite sedang nonaktif.", 403);
    if (input.pilihanMetode === "kontan" && cfg && !cfg.kontanPortalAktif) {
      throw new KomiteError("Metode janji bayar Kontan saat ini dinonaktifkan.", 400);
    }
    if (input.pilihanMetode !== "kontan" && !input.buktiUrl) {
      throw new KomiteError("Bukti pembayaran QRIS atau transfer wajib diunggah.", 400);
    }

    const activeYear = await resolveActiveAcademicYear();

    return db.transaction(async (txDb) => {
      const [stu] = await txDb.select().from(studentProfiles).where(eq(studentProfiles.id, studentId)).limit(1);
      if (!stu) throw new KomiteError("Siswa tidak ditemukan.", 404);

      const [link] = await txDb
        .select()
        .from(parentLinks)
        .where(and(eq(parentLinks.userId, parentUserId), eq(parentLinks.studentId, studentId)))
        .limit(1);

      const billIds = input.allocations.map((a: any) => a.tagihanId);
      await assertSppFifoOrder(txDb, studentId, input.allocations);

      const targetBills = await txDb
        .select()
        .from(komiteTagihanSiswa)
        .where(and(eq(komiteTagihanSiswa.studentId, studentId), inArray(komiteTagihanSiswa.id, billIds)));

      if (targetBills.length !== billIds.length) throw new KomiteError("Item tagihan tidak valid.", 400);
      const bMap = new Map<string, any>(targetBills.map((b: any) => [b.id, b]));

      let totalBayar = 0;
      const details: any[] = [];
      for (const al of input.allocations) {
        const b = bMap.get(al.tagihanId);
        if (b.status === "nonaktif_mutasi") throw new KomiteError("Tagihan sudah dinonaktifkan karena mutasi.", 400);
        if (al.nominalBayar <= 0 || al.nominalBayar > b.sisaTagihan) {
          throw new KomiteError(`Nominal bayar "${b.labelTagihan}" harus antara Rp1 s.d. Rp${b.sisaTagihan.toLocaleString("id-ID")}.`, 400);
        }
        totalBayar += al.nominalBayar;
        details.push({
          tagihanId: b.id,
          kategori: b.kategori,
          labelSnapshot: b.labelTagihan,
          nominalDibayar: al.nominalBayar,
          nominalDiskon: 0,
        });
      }

      const isKontan = input.pilihanMetode === "kontan";
      const txStatus = isKontan ? "janji_bayar_kontan" : "menunggu_verifikasi";
      const batasHari = cfg?.kontanBatasHari || 3;
      const deadline = isKontan ? new Date(Date.now() + batasHari * 86400_000) : null;
      const bookingCode = isKontan ? makeCode("KTN") : null;

      // PENTING: Saldo tagihan TIDAK berkurang dan kuitansi BELUM diterbitkan sebelum verifikasi!
      const [txRow] = await txDb
        .insert(komiteTransaksi)
        .values({
          nomorTransaksi: makeCode("KMT"),
          idempotencyKey: input.idempotencyKey,
          studentId,
          classIdSnapshot: stu.classId,
          academicYearId: activeYear.id,
          sumberPenerimaan: "portal_ortu",
          metodePembayaran: input.pilihanMetode,
          rekeningId: input.rekeningId || null,
          qrisId: input.qrisId || null,
          petugasUserId: parentUserId,
          parentLinkId: link?.id || null,
          totalBruto: totalBayar,
          totalDiskon: 0,
          totalBayar,
          statusPembayaran: txStatus,
          custodyStatus: "tidak_relevan",
        })
        .returning();

      for (const d of details) {
        await txDb.insert(komiteTransaksiDetail).values({ transaksiId: txRow.id, ...d });
      }

      const [onlineRow] = await txDb
        .insert(komitePembayaranOnline)
        .values({
          transaksiId: txRow.id,
          studentId,
          parentUserId,
          pilihanMetode: input.pilihanMetode,
          rekeningId: input.rekeningId || null,
          qrisId: input.qrisId || null,
          nominalDiajukan: totalBayar,
          namaPengirim: input.namaPengirim || null,
          kontanDeadlineAt: deadline,
          kontanKodeBooking: bookingCode,
          buktiUrl: input.buktiUrl || null,
          statusVerifikasi: txStatus,
        })
        .returning();

      return { transaction: txRow, onlineInfo: onlineRow };
    });
  }

  static async listOnlineVerifications(statusFilter?: string) {
    const conds: any[] = [];
    if (statusFilter && statusFilter !== "ALL") conds.push(eq(komitePembayaranOnline.statusVerifikasi, statusFilter));

    const rows = await db
      .select({
        id: komitePembayaranOnline.id,
        transaksiId: komitePembayaranOnline.transaksiId,
        nomorTransaksi: komiteTransaksi.nomorTransaksi,
        studentId: komitePembayaranOnline.studentId,
        studentName: studentProfiles.fullName,
        nis: studentProfiles.nis,
        className: studentProfiles.className,
        pilihanMetode: komitePembayaranOnline.pilihanMetode,
        nominalDiajukan: komitePembayaranOnline.nominalDiajukan,
        namaPengirim: komitePembayaranOnline.namaPengirim,
        tanggalBayarOrtu: komitePembayaranOnline.tanggalBayarOrtu,
        kontanDeadlineAt: komitePembayaranOnline.kontanDeadlineAt,
        kontanKodeBooking: komitePembayaranOnline.kontanKodeBooking,
        buktiUrl: komitePembayaranOnline.buktiUrl,
        statusVerifikasi: komitePembayaranOnline.statusVerifikasi,
        alasanPenolakan: komitePembayaranOnline.alasanPenolakan,
        verifiedAt: komitePembayaranOnline.verifiedAt,
        bankName: komiteRekening.namaBank,
        qrisLabel: komiteQris.labelQris,
      })
      .from(komitePembayaranOnline)
      .innerJoin(komiteTransaksi, eq(komitePembayaranOnline.transaksiId, komiteTransaksi.id))
      .innerJoin(studentProfiles, eq(komitePembayaranOnline.studentId, studentProfiles.id))
      .leftJoin(komiteRekening, eq(komitePembayaranOnline.rekeningId, komiteRekening.id))
      .leftJoin(komiteQris, eq(komitePembayaranOnline.qrisId, komiteQris.id))
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(desc(komitePembayaranOnline.createdAt));

    if (!rows.length) return [];
    const txIds = rows.map((r) => r.transaksiId);
    const details = await db
      .select()
      .from(komiteTransaksiDetail)
      .where(inArray(komiteTransaksiDetail.transaksiId, txIds));

    const nowMs = Date.now();
    return rows.map((r) => ({
      ...r,
      isExpiredKontan:
        r.pilihanMetode === "kontan" &&
        r.statusVerifikasi === "janji_bayar_kontan" &&
        Boolean(r.kontanDeadlineAt) &&
        new Date(r.kontanDeadlineAt!).getTime() < nowMs,
      items: details.filter((d) => d.transaksiId === r.transaksiId),
    }));
  }

  static async expireKontanPayment(access: KomiteAccessProfile, transaksiId: string, alasan?: string | null) {
    const reason = (alasan && alasan.trim()) || "Janji bayar Kontan melewati batas waktu (Kedaluwarsa).";

    const res = await db.transaction(async (txDb) => {
      await lockRows(txDb, "komite_transaksi", [transaksiId]);
      const [txRow] = await txDb.select().from(komiteTransaksi).where(eq(komiteTransaksi.id, transaksiId)).limit(1);
      if (!txRow) throw new KomiteError("Transaksi tidak ditemukan.", 404);
      if (txRow.statusPembayaran !== "janji_bayar_kontan") {
        throw new KomiteError("Hanya transaksi Janji Bayar Kontan yang dapat ditandai kedaluwarsa/dibatalkan.", 400);
      }

      await txDb
        .update(komiteTransaksi)
        .set({ statusPembayaran: "kedaluwarsa", updatedAt: new Date() })
        .where(eq(komiteTransaksi.id, transaksiId));

      await txDb
        .update(komitePembayaranOnline)
        .set({
          statusVerifikasi: "kedaluwarsa",
          verifiedByUserId: access.userId,
          verifiedAt: new Date(),
          alasanPenolakan: reason,
          updatedAt: new Date(),
        })
        .where(eq(komitePembayaranOnline.transaksiId, transaksiId));

      const [stu] = txRow.studentId
        ? await txDb.select().from(studentProfiles).where(eq(studentProfiles.id, txRow.studentId)).limit(1)
        : [null];

      return { txRow, studentName: stu?.fullName || "-", alasan: reason };
    });

    if (res.txRow.studentId) {
      notifyParentWaAsync(
        res.txRow.studentId,
        `Janji bayar Kontan an. ${res.studentName} (${res.txRow.nomorTransaksi}) dibatalkan karena melewati batas waktu (${res.alasan}). Silakan ajukan ulang di Portal Orang Tua bila ingin membayar.`
      );
    }

    return { status: "kedaluwarsa", transaksiId, alasan: res.alasan };
  }

  static async verifyOnlinePayment(access: KomiteAccessProfile, transaksiId: string, approve: boolean, alasanPenolakan?: string | null) {
    if (!approve && (!alasanPenolakan || !alasanPenolakan.trim())) {
      throw new KomiteError("Alasan penolakan wajib diisi agar orang tua memperoleh kejelasan.", 400);
    }

    const res = await db.transaction(async (txDb) => {
      await lockRows(txDb, "komite_transaksi", [transaksiId]);
      const [txRow] = await txDb.select().from(komiteTransaksi).where(eq(komiteTransaksi.id, transaksiId)).limit(1);
      if (!txRow) throw new KomiteError("Transaksi tidak ditemukan.", 404);
      if (!["menunggu_verifikasi", "janji_bayar_kontan"].includes(txRow.statusPembayaran)) {
        throw new KomiteError("Transaksi ini tidak dalam antrean menunggu verifikasi.", 400);
      }

      if (!txRow.studentId) {
        throw new KomiteError("Transaksi online tidak terhubung ke identitas siswa.", 400);
      }
      const studentId = txRow.studentId;

      const [online] = await txDb
        .select()
        .from(komitePembayaranOnline)
        .where(eq(komitePembayaranOnline.transaksiId, transaksiId))
        .limit(1);

      if (!approve) {
        await txDb
          .update(komiteTransaksi)
          .set({ statusPembayaran: "ditolak", updatedAt: new Date() })
          .where(eq(komiteTransaksi.id, transaksiId));

        if (online) {
          await txDb
            .update(komitePembayaranOnline)
            .set({
              statusVerifikasi: "ditolak",
              verifiedByUserId: access.userId,
              verifiedAt: new Date(),
              alasanPenolakan,
              updatedAt: new Date(),
            })
            .where(eq(komitePembayaranOnline.id, online.id));
        }

        const [stu] = await txDb.select().from(studentProfiles).where(eq(studentProfiles.id, studentId)).limit(1);
        return { approved: false, txRow, studentName: stu?.fullName || "-", kuitansi: null };
      }

      const details = await txDb
        .select()
        .from(komiteTransaksiDetail)
        .where(eq(komiteTransaksiDetail.transaksiId, transaksiId));

      await this.settleBillsInternal(
        txDb,
        studentId,
        details.map((d: any) => ({ tagihanId: d.tagihanId, nominalBayar: d.nominalDibayar, nominalDiskon: 0 }))
      );

      await txDb
        .update(komiteTransaksi)
        .set({ statusPembayaran: "sah", petugasUserId: access.userId, updatedAt: new Date() })
        .where(eq(komiteTransaksi.id, transaksiId));

      if (online) {
        await txDb
          .update(komitePembayaranOnline)
          .set({
            statusVerifikasi: "terverifikasi",
            verifiedByUserId: access.userId,
            verifiedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(komitePembayaranOnline.id, online.id));
      }

      const [stu] = await txDb.select().from(studentProfiles).where(eq(studentProfiles.id, studentId)).limit(1);
      const [cls] = stu?.classId
        ? await txDb.select().from(classes).where(eq(classes.id, stu.classId)).limit(1)
        : [null];

      const kwt = await buildReceiptPayload(
        txDb,
        { ...txRow, statusPembayaran: "sah" },
        stu,
        cls,
        details,
        access.employeeName || "Petugas Verifikasi Komite",
        access.signatureUrl
      );

      const isKontan = txRow.metodePembayaran === "kontan";
      await insertPaymentArusKas(txDb, {
        academicYearId: txRow.academicYearId,
        akunKas: isKontan ? "kas_bendahara_tunai" : "bank_komite",
        detailRecords: details,
        referensiId: txRow.id,
        keteranganPrefix: `Verifikasi ${txRow.metodePembayaran.toUpperCase()} Portal Ortu (${txRow.nomorTransaksi}): ${stu?.fullName || "-"}`,
        userId: access.userId,
      });

      return { approved: true, txRow, studentName: stu?.fullName || "-", kuitansi: kwt };
    });

    if (res.approved && res.txRow.studentId) {
      notifyParentWaAsync(
        res.txRow.studentId,
        `Pembayaran Portal Orang Tua an. ${res.studentName} Rp${res.txRow.totalBayar.toLocaleString("id-ID")} telah DIVERIFIKASI Komite. Kuitansi resmi ${res.kuitansi?.nomorKuitansi || ""} sudah dapat diunduh.`
      );
    } else if (!res.approved && res.txRow.studentId) {
      notifyParentWaAsync(
        res.txRow.studentId,
        `Bukti pembayaran an. ${res.studentName} (${res.txRow.nomorTransaksi}) DITOLAK. Alasan: ${alasanPenolakan}. Silakan ajukan ulang di Portal Orang Tua.`
      );
    }

    return res;
  }

  // ─── Buku Besar Transaksi & Koreksi Resmi (Anti Hard-Delete) ──────────
  static async listTransactions(
    access: KomiteAccessProfile,
    filters: { sumber?: string; status?: string; classId?: string; academicYearId?: string; search?: string }
  ) {
    const conds: any[] = [];
    if (filters.sumber && filters.sumber !== "ALL") conds.push(eq(komiteTransaksi.sumberPenerimaan, filters.sumber));
    if (filters.status && filters.status !== "ALL") conds.push(eq(komiteTransaksi.statusPembayaran, filters.status));
    if (filters.academicYearId) conds.push(eq(komiteTransaksi.academicYearId, filters.academicYearId));

    const rows = await db
      .select({
        id: komiteTransaksi.id,
        nomorTransaksi: komiteTransaksi.nomorTransaksi,
        tanggalTransaksi: komiteTransaksi.tanggalTransaksi,
        studentId: komiteTransaksi.studentId,
        studentName: studentProfiles.fullName,
        nis: studentProfiles.nis,
        classId: studentProfiles.classId,
        className: studentProfiles.className,
        sumberPenerimaan: komiteTransaksi.sumberPenerimaan,
        metodePembayaran: komiteTransaksi.metodePembayaran,
        totalBruto: komiteTransaksi.totalBruto,
        totalDiskon: komiteTransaksi.totalDiskon,
        totalBayar: komiteTransaksi.totalBayar,
        alasanDiskon: komiteTransaksi.alasanDiskon,
        statusPembayaran: komiteTransaksi.statusPembayaran,
        custodyStatus: komiteTransaksi.custodyStatus,
        alasanKoreksi: komiteTransaksi.alasanKoreksi,
        petugasNama: user.name,
        kuitansiNomor: komiteKuitansi.nomorKuitansi,
        kuitansiUnlocked: komiteKuitansi.isActive,
      })
      .from(komiteTransaksi)
      .leftJoin(studentProfiles, eq(komiteTransaksi.studentId, studentProfiles.id))
      .leftJoin(user, eq(komiteTransaksi.petugasUserId, user.id))
      .leftJoin(komiteKuitansi, eq(komiteTransaksi.id, komiteKuitansi.transaksiId))
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(desc(komiteTransaksi.tanggalTransaksi));

    const q = filters.search?.trim().toLowerCase();
    return rows.filter((r) => {
      if (!access.hasGlobalScope && (!r.classId || !access.ownedClassIds.includes(r.classId))) return false;
      if (filters.classId && filters.classId !== "ALL" && r.classId !== filters.classId) return false;
      if (q) {
        const hit =
          r.nomorTransaksi.toLowerCase().includes(q) ||
          (r.studentName || "").toLowerCase().includes(q) ||
          (r.nis || "").toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }

  static async koreksiTransaksi(access: KomiteAccessProfile, transaksiId: string, alasanKoreksi: string) {
    return db.transaction(async (txDb) => {
      await lockRows(txDb, "komite_transaksi", [transaksiId]);
      const [txRow] = await txDb.select().from(komiteTransaksi).where(eq(komiteTransaksi.id, transaksiId)).limit(1);
      if (!txRow) throw new KomiteError("Transaksi tidak ditemukan.", 404);
      if (txRow.statusPembayaran !== "sah") {
        throw new KomiteError("Hanya transaksi berstatus SAH yang dapat dikoreksi.", 400);
      }
      if (txRow.sumberPenerimaan === "wali_kelas" && txRow.custodyStatus === "menunggu_setoran") {
        const [activeBatch] = await txDb
          .select({ kodeSetoran: komiteSetoranWali.kodeSetoran })
          .from(komiteSetoranWaliItem)
          .innerJoin(komiteSetoranWali, eq(komiteSetoranWaliItem.setoranId, komiteSetoranWali.id))
          .where(and(eq(komiteSetoranWaliItem.transaksiId, transaksiId), eq(komiteSetoranWaliItem.isActiveClaim, true)))
          .limit(1);
        throw new KomiteError(
          `Transaksi sedang terkunci dalam antrean setoran Wali Kelas${activeBatch ? ` (${activeBatch.kodeSetoran})` : ""}. Tolak/batalkan batch setoran tersebut terlebih dahulu sebelum koreksi.`,
          400
        );
      }

      const details = await txDb
        .select()
        .from(komiteTransaksiDetail)
        .where(eq(komiteTransaksiDetail.transaksiId, transaksiId));

      for (const d of details) {
        const [b] = await txDb.select().from(komiteTagihanSiswa).where(eq(komiteTagihanSiswa.id, d.tagihanId)).limit(1);
        if (b) {
          const terbayar = Math.max(0, b.nominalTerbayar - d.nominalDibayar);
          const diskon = Math.max(0, b.nominalDiskon - d.nominalDiskon);
          const netto = Math.max(0, b.nominalAwal - diskon);
          const sisa = Math.max(0, netto - terbayar);
          const status = sisa === 0 ? "lunas" : terbayar > 0 ? "sebagian" : "belum_lunas";
          await txDb
            .update(komiteTagihanSiswa)
            .set({ nominalTerbayar: terbayar, nominalDiskon: diskon, nominalNetto: netto, sisaTagihan: sisa, status, updatedAt: new Date() })
            .where(eq(komiteTagihanSiswa.id, b.id));
        }
      }

      await txDb
        .update(komiteTransaksi)
        .set({ statusPembayaran: "dikoreksi", alasanKoreksi, updatedAt: new Date() })
        .where(eq(komiteTransaksi.id, transaksiId));

      await txDb
        .update(komiteKuitansi)
        .set({ isActive: false })
        .where(eq(komiteKuitansi.transaksiId, transaksiId));

      let akunKas =
        txRow.sumberPenerimaan === "wali_kelas" && txRow.custodyStatus !== "disetor_bendahara"
          ? "kas_wali_kelas"
          : txRow.metodePembayaran === "tunai"
            ? "kas_bendahara_tunai"
            : "bank_komite";

      if (txRow.sumberPenerimaan === "wali_kelas" && txRow.custodyStatus === "disetor_bendahara") {
        const [batchInfo] = await txDb
          .select({ metodeSetor: komiteSetoranWali.metodeSetor })
          .from(komiteSetoranWaliItem)
          .innerJoin(komiteSetoranWali, eq(komiteSetoranWaliItem.setoranId, komiteSetoranWali.id))
          .where(and(eq(komiteSetoranWaliItem.transaksiId, transaksiId), eq(komiteSetoranWaliItem.isActiveClaim, true)))
          .limit(1);
        if (batchInfo?.metodeSetor === "transfer") akunKas = "bank_komite";
      }

      await txDb.insert(komiteArusKas).values({
        nomorJurnal: makeCode("JRN"),
        academicYearId: txRow.academicYearId,
        jenisMutasi: "koreksi",
        akunKas,
        kategoriArus: "KOREKSI",
        arah: "keluar",
        nominal: txRow.totalBayar,
        isPendapatanRiil: false,
        referensiType: "koreksi",
        referensiId: txRow.id,
        keterangan: `Jurnal Pembalik Koreksi ${txRow.nomorTransaksi} — Alasan: ${alasanKoreksi}`,
        dibuatOleh: access.userId,
      });

      return { id: txRow.id, nomorTransaksi: txRow.nomorTransaksi, totalReversed: txRow.totalBayar };
    });
  }

  static async getReceipt(access: KomiteAccessProfile, transaksiId: string) {
    const [row] = await db
      .select({
        kuitansi: komiteKuitansi,
        txStatus: komiteTransaksi.statusPembayaran,
        classId: komiteTransaksi.classIdSnapshot,
      })
      .from(komiteKuitansi)
      .innerJoin(komiteTransaksi, eq(komiteKuitansi.transaksiId, komiteTransaksi.id))
      .where(eq(komiteKuitansi.transaksiId, transaksiId))
      .limit(1);

    if (!row) throw new KomiteError("Kuitansi belum diterbitkan (menunggu verifikasi).", 404);
    if (!access.hasGlobalScope && (!row.classId || !access.ownedClassIds.includes(row.classId))) {
      throw new KomiteError("IDOR Ditolak.", 403);
    }

    await db
      .update(komiteKuitansi)
      .set({ printCount: sql`${komiteKuitansi.printCount} + 1` })
      .where(eq(komiteKuitansi.id, row.kuitansi.id));

    return row.kuitansi;
  }

  // ─── Arus Kas & Pengeluaran 8 SNP ─────────────────────────────────────
  static async listArusKas(filters: { kategoriArus?: string; startDate?: string; endDate?: string }) {
    const conds: any[] = [];
    if (filters.kategoriArus && filters.kategoriArus !== "ALL") {
      conds.push(eq(komiteArusKas.kategoriArus, filters.kategoriArus));
    }
    if (filters.startDate) conds.push(gte(komiteArusKas.tanggalMutasi, new Date(filters.startDate)));
    if (filters.endDate) conds.push(lte(komiteArusKas.tanggalMutasi, new Date(filters.endDate + "T23:59:59")));

    const entries = await db
      .select({
        id: komiteArusKas.id,
        nomorJurnal: komiteArusKas.nomorJurnal,
        tanggalMutasi: komiteArusKas.tanggalMutasi,
        jenisMutasi: komiteArusKas.jenisMutasi,
        akunKas: komiteArusKas.akunKas,
        kategoriArus: komiteArusKas.kategoriArus,
        snpKode: komiteArusKas.snpKode,
        arah: komiteArusKas.arah,
        nominal: komiteArusKas.nominal,
        isPendapatanRiil: komiteArusKas.isPendapatanRiil,
        lampiranUrl: komiteArusKas.lampiranUrl,
        keterangan: komiteArusKas.keterangan,
        dibuatOlehNama: user.name,
      })
      .from(komiteArusKas)
      .leftJoin(user, eq(komiteArusKas.dibuatOleh, user.id))
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(desc(komiteArusKas.tanggalMutasi));

    return entries;
  }

  static async createArusKas(access: KomiteAccessProfile, input: any) {
    const activeYear = await resolveActiveAcademicYear(input.academicYearId);
    const isOut = input.jenisMutasi === "pengeluaran";

    return db.transaction(async (txDb) => {
      if (isOut) {
        await txDb.execute(sql`SELECT pg_advisory_xact_lock(90421)`);
        const balances = await this.getAccountBalances(txDb);
        const available =
          input.akunKas === "bank_komite" ? balances.bank_komite : balances.kas_bendahara_tunai;
        if (input.nominal > available) {
          const akunLabel = input.akunKas === "bank_komite" ? "Rekening Bank Komite" : "Kas Tunai Bendahara";
          throw new KomiteError(
            `Saldo ${akunLabel} saat ini Rp${available.toLocaleString("id-ID")}, tidak mencukupi untuk pengeluaran Rp${input.nominal.toLocaleString("id-ID")}.`,
            400
          );
        }
      }

      const [entry] = await txDb
        .insert(komiteArusKas)
        .values({
          nomorJurnal: makeCode("JRN"),
          academicYearId: activeYear.id,
          jenisMutasi: input.jenisMutasi,
          akunKas: input.akunKas,
          kategoriArus: isOut ? "PENGELUARAN_SNP" : input.kategoriArus,
          snpKode: isOut ? (input.snpKode || "SNP-6") : null,
          arah: isOut ? "keluar" : "masuk",
          nominal: input.nominal,
          isPendapatanRiil: !isOut,
          referensiType: isOut ? "pengeluaran" : "manual",
          lampiranUrl: input.lampiranUrl || null,
          keterangan: input.keterangan,
          dibuatOleh: access.userId,
        })
        .returning();

      return entry;
    });
  }

  // ─── Laporan, BKU & Ekspor Excel (Standar Kemenag / Komite) ───────────
  static async getBkuAndReports(access: KomiteAccessProfile, filters: { academicYearId?: string; startDate?: string; endDate?: string }) {
    const bkuConds: any[] = [];
    if (filters.academicYearId) bkuConds.push(eq(komiteArusKas.academicYearId, filters.academicYearId));
    if (filters.startDate) bkuConds.push(gte(komiteArusKas.tanggalMutasi, new Date(filters.startDate)));
    if (filters.endDate) bkuConds.push(lte(komiteArusKas.tanggalMutasi, new Date(filters.endDate + "T23:59:59")));

    const rawKas = access.hasGlobalScope
      ? await db
          .select()
          .from(komiteArusKas)
          .where(bkuConds.length ? and(...bkuConds) : undefined)
          .orderBy(asc(komiteArusKas.tanggalMutasi), asc(komiteArusKas.nomorJurnal))
      : [];

    let saldoBerjalan = 0;
    const bku = rawKas.map((r) => {
      let debit = 0;
      let kredit = 0;
      if (r.jenisMutasi === "pemasukan" && r.isPendapatanRiil) {
        debit = r.nominal;
        saldoBerjalan += debit;
      } else if (r.jenisMutasi === "pengeluaran" || r.jenisMutasi === "koreksi") {
        kredit = r.nominal;
        saldoBerjalan -= kredit;
      }
      return {
        ...r,
        snpNama: SNP_CATEGORIES.find((s) => s.kode === r.snpKode)?.nama || "-",
        debit,
        kredit,
        saldoBerjalan,
      };
    });

    const snpRekap = SNP_CATEGORIES.map((s) => {
      const rows = rawKas.filter((r) => r.jenisMutasi === "pengeluaran" && r.snpKode === s.kode);
      return {
        kode: s.kode,
        nama: s.nama,
        jumlahTransaksi: rows.length,
        totalRealisasi: rows.reduce((sum, x) => sum + x.nominal, 0),
      };
    });

    const [allClasses, allEmployees] = await Promise.all([
      db.select({ homeroomTeacherId: classes.homeroomTeacherId }).from(classes),
      db.select({ id: employees.id, name: employees.name }).from(employees),
    ]);
    const homeroomIdSet = new Set(allClasses.map((c) => c.homeroomTeacherId).filter(Boolean));

    const waliTxConds: any[] = [eq(komiteTransaksi.sumberPenerimaan, "wali_kelas"), eq(komiteTransaksi.statusPembayaran, "sah")];
    if (filters.academicYearId) waliTxConds.push(eq(komiteTransaksi.academicYearId, filters.academicYearId));
    if (filters.startDate) waliTxConds.push(gte(komiteTransaksi.tanggalTransaksi, new Date(filters.startDate)));
    if (filters.endDate) waliTxConds.push(lte(komiteTransaksi.tanggalTransaksi, new Date(filters.endDate + "T23:59:59")));

    const allWaliTx = await db
      .select({
        waliKelasId: komiteTransaksi.waliKelasId,
        totalBayar: komiteTransaksi.totalBayar,
        custodyStatus: komiteTransaksi.custodyStatus,
        statusPembayaran: komiteTransaksi.statusPembayaran,
      })
      .from(komiteTransaksi)
      .where(and(...waliTxConds));

    const waliTxEmpSet = new Set(allWaliTx.map((t) => t.waliKelasId).filter(Boolean));
    const waliRekapRows = access.hasGlobalScope
      ? allEmployees.filter((e) => homeroomIdSet.has(e.id) || waliTxEmpSet.has(e.id))
      : access.employeeId
        ? allEmployees.filter((e) => e.id === access.employeeId)
        : [];

    const rekapWali = waliRekapRows
      .map((w) => {
        const list = allWaliTx.filter((t) => t.waliKelasId === w.id);
        return {
          waliId: w.id,
          waliName: w.name,
          totalDiterima: list.reduce((s, t) => s + t.totalBayar, 0),
          belumDisetor: list.filter((t) => t.custodyStatus === "di_wali_kelas").reduce((s, t) => s + t.totalBayar, 0),
          menungguKonfirmasi: list.filter((t) => t.custodyStatus === "menunggu_setoran").reduce((s, t) => s + t.totalBayar, 0),
          sudahDisetor: list.filter((t) => t.custodyStatus === "disetor_bendahara").reduce((s, t) => s + t.totalBayar, 0),
        };
      })
      .filter((w) => w.totalDiterima > 0 || w.waliId === access.employeeId);

    const accountBalances = access.hasGlobalScope ? await this.getAccountBalances() : null;

    return { bku, snpRekap, rekapWali, saldoAkhir: saldoBerjalan, accountBalances };
  }

  static async buildBkuExcelBuffer(access: KomiteAccessProfile, filters: any): Promise<Buffer> {
    const report = await this.getBkuAndReports(access, filters);
    const wb = new ExcelJS.Workbook();
    wb.creator = "MandaApp Komite";

    const wsBku = wb.addWorksheet("BKU Komite");
    wsBku.addRow(["BUKU KAS UMUM (BKU) KOMITE MADRASAH — MANDAAPP"]);
    wsBku.addRow([]);
    wsBku.addRow(["Tanggal", "No. Bukti / Jurnal", "Uraian / Keterangan", "Kode SNP", "Nama SNP", "Akun Kas", "Penerimaan (Debit)", "Pengeluaran (Kredit)", "Saldo Berjalan"]);
    wsBku.getRow(3).font = { bold: true };

    for (const r of report.bku) {
      wsBku.addRow([
        new Date(r.tanggalMutasi).toISOString().slice(0, 16).replace("T", " "),
        r.nomorJurnal,
        r.keterangan,
        r.snpKode || "-",
        r.snpNama,
        r.akunKas,
        r.debit,
        r.kredit,
        r.saldoBerjalan,
      ]);
    }
    wsBku.columns.forEach((c) => { c.width = 22; });

    const wsSnp = wb.addWorksheet("Rekap Pengeluaran SNP");
    wsSnp.addRow(["Kode SNP", "Standar Nasional Pendidikan", "Jumlah Transaksi", "Total Realisasi"]);
    wsSnp.getRow(1).font = { bold: true };
    for (const s of report.snpRekap) {
      wsSnp.addRow([s.kode, s.nama, s.jumlahTransaksi, s.totalRealisasi]);
    }

    const buf = await wb.xlsx.writeBuffer();
    return Buffer.from(buf);
  }

  // ─── Pengaturan & Otorisasi Petugas Komite ────────────────────────────
  static async getSettingsAndStaff() {
    const [pengaturan] = await db.select().from(komitePengaturan).limit(1);
    const rekening = await db.select().from(komiteRekening).orderBy(asc(komiteRekening.urutan));
    const qris = await db.select().from(komiteQris).orderBy(desc(komiteQris.createdAt));
    const petugas = await db
      .select({
        id: komitePetugasAkses.id,
        userId: komitePetugasAkses.userId,
        employeeId: komitePetugasAkses.employeeId,
        userName: sql<string>`COALESCE(${user.name}, ${employees.name}, 'Akun Belum Tertaut')`,
        userEmail: sql<string>`COALESCE(${user.email}, ${employees.nip}, '-')`,
        userRole: sql<string>`COALESCE(${user.role}, 'gtk')`,
        jabatanKomite: komitePetugasAkses.jabatanKomite,
        canViewDashboard: komitePetugasAkses.canViewDashboard,
        canManageTagihan: komitePetugasAkses.canManageTagihan,
        canKasir: komitePetugasAkses.canKasir,
        canDiscount: komitePetugasAkses.canDiscount,
        canVerifyOnline: komitePetugasAkses.canVerifyOnline,
        canConfirmSetoran: komitePetugasAkses.canConfirmSetoran,
        canArusKas: komitePetugasAkses.canArusKas,
        canKoreksi: komitePetugasAkses.canKoreksi,
        canLaporan: komitePetugasAkses.canLaporan,
        canPengaturan: komitePetugasAkses.canPengaturan,
        isActive: komitePetugasAkses.isActive,
      })
      .from(komitePetugasAkses)
      .leftJoin(user, eq(komitePetugasAkses.userId, user.id))
      .leftJoin(employees, eq(komitePetugasAkses.employeeId, employees.id))
      .orderBy(desc(komitePetugasAkses.createdAt));

    return { pengaturan: pengaturan || null, rekening, qris, petugas };
  }

  static async updateSettings(access: KomiteAccessProfile, patch: any) {
    if (patch.modulAktif !== undefined && !access.canToggleModul) {
      throw new KomiteError("Hanya Admin Sistem yang dapat mengaktifkan/menonaktifkan Modul Komite.", 403);
    }
    const financialKeys = ["prefixKuitansi", "waKonfirmasi", "waNotifOtomatis", "kontanPortalAktif", "kontanBatasHari"];
    if (financialKeys.some((k) => patch[k] !== undefined) && !access.jabatanKomite && !access.isAdmin) {
      throw new KomiteError("Tidak berwenang mengubah pengaturan keuangan Komite.", 403);
    }

    const [cur] = await db.select().from(komitePengaturan).limit(1);
    if (!cur) {
      const [created] = await db.insert(komitePengaturan).values({ ...patch, updatedBy: access.userId }).returning();
      return created;
    }
    const [updated] = await db
      .update(komitePengaturan)
      .set({ ...patch, updatedBy: access.userId, updatedAt: new Date() })
      .where(eq(komitePengaturan.id, cur.id))
      .returning();
    return updated;
  }

  static async assignPetugas(access: KomiteAccessProfile, input: any) {
    // Kebijakan diskon: ONLY bendahara_komite atau kepala_madrasah
    const [targetUser] = await db
      .select({ id: user.id, role: user.role })
      .from(user)
      .where(eq(user.id, input.userId))
      .limit(1);
    if (!targetUser) throw new KomiteError("Pengguna tidak ditemukan.", 404);
    if (!targetUser.role || targetUser.role === "orang_tua") {
      throw new KomiteError("Pengguna tanpa peran atau orang tua tidak dapat ditunjuk sebagai petugas Komite.", 400);
    }

    const allowDiscount =
      input.canDiscount && (input.jabatanKomite === "bendahara_komite" || targetUser.role === "kepala_madrasah");

    const [emp] = await db
      .select({ id: employees.id })
      .from(employees)
      .where(eq(employees.userId, input.userId))
      .limit(1);

    const payload = {
      userId: input.userId,
      employeeId: emp?.id || null,
      jabatanKomite: input.jabatanKomite,
      canViewDashboard: input.canViewDashboard,
      canManageTagihan: input.canManageTagihan,
      canKasir: input.canKasir,
      canDiscount: allowDiscount,
      canVerifyOnline: input.canVerifyOnline,
      canConfirmSetoran: input.canConfirmSetoran,
      canArusKas: input.canArusKas,
      canKoreksi: input.canKoreksi,
      canLaporan: input.canLaporan,
      canPengaturan: input.canPengaturan,
      isActive: input.isActive,
      assignedBy: access.userId,
      updatedAt: new Date(),
    };

    if (emp?.id) {
      const [existingByEmp] = await db
        .select({ id: komitePetugasAkses.id })
        .from(komitePetugasAkses)
        .where(eq(komitePetugasAkses.employeeId, emp.id))
        .limit(1);
      if (existingByEmp) {
        await db
          .delete(komitePetugasAkses)
          .where(and(eq(komitePetugasAkses.userId, input.userId), sql`${komitePetugasAkses.id} <> ${existingByEmp.id}`));
        const [updatedRow] = await db
          .update(komitePetugasAkses)
          .set(payload)
          .where(eq(komitePetugasAkses.id, existingByEmp.id))
          .returning();
        return updatedRow;
      }
    }

    const [row] = await db
      .insert(komitePetugasAkses)
      .values(payload)
      .onConflictDoUpdate({ target: komitePetugasAkses.userId, set: payload })
      .returning();

    return row;
  }

  static async updatePetugas(access: KomiteAccessProfile, id: string, input: any) {
    const [cur] = await db.select().from(komitePetugasAkses).where(eq(komitePetugasAkses.id, id)).limit(1);
    if (!cur) throw new KomiteError("Data petugas tidak ditemukan.", 404);

    const [targetUser] = cur.userId
      ? await db
          .select({ id: user.id, role: user.role })
          .from(user)
          .where(eq(user.id, cur.userId))
          .limit(1)
      : [];

    const allowDiscount =
      input.canDiscount && (input.jabatanKomite === "bendahara_komite" || targetUser?.role === "kepala_madrasah");

    const [row] = await db
      .update(komitePetugasAkses)
      .set({
        jabatanKomite: input.jabatanKomite,
        canViewDashboard: input.canViewDashboard,
        canManageTagihan: input.canManageTagihan,
        canKasir: input.canKasir,
        canDiscount: allowDiscount,
        canVerifyOnline: input.canVerifyOnline,
        canConfirmSetoran: input.canConfirmSetoran,
        canArusKas: input.canArusKas,
        canKoreksi: input.canKoreksi,
        canLaporan: input.canLaporan,
        canPengaturan: input.canPengaturan,
        isActive: input.isActive,
        assignedBy: access.userId,
        updatedAt: new Date(),
      })
      .where(eq(komitePetugasAkses.id, id))
      .returning();

    return row;
  }

  static async deletePetugas(id: string) {
    const [deleted] = await db.delete(komitePetugasAkses).where(eq(komitePetugasAkses.id, id)).returning();
    if (!deleted) throw new KomiteError("Data petugas tidak ditemukan.", 404);
    return { success: true, id: deleted.id };
  }

  static async createRekening(data: any) {
    const [row] = await db.insert(komiteRekening).values(data).returning();
    return row;
  }

  static async updateRekening(id: string, data: any) {
    const [row] = await db
      .update(komiteRekening)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(komiteRekening.id, id))
      .returning();
    if (!row) throw new KomiteError("Rekening tidak ditemukan.", 404);
    return row;
  }

  static async deleteRekening(id: string) {
    const [row] = await db.delete(komiteRekening).where(eq(komiteRekening.id, id)).returning();
    if (!row) throw new KomiteError("Rekening tidak ditemukan.", 404);
    return { success: true, id: row.id };
  }

  static async toggleRekening(id: string) {
    const [cur] = await db.select().from(komiteRekening).where(eq(komiteRekening.id, id)).limit(1);
    if (!cur) throw new KomiteError("Rekening tidak ditemukan.", 404);
    const next = !cur.isActive;
    const [row] = await db
      .update(komiteRekening)
      .set({ isActive: next, tampilPortalOrtu: next, updatedAt: new Date() })
      .where(eq(komiteRekening.id, id))
      .returning();
    return row;
  }

  static async createQris(data: any) {
    const [row] = await db.insert(komiteQris).values(data).returning();
    return row;
  }

  static async updateQris(id: string, data: any) {
    const [row] = await db
      .update(komiteQris)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(komiteQris.id, id))
      .returning();
    if (!row) throw new KomiteError("QRIS tidak ditemukan.", 404);
    return row;
  }

  static async deleteQris(id: string) {
    const [row] = await db.delete(komiteQris).where(eq(komiteQris.id, id)).returning();
    if (!row) throw new KomiteError("QRIS tidak ditemukan.", 404);
    return { success: true, id: row.id };
  }

  static async toggleQris(id: string) {
    const [cur] = await db.select().from(komiteQris).where(eq(komiteQris.id, id)).limit(1);
    if (!cur) throw new KomiteError("QRIS tidak ditemukan.", 404);
    const next = !cur.isActive;
    const [row] = await db
      .update(komiteQris)
      .set({ isActive: next, tampilPortalOrtu: next, updatedAt: new Date() })
      .where(eq(komiteQris.id, id))
      .returning();
    return row;
  }
}
