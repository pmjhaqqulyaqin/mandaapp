import ExcelJS from "exceljs";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "../../db";
import {
  bukuIndukExtracurriculars,
  bukuIndukFinalStatus,
  bukuIndukGrades,
  bukuIndukP5,
  classes,
  employees,
  gwJurnalPendampingan,
  gwKonsultasiOrtu,
  gwMasterBeasiswa,
  gwMasterJalurSeleksi,
  gwMasterPtProdi,
  gwMonitoringPeriode,
  gwPendampinganBeasiswa,
  gwPenugasanGuruWali,
  gwPersiapanStudi,
  gwPortofolioItem,
  gwProfilMinatPotensi,
  gwRencanaStudi,
  gwRiwayatPerubahanRencana,
  gwStudentSelfTokens,
  gwTargetPengembangan,
  kbkPelanggaranSiswa,
  kbkPenerimaanPt,
  kbkPengaturan,
  kbkPrivateAttachments,
  kbkPsikotesHasil,
  masterSubjects,
  raporNilai,
  studentProfiles,
} from "../../db/schema";
import {
  DEFAULT_CHECKLIST_KESIAPAN_XII,
  generateReadableToken,
  getActiveAcademicYear,
  isClassTwelveName,
  sha256Token,
} from "./helpers";
import {
  assertAssignedStudent,
  GuruWaliAccessProfile,
  GwAccessError,
  logGwAudit,
} from "./permissions";

export class GuruWaliStudiService {
  // ═══════════════════════════════════════════════════════════════
  // 1. MASTER KATALOG (PT/PRODI, JALUR SELEKSI, BEASISWA) — CRUD BK & Admin (Decision #5)
  // ═══════════════════════════════════════════════════════════════

  static async listMasterPtProdi(filters: { q?: string; jenisPt?: string; bidang?: string; activeOnly?: boolean } = {}) {
    const rows = await db
      .select()
      .from(gwMasterPtProdi)
      .orderBy(gwMasterPtProdi.namaPt, gwMasterPtProdi.programStudi);
    const q = (filters.q || "").trim().toLowerCase();
    return rows.filter((r) => {
      if (filters.activeOnly && !r.isActive) return false;
      if (filters.jenisPt && filters.jenisPt !== "ALL" && r.jenisPt !== filters.jenisPt) return false;
      if (filters.bidang && filters.bidang !== "ALL" && r.kategoriBidang !== filters.bidang) return false;
      if (q && !r.namaPt.toLowerCase().includes(q) && !r.programStudi.toLowerCase().includes(q)) return false;
      return true;
    });
  }

  static async saveMasterPtProdi(access: GuruWaliAccessProfile, payload: any, id?: string) {
    if (!access.canManageMasterKatalog) {
      throw new GwAccessError("Hanya Guru BK dan Admin/Operator yang dapat mengubah katalog PT/Prodi.", 403);
    }
    if (!payload.namaPt || !payload.programStudi || !payload.kategoriBidang) {
      throw new GwAccessError("Nama PT, Program Studi, dan Kategori Bidang wajib diisi.", 400);
    }
    const statusVerifikasi = payload.statusVerifikasi || "perlu_pemeriksaan";
    const verifiedAt = statusVerifikasi === "terverifikasi" ? new Date() : null;
    const verifiedByUserId = statusVerifikasi === "terverifikasi" ? access.userId : null;

    const values = {
      namaPt: String(payload.namaPt).trim(),
      jenisPt: payload.jenisPt || "PTN",
      provinsi: payload.provinsi || null,
      kota: payload.kota || null,
      fakultas: payload.fakultas || null,
      programStudi: String(payload.programStudi).trim(),
      jenjang: payload.jenjang || "S1",
      kategoriBidang: payload.kategoriBidang,
      akreditasi: payload.akreditasi || null,
      mapelPendukung: Array.isArray(payload.mapelPendukung) ? payload.mapelPendukung : [],
      jalurTersedia: Array.isArray(payload.jalurTersedia) ? payload.jalurTersedia : [],
      perkiraanUktBiaya: payload.perkiraanUktBiaya || null,
      infoBeasiswa: payload.infoBeasiswa || null,
      persyaratanRingkas: payload.persyaratanRingkas || null,
      tautanResmi: payload.tautanResmi || null,
      statusVerifikasi,
      verifiedByUserId,
      verifiedAt,
      isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : true,
      updatedAt: new Date(),
    };

    if (id) {
      const [upd] = await db.update(gwMasterPtProdi).set(values).where(eq(gwMasterPtProdi.id, id)).returning();
      return upd;
    }
    const [ins] = await db.insert(gwMasterPtProdi).values(values).returning();
    return ins;
  }

  static async deleteMasterPtProdi(access: GuruWaliAccessProfile, id: string) {
    if (!access.canManageMasterKatalog) {
      throw new GwAccessError("Hanya Guru BK dan Admin/Operator yang dapat menonaktifkan katalog PT.", 403);
    }
    await db.update(gwMasterPtProdi).set({ isActive: false, updatedAt: new Date() }).where(eq(gwMasterPtProdi.id, id));
    return { deleted: true };
  }

  static async listMasterJalurSeleksi(activeOnly = false) {
    const rows = await db.select().from(gwMasterJalurSeleksi).orderBy(gwMasterJalurSeleksi.kode);
    return activeOnly ? rows.filter((r) => r.isActive) : rows;
  }

  static async saveMasterJalurSeleksi(access: GuruWaliAccessProfile, payload: any, id?: string) {
    if (!access.canManageMasterKatalog) {
      throw new GwAccessError("Hanya Guru BK dan Admin/Operator yang dapat mengubah master jalur seleksi.", 403);
    }
    if (!payload.kode || !payload.namaJalur) {
      throw new GwAccessError("Kode dan nama jalur seleksi wajib diisi.", 400);
    }
    const ay = await getActiveAcademicYear();
    const statusVerifikasi = payload.statusVerifikasi || "perlu_pemeriksaan";
    const values = {
      academicYearId: payload.academicYearId || ay?.id || null,
      kode: String(payload.kode).trim().toUpperCase(),
      namaJalur: String(payload.namaJalur).trim(),
      kategori: payload.kategori || "SNPMB",
      persyaratanUmum: payload.persyaratanUmum || null,
      jadwalBuka: payload.jadwalBuka || null,
      jadwalTutup: payload.jadwalTutup || null,
      checklistTemplate: Array.isArray(payload.checklistTemplate) ? payload.checklistTemplate : [],
      tautanResmi: payload.tautanResmi || null,
      statusVerifikasi,
      verifiedByUserId: statusVerifikasi === "terverifikasi" ? access.userId : null,
      verifiedAt: statusVerifikasi === "terverifikasi" ? new Date() : null,
      isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : true,
      updatedAt: new Date(),
    };
    if (id) {
      const [upd] = await db.update(gwMasterJalurSeleksi).set(values).where(eq(gwMasterJalurSeleksi.id, id)).returning();
      return upd;
    }
    const [ins] = await db.insert(gwMasterJalurSeleksi).values(values).returning();
    return ins;
  }

  static async listMasterBeasiswa(activeOnly = false) {
    const rows = await db.select().from(gwMasterBeasiswa).orderBy(gwMasterBeasiswa.namaBeasiswa);
    return activeOnly ? rows.filter((r) => r.isActive) : rows;
  }

  static async saveMasterBeasiswa(access: GuruWaliAccessProfile, payload: any, id?: string) {
    if (!access.canManageMasterKatalog) {
      throw new GwAccessError("Hanya Guru BK dan Admin/Operator yang dapat mengelola katalog beasiswa.", 403);
    }
    if (!payload.namaBeasiswa || !payload.penyelenggara) {
      throw new GwAccessError("Nama beasiswa dan penyelenggara wajib diisi.", 400);
    }
    const statusVerifikasi = payload.statusVerifikasi || "perlu_pemeriksaan";
    const values = {
      namaBeasiswa: String(payload.namaBeasiswa).trim(),
      penyelenggara: String(payload.penyelenggara).trim(),
      jenis: payload.jenis || "Nasional",
      persyaratanRingkas: payload.persyaratanRingkas || null,
      jadwalPendaftaran: payload.jadwalPendaftaran || null,
      tautanResmi: payload.tautanResmi || null,
      statusVerifikasi,
      verifiedByUserId: statusVerifikasi === "terverifikasi" ? access.userId : null,
      verifiedAt: statusVerifikasi === "terverifikasi" ? new Date() : null,
      isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : true,
      updatedAt: new Date(),
    };
    if (id) {
      const [upd] = await db.update(gwMasterBeasiswa).set(values).where(eq(gwMasterBeasiswa.id, id)).returning();
      return upd;
    }
    const [ins] = await db.insert(gwMasterBeasiswa).values(values).returning();
    return ins;
  }

  // ═══════════════════════════════════════════════════════════════
  // 2. RENCANA STUDI (11 JALUR) + IMMUTABLE APPEND-ONLY HISTORY (8.G, 8.H, 8.K)
  // ═══════════════════════════════════════════════════════════════

  static async listRencanaStudi(access: GuruWaliAccessProfile, filters: { studentId?: string } = {}) {
    if (filters.studentId) {
      await assertAssignedStudent(access, filters.studentId, { allowSupervisorRead: true });
    }
    const assignedIds = filters.studentId
      ? [filters.studentId]
      : access.canViewAllAggregates
      ? null
      : access.assignedStudentIds;

    if (assignedIds && assignedIds.length === 0) return [];

    return db
      .select({
        id: gwRencanaStudi.id,
        studentId: gwRencanaStudi.studentId,
        studentName: studentProfiles.fullName,
        className: studentProfiles.className,
        prioritasPilihan: gwRencanaStudi.prioritasPilihan,
        jalurPascaLulus: gwRencanaStudi.jalurPascaLulus,
        kategoriBidangUtama: gwRencanaStudi.kategoriBidangUtama,
        kategoriBidangAlternatif: gwRencanaStudi.kategoriBidangAlternatif,
        ptProdiId: gwRencanaStudi.ptProdiId,
        masterPtName: gwMasterPtProdi.namaPt,
        masterProdiName: gwMasterPtProdi.programStudi,
        masterPtVerifikasi: gwMasterPtProdi.statusVerifikasi,
        jalurSeleksiId: gwRencanaStudi.jalurSeleksiId,
        namaPtCustom: gwRencanaStudi.namaPtCustom,
        namaProdiMinat: gwRencanaStudi.namaProdiMinat,
        alasanMemilih: gwRencanaStudi.alasanMemilih,
        mapelPendukung: gwRencanaStudi.mapelPendukung,
        kemampuanPerluDitingkatkan: gwRencanaStudi.kemampuanPerluDitingkatkan,
        aspirasiKarier: gwRencanaStudi.aspirasiKarier,
        tingkatKeyakinan: gwRencanaStudi.tingkatKeyakinan,
        pertanyaanKonsultasi: gwRencanaStudi.pertanyaanKonsultasi,
        catatanKonsultasiGw: gwRencanaStudi.catatanKonsultasiGw,
        statusTahap: gwRencanaStudi.statusTahap,
        statusPersetujuanOrtu: gwRencanaStudi.statusPersetujuanOrtu,
        updatedAt: gwRencanaStudi.updatedAt,
      })
      .from(gwRencanaStudi)
      .innerJoin(studentProfiles, eq(gwRencanaStudi.studentId, studentProfiles.id))
      .leftJoin(gwMasterPtProdi, eq(gwRencanaStudi.ptProdiId, gwMasterPtProdi.id))
      .where(assignedIds ? inArray(gwRencanaStudi.studentId, assignedIds) : undefined)
      .orderBy(studentProfiles.className, studentProfiles.fullName, gwRencanaStudi.prioritasPilihan);
  }

  static async upsertRencanaStudiInternal(params: {
    studentId: string;
    actorUserId: string | null;
    payload: any;
    actorLabel: "murid" | "guru_wali";
  }) {
    const { studentId, actorUserId, payload, actorLabel } = params;
    const ay = await getActiveAcademicYear();
    const prioritas = payload.prioritasPilihan || "utama";

    const [existing] = await db
      .select()
      .from(gwRencanaStudi)
      .where(and(eq(gwRencanaStudi.studentId, studentId), eq(gwRencanaStudi.prioritasPilihan, prioritas)))
      .limit(1);

    const nextValues = {
      academicYearId: payload.academicYearId || ay?.id || existing?.academicYearId || null,
      ptProdiId: payload.ptProdiId ?? existing?.ptProdiId ?? null,
      jalurSeleksiId: payload.jalurSeleksiId ?? existing?.jalurSeleksiId ?? null,
      updatedByUserId: actorUserId,
      prioritasPilihan: prioritas,
      jalurPascaLulus: payload.jalurPascaLulus || existing?.jalurPascaLulus || "Belum Menentukan Pilihan",
      kategoriBidangUtama: payload.kategoriBidangUtama ?? existing?.kategoriBidangUtama ?? null,
      kategoriBidangAlternatif: payload.kategoriBidangAlternatif ?? existing?.kategoriBidangAlternatif ?? null,
      namaPtCustom: payload.namaPtCustom ?? existing?.namaPtCustom ?? null,
      namaProdiMinat: payload.namaProdiMinat ?? existing?.namaProdiMinat ?? null,
      alasanMemilih: payload.alasanMemilih ?? existing?.alasanMemilih ?? null,
      mapelPendukung: Array.isArray(payload.mapelPendukung) ? payload.mapelPendukung : existing?.mapelPendukung || [],
      kemampuanPerluDitingkatkan: payload.kemampuanPerluDitingkatkan ?? existing?.kemampuanPerluDitingkatkan ?? null,
      aspirasiKarier: payload.aspirasiKarier ?? existing?.aspirasiKarier ?? null,
      tingkatKeyakinan: Math.max(1, Math.min(5, Number(payload.tingkatKeyakinan ?? existing?.tingkatKeyakinan ?? 3))),
      pertanyaanKonsultasi: payload.pertanyaanKonsultasi ?? existing?.pertanyaanKonsultasi ?? null,
      catatanKonsultasiGw:
        actorLabel === "guru_wali"
          ? payload.catatanKonsultasiGw ?? existing?.catatanKonsultasiGw ?? null
          : existing?.catatanKonsultasiGw ?? null,
      statusTahap: payload.statusTahap || existing?.statusTahap || "eksplorasi",
      statusPersetujuanOrtu:
        payload.bagikanKeOrtu === true
          ? existing?.statusPersetujuanOrtu === "diketahui_disetujui"
            ? "diketahui_disetujui"
            : "menunggu"
          : payload.statusPersetujuanOrtu || existing?.statusPersetujuanOrtu || "belum_dibagikan",
      updatedAt: new Date(),
    };

    const saved = await db.transaction(async (tx) => {
      let row: any;
      if (existing) {
        const [upd] = await tx
          .update(gwRencanaStudi)
          .set(nextValues)
          .where(eq(gwRencanaStudi.id, existing.id))
          .returning();
        row = upd;
      } else {
        const [ins] = await tx
          .insert(gwRencanaStudi)
          .values({ studentId, ...nextValues })
          .returning();
        row = ins;
      }

      // Immutable append-only audit history
      await tx.insert(gwRiwayatPerubahanRencana).values({
        rencanaStudiId: row.id,
        studentId,
        changedByUserId: actorUserId,
        snapshotSebelum: existing || null,
        snapshotSesudah: row,
        alasanPerubahan: payload.alasanPerubahan || (existing ? "Pembaruan rencana studi" : "Penetapan awal rencana studi"),
        catatanMurid: actorLabel === "murid" ? payload.catatanMurid || payload.alasanMemilih || null : payload.catatanMurid || null,
        catatanGuruWali: actorLabel === "guru_wali" ? payload.catatanKonsultasiGw || null : null,
      });

      // If Kelas XII confirms final university admission, sync to kbk_penerimaan_pt safely without duplicate
      if (row.statusTahap === "final_terkonfirmasi" && (row.namaPtCustom || row.ptProdiId) && row.namaProdiMinat) {
        const [stu] = await tx
          .select({ classId: studentProfiles.classId })
          .from(studentProfiles)
          .where(eq(studentProfiles.id, studentId))
          .limit(1);
        let campusName = row.namaPtCustom || "";
        let jenisKampus = row.jalurPascaLulus || "PTN";
        if (!campusName && row.ptProdiId) {
          const [pt] = await tx.select().from(gwMasterPtProdi).where(eq(gwMasterPtProdi.id, row.ptProdiId)).limit(1);
          if (pt) {
            campusName = pt.namaPt;
            jenisKampus = pt.jenisPt;
          }
        }
        if (campusName) {
          const [dupPt] = await tx
            .select({ id: kbkPenerimaanPt.id })
            .from(kbkPenerimaanPt)
            .where(and(eq(kbkPenerimaanPt.studentId, studentId), eq(kbkPenerimaanPt.isPilihanFinal, true)))
            .limit(1);
          if (!dupPt) {
            await tx.insert(kbkPenerimaanPt).values({
              studentId,
              classId: stu?.classId || null,
              academicYearId: ay?.id || null,
              jalurMasuk: payload.jalurMasukFinal || row.jalurPascaLulus || "SNPMB",
              namaKampus: campusName.slice(0, 195),
              jenisKampus: jenisKampus.slice(0, 28),
              programStudi: String(row.namaProdiMinat).slice(0, 195),
              statusPenerimaan: "diterima",
              isPilihanFinal: true,
            });
          }
        }
      }

      return row;
    });

    return saved;
  }

  static async saveRencanaStudi(access: GuruWaliAccessProfile, studentId: string, payload: any) {
    await assertAssignedStudent(access, studentId, { requireWriter: true });
    const row = await GuruWaliStudiService.upsertRencanaStudiInternal({
      studentId,
      actorUserId: access.userId,
      payload,
      actorLabel: "guru_wali",
    });
    await logGwAudit(access, "save_rencana_studi", row.id, studentId, `Update rencana studi ${row.prioritasPilihan}`);
    return row;
  }

  static async getRiwayatPerubahanRencana(access: GuruWaliAccessProfile, studentId: string) {
    await assertAssignedStudent(access, studentId, { allowSupervisorRead: true });
    return db
      .select()
      .from(gwRiwayatPerubahanRencana)
      .where(eq(gwRiwayatPerubahanRencana.studentId, studentId))
      .orderBy(desc(gwRiwayatPerubahanRencana.createdAt));
  }

  // ═══════════════════════════════════════════════════════════════
  // 3. KOMPAS EKSPLORASI KESESUAIAN JURUSAN (8.J — ZERO LABELING)
  // ═══════════════════════════════════════════════════════════════

  static async getKompasKesesuaian(access: GuruWaliAccessProfile, studentId: string) {
    await assertAssignedStudent(access, studentId, { allowSupervisorRead: true });

    const [raporRows, biGrades, profilRows, rencanaRows, ekskuls, portoItems, cfgRows, psikotesRows] = await Promise.all([
      db.select({
        subjectName: masterSubjects.nama,
        semester: raporNilai.semester,
        nilaiAkhir: raporNilai.nilaiAkhir,
        nilaiSas: raporNilai.nilaiSas,
      }).from(raporNilai)
        .leftJoin(masterSubjects, eq(raporNilai.subjectId, masterSubjects.id))
        .where(eq(raporNilai.studentId, studentId)),
      db.select().from(bukuIndukGrades).where(eq(bukuIndukGrades.studentId, studentId)),
      db.select().from(gwProfilMinatPotensi).where(eq(gwProfilMinatPotensi.studentId, studentId)).orderBy(desc(gwProfilMinatPotensi.updatedAt)).limit(1),
      db.select().from(gwRencanaStudi).where(eq(gwRencanaStudi.studentId, studentId)),
      db.select().from(bukuIndukExtracurriculars).where(eq(bukuIndukExtracurriculars.studentId, studentId)),
      db.select().from(gwPortofolioItem).where(eq(gwPortofolioItem.studentId, studentId)),
      db.select().from(kbkPengaturan).limit(1),
      db.select({
        gayaBelajar: kbkPsikotesHasil.gayaBelajar,
        bakatUtama: kbkPsikotesHasil.bakatUtama,
        riasecKode: kbkPsikotesHasil.riasecKode,
        rekomendasiJurusan: kbkPsikotesHasil.rekomendasiJurusan,
      }).from(kbkPsikotesHasil).where(eq(kbkPsikotesHasil.studentId, studentId)).orderBy(desc(kbkPsikotesHasil.tanggalTes)).limit(1),
    ]);

    // Aggregate average scores per subject across raporNilai + bukuIndukGrades
    const subjScores = new Map<string, number[]>();
    for (const r of raporRows) {
      const name = (r.subjectName || "").trim();
      const val = Number(r.nilaiAkhir ?? r.nilaiSas);
      if (name && Number.isFinite(val) && val > 0) {
        if (!subjScores.has(name)) subjScores.set(name, []);
        subjScores.get(name)!.push(val);
      }
    }
    for (const g of biGrades) {
      const name = (g.subjectName || "").trim();
      const val = Number(g.score);
      if (name && Number.isFinite(val) && val > 0) {
        if (!subjScores.has(name)) subjScores.set(name, []);
        subjScores.get(name)!.push(val);
      }
    }

    const rataMapel = Array.from(subjScores.entries())
      .map(([mapel, vals]) => ({
        mapel,
        rataRata: Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1)),
        jumlahSemester: vals.length,
      }))
      .sort((a, b) => b.rataRata - a.rataRata);

    const profil = profilRows[0] || null;
    const utama = rencanaRows.find((r) => r.prioritasPilihan === "utama") || rencanaRows[0] || null;

    let masterPt: any = null;
    if (utama?.ptProdiId) {
      const [pt] = await db.select().from(gwMasterPtProdi).where(eq(gwMasterPtProdi.id, utama.ptProdiId)).limit(1);
      masterPt = pt || null;
    }

    const mapelPendukungTujuan: string[] = Array.from(
      new Set([
        ...(Array.isArray(utama?.mapelPendukung) ? utama.mapelPendukung : []),
        ...(Array.isArray(masterPt?.mapelPendukung) ? masterPt.mapelPendukung : []),
      ])
    );

    const keselarasanKekuatanSaatIni: string[] = [];
    const areaPenguatanDisarankan: string[] = [];
    const bahanDiskusiKonsultasi: string[] = [];

    const topMapels = rataMapel.slice(0, 3).map((m) => `${m.mapel} (rerata ${m.rataRata})`);
    if (topMapels.length > 0) {
      keselarasanKekuatanSaatIni.push(`Capaian akademik terkuat saat ini: ${topMapels.join(", ")}.`);
    }
    if (profil?.bidangAkademik?.length) {
      keselarasanKekuatanSaatIni.push(`Minat bidang akademik murid: ${profil.bidangAkademik.join(", ")}.`);
    }
    if (ekskuls.length > 0 || portoItems.length > 0) {
      keselarasanKekuatanSaatIni.push(
        `Rekam pengalaman non-akademik: ${ekskuls.length} aktivitas ekstra dan ${portoItems.length} karya/prestasi tercatat.`
      );
    }

    for (const mp of mapelPendukungTujuan) {
      const matched = rataMapel.find(
        (m) => m.mapel.toLowerCase().includes(mp.toLowerCase()) || mp.toLowerCase().includes(m.mapel.toLowerCase())
      );
      if (matched) {
        if (matched.rataRata >= 82) {
          keselarasanKekuatanSaatIni.push(`Mapel pendukung "${mp}" selaras dengan nilai aktual (${matched.mapel}: ${matched.rataRata}).`);
        } else {
          areaPenguatanDisarankan.push(
            `Mapel pendukung "${mp}" (${matched.mapel}: ${matched.rataRata}) berpotensi ditingkatkan melalui target PDP dan latihan soal bertahap.`
          );
        }
      } else {
        areaPenguatanDisarankan.push(`Mapel pendukung "${mp}" perlu dipetakan nilainya bersama guru mata pelajaran terkait.`);
      }
    }

    if (profil?.mapelSulit?.length) {
      areaPenguatanDisarankan.push(`Murid merasa masih membutuhkan pendampingan pada: ${profil.mapelSulit.join(", ")}.`);
    }
    if (utama?.pertanyaanKonsultasi) {
      bahanDiskusiKonsultasi.push(`Pertanyaan murid: "${utama.pertanyaanKonsultasi}"`);
    }
    if (!utama || utama.jalurPascaLulus === "Belum Menentukan Pilihan") {
      bahanDiskusiKonsultasi.push("Ajak murid mengeksplorasi 2–3 pilihan alternatif sesuai minat & aspirasi keluarga.");
    } else {
      bahanDiskusiKonsultasi.push(
        `Verifikasi syarat seleksi resmi ${utama.jalurPascaLulus}${masterPt?.tautanResmi ? ` (${masterPt.tautanResmi})` : ""} bersama orang tua dan Guru BK.`
      );
    }

    const allowMinatPsikotes = cfgRows[0]?.izinkanWaliLihatMinatPsikotes ?? true;

    return {
      disclaimerNonStigma:
        "Kompas Eksplorasi Kesesuaian bersifat bahan dialog edukatif bersama murid & orang tua, BUKAN keputusan otomatis atau pelabelan kelayakan.",
      rencanaUtama: utama,
      masterPt,
      ringkasanPsikotes: allowMinatPsikotes ? psikotesRows[0] || null : null,
      rataMapel,
      keselarasanKekuatanSaatIni,
      areaPenguatanDisarankan,
      bahanDiskusiKonsultasi,
    };
  }

  // ═══════════════════════════════════════════════════════════════
  // 4. PERSIAPAN STUDI XII & PENDAMPINGAN BEASISWA (8.L, 8.M)
  // ═══════════════════════════════════════════════════════════════

  static async initChecklistPersiapan(access: GuruWaliAccessProfile, studentId: string, jalurSeleksiId?: string) {
    await assertAssignedStudent(access, studentId, { requireWriter: true });
    const existing = await db.select().from(gwPersiapanStudi).where(eq(gwPersiapanStudi.studentId, studentId));
    const existingKode = new Set(existing.map((e) => e.itemKode));

    let template = [...DEFAULT_CHECKLIST_KESIAPAN_XII];
    if (jalurSeleksiId) {
      const [jalur] = await db.select().from(gwMasterJalurSeleksi).where(eq(gwMasterJalurSeleksi.id, jalurSeleksiId)).limit(1);
      if (jalur?.checklistTemplate && jalur.checklistTemplate.length > 0) {
        template = jalur.checklistTemplate as any;
      }
    }

    const toInsert = template.filter((item) => !existingKode.has(item.kode));
    if (toInsert.length > 0) {
      await db.insert(gwPersiapanStudi).values(
        toInsert.map((item) => ({
          studentId,
          jalurSeleksiId: jalurSeleksiId || null,
          itemKode: item.kode,
          namaItem: item.nama,
          status: "belum",
        }))
      );
    }
    return db.select().from(gwPersiapanStudi).where(eq(gwPersiapanStudi.studentId, studentId)).orderBy(gwPersiapanStudi.itemKode);
  }

  static async updatePersiapanItem(access: GuruWaliAccessProfile, itemId: string, payload: any) {
    const [existing] = await db.select().from(gwPersiapanStudi).where(eq(gwPersiapanStudi.id, itemId)).limit(1);
    if (!existing) throw new GwAccessError("Item persiapan studi tidak ditemukan.", 404);
    await assertAssignedStudent(access, existing.studentId, { requireWriter: true });
    const status = payload.status || existing.status;
    const [upd] = await db
      .update(gwPersiapanStudi)
      .set({
        status,
        catatanKelengkapan: payload.catatanKelengkapan ?? existing.catatanKelengkapan,
        verifiedByGwAt: status === "selesai" ? new Date() : null,
        updatedAt: new Date(),
      })
      .where(eq(gwPersiapanStudi.id, itemId))
      .returning();
    return upd;
  }

  static async saveBeasiswaSiswa(access: GuruWaliAccessProfile, studentId: string, payload: any, recordId?: string) {
    await assertAssignedStudent(access, studentId, { requireWriter: true });
    if (recordId) {
      const [upd] = await db
        .update(gwPendampinganBeasiswa)
        .set({
          statusKelayakanAwal: payload.statusKelayakanAwal || "perlu_verifikasi",
          statusPendaftaran: payload.statusPendaftaran || "minat",
          hasilSeleksi: payload.hasilSeleksi ?? null,
          catatanPendampingan: payload.catatanPendampingan ?? null,
          updatedAt: new Date(),
        })
        .where(eq(gwPendampinganBeasiswa.id, recordId))
        .returning();
      return upd;
    }
    if (!payload.beasiswaId) throw new GwAccessError("beasiswaId wajib dipilih.", 400);
    const [ins] = await db
      .insert(gwPendampinganBeasiswa)
      .values({
        studentId,
        beasiswaId: payload.beasiswaId,
        statusKelayakanAwal: payload.statusKelayakanAwal || "perlu_verifikasi",
        statusPendaftaran: payload.statusPendaftaran || "minat",
        hasilSeleksi: payload.hasilSeleksi || null,
        catatanPendampingan: payload.catatanPendampingan || null,
      })
      .returning();
    return ins;
  }

  // ═══════════════════════════════════════════════════════════════
  // 5. PORTOFOLIO MURID X-XII (8.O) & LAMPIRAN PRIVAT
  // ═══════════════════════════════════════════════════════════════

  static async savePortofolioItem(access: GuruWaliAccessProfile, studentId: string, payload: any) {
    await assertAssignedStudent(access, studentId, { requireWriter: true });
    if (!payload.judul || !String(payload.judul).trim()) {
      throw new GwAccessError("Judul portofolio / prestasi wajib diisi.", 400);
    }
    const ay = await getActiveAcademicYear();
    const [ins] = await db
      .insert(gwPortofolioItem)
      .values({
        studentId,
        academicYearId: payload.academicYearId || ay?.id || null,
        attachmentId: payload.attachmentId || null,
        createdByUserId: access.userId,
        kategori: payload.kategori || "karya_proyek",
        judul: String(payload.judul).trim(),
        penyelenggara: payload.penyelenggara || null,
        tingkat: payload.tingkat || null,
        tahun: payload.tahun || String(new Date().getFullYear()),
        deskripsi: payload.deskripsi || null,
        statusVerifikasiGw: payload.statusVerifikasiGw || "terverifikasi",
        tampilkanPortofolioCetak: payload.tampilkanPortofolioCetak !== false,
      })
      .returning();
    return ins;
  }

  static async deletePortofolioItem(access: GuruWaliAccessProfile, itemId: string) {
    const [existing] = await db.select().from(gwPortofolioItem).where(eq(gwPortofolioItem.id, itemId)).limit(1);
    if (!existing) throw new GwAccessError("Item portofolio tidak ditemukan.", 404);
    await assertAssignedStudent(access, existing.studentId, { requireWriter: true });
    await db.delete(gwPortofolioItem).where(eq(gwPortofolioItem.id, itemId));
    return { deleted: true };
  }

  static async getPortofolioLengkap(access: GuruWaliAccessProfile, studentId: string) {
    await assertAssignedStudent(access, studentId, { allowSupervisorRead: true });
    const [stu] = await db.select().from(studentProfiles).where(eq(studentProfiles.id, studentId)).limit(1);
    if (!stu) throw new GwAccessError("Siswa tidak ditemukan.", 404);

    const [profil, ekskul, p5, items, targetsTercapai, rencanaUtama, biGrades, raporRows, apresiasi, ptResmi, finalStatus] = await Promise.all([
      db.select().from(gwProfilMinatPotensi).where(eq(gwProfilMinatPotensi.studentId, studentId)).orderBy(desc(gwProfilMinatPotensi.updatedAt)).limit(1),
      db.select().from(bukuIndukExtracurriculars).where(eq(bukuIndukExtracurriculars.studentId, studentId)),
      db.select().from(bukuIndukP5).where(eq(bukuIndukP5.studentId, studentId)),
      db.select().from(gwPortofolioItem).where(eq(gwPortofolioItem.studentId, studentId)).orderBy(desc(gwPortofolioItem.createdAt)),
      db.select().from(gwTargetPengembangan).where(and(eq(gwTargetPengembangan.studentId, studentId), eq(gwTargetPengembangan.status, "tercapai"))),
      db.select().from(gwRencanaStudi).where(and(eq(gwRencanaStudi.studentId, studentId), eq(gwRencanaStudi.prioritasPilihan, "utama"))).limit(1),
      db.select().from(bukuIndukGrades).where(eq(bukuIndukGrades.studentId, studentId)),
      db.select({ semester: raporNilai.semester, nilaiAkhir: raporNilai.nilaiAkhir, subjectName: masterSubjects.nama })
        .from(raporNilai).leftJoin(masterSubjects, eq(raporNilai.subjectId, masterSubjects.id))
        .where(eq(raporNilai.studentId, studentId)),
      db.select().from(kbkPelanggaranSiswa).where(and(eq(kbkPelanggaranSiswa.studentId, studentId), eq(kbkPelanggaranSiswa.tipe, "apresiasi"))),
      db.select().from(kbkPenerimaanPt).where(eq(kbkPenerimaanPt.studentId, studentId)),
      db.select().from(bukuIndukFinalStatus).where(eq(bukuIndukFinalStatus.studentId, studentId)).limit(1),
    ]);

    return {
      student: stu,
      profilMinat: profil[0] || null,
      ekstrakurikuler: ekskul,
      p5,
      karyaDanSertifikat: items.filter((i) => i.tampilkanPortofolioCetak),
      allPortofolioItems: items,
      targetTercapai: targetsTercapai,
      apresiasi,
      rencanaUtama: rencanaUtama[0] || null,
      penerimaanPtResmi: ptResmi,
      finalStatus: finalStatus[0] || null,
      nilaiBukuIndukCount: biGrades.length,
      nilaiRaporTerakhir: raporRows.slice(0, 15),
    };
  }

  static async createPrivateAttachmentRecord(
    access: GuruWaliAccessProfile,
    file: Express.Multer.File,
    payload: { modul?: string; studentId?: string; ownerRecordId?: string }
  ) {
    if (payload.studentId) {
      await assertAssignedStudent(access, payload.studentId, { requireWriter: true });
    }
    const [row] = await db
      .insert(kbkPrivateAttachments)
      .values({
        modul: payload.modul || "gw_portofolio",
        ownerRecordId: payload.ownerRecordId || null,
        studentId: payload.studentId || null,
        fileName: file.originalname,
        storedPath: file.path,
        mimeType: file.mimetype || "application/octet-stream",
        fileSize: file.size || 0,
        uploadedByUserId: access.userId,
      })
      .returning();
    return row;
  }

  // ═══════════════════════════════════════════════════════════════
  // 6. KONSULTASI ORTU (STAFF REPLY) & LAPORAN + EKSPOR EXCEL (8.P)
  // ═══════════════════════════════════════════════════════════════

  static async replyKonsultasiOrtu(access: GuruWaliAccessProfile, konsultasiId: string, payload: { tanggapanStatus?: string; catatanHasilGw?: string; jadwalKonsultasi?: string }) {
    const [existing] = await db.select().from(gwKonsultasiOrtu).where(eq(gwKonsultasiOrtu.id, konsultasiId)).limit(1);
    if (!existing) throw new GwAccessError("Riwayat konsultasi orang tua tidak ditemukan.", 404);
    await assertAssignedStudent(access, existing.studentId, { requireWriter: true });
    const [upd] = await db
      .update(gwKonsultasiOrtu)
      .set({
        tanggapanStatus: payload.tanggapanStatus || existing.tanggapanStatus,
        catatanHasilGw: payload.catatanHasilGw ?? existing.catatanHasilGw,
        jadwalKonsultasi: payload.jadwalKonsultasi ?? existing.jadwalKonsultasi,
        guruEmployeeId: access.employeeId || existing.guruEmployeeId,
        updatedAt: new Date(),
      })
      .where(eq(gwKonsultasiOrtu.id, konsultasiId))
      .returning();
    return upd;
  }

  static async getReportsData(
    access: GuruWaliAccessProfile,
    filters: { classLevel?: string; statusTahap?: string; guruEmployeeId?: string } = {}
  ) {
    const canSeeAll = access.canViewAllAggregates && (!access.isGuruWali || Boolean(filters.guruEmployeeId));
    let whereCond: any = eq(gwPenugasanGuruWali.status, "aktif");
    if (filters.guruEmployeeId && access.canViewAllAggregates) {
      whereCond = and(eq(gwPenugasanGuruWali.status, "aktif"), eq(gwPenugasanGuruWali.guruEmployeeId, filters.guruEmployeeId));
    } else if (!canSeeAll) {
      if (!access.employeeId) return { rows: [], summary: { total: 0, denganProfil: 0, denganRencana: 0, konfirmasiOrtu: 0 } };
      whereCond = and(eq(gwPenugasanGuruWali.status, "aktif"), eq(gwPenugasanGuruWali.guruEmployeeId, access.employeeId));
    }

    const baseRows = await db
      .select({
        studentId: studentProfiles.id,
        fullName: studentProfiles.fullName,
        nis: studentProfiles.nis,
        nisn: studentProfiles.nisn,
        className: studentProfiles.className,
        guruName: employees.name,
        guruEmployeeId: gwPenugasanGuruWali.guruEmployeeId,
      })
      .from(gwPenugasanGuruWali)
      .innerJoin(studentProfiles, eq(gwPenugasanGuruWali.studentId, studentProfiles.id))
      .leftJoin(employees, eq(gwPenugasanGuruWali.guruEmployeeId, employees.id))
      .where(whereCond)
      .orderBy(studentProfiles.className, studentProfiles.fullName);

    const studentIds = baseRows.map((r) => r.studentId);
    if (studentIds.length === 0) return { rows: [], summary: { total: 0, denganProfil: 0, denganRencana: 0, konfirmasiOrtu: 0 } };

    const [profiles, rencanas, jurnals, targets, ptFinal] = await Promise.all([
      db.select({ studentId: gwProfilMinatPotensi.studentId, citaCita: gwProfilMinatPotensi.citaCita })
        .from(gwProfilMinatPotensi).where(inArray(gwProfilMinatPotensi.studentId, studentIds)),
      db.select().from(gwRencanaStudi).where(and(inArray(gwRencanaStudi.studentId, studentIds), eq(gwRencanaStudi.prioritasPilihan, "utama"))),
      db.select({ studentId: gwJurnalPendampingan.studentId }).from(gwJurnalPendampingan).where(inArray(gwJurnalPendampingan.studentId, studentIds)),
      db.select({ studentId: gwTargetPengembangan.studentId, status: gwTargetPengembangan.status }).from(gwTargetPengembangan).where(inArray(gwTargetPengembangan.studentId, studentIds)),
      db.select({ studentId: kbkPenerimaanPt.studentId, namaKampus: kbkPenerimaanPt.namaKampus, programStudi: kbkPenerimaanPt.programStudi })
        .from(kbkPenerimaanPt).where(inArray(kbkPenerimaanPt.studentId, studentIds)),
    ]);

    const profMap = new Map(profiles.map((p) => [p.studentId, p]));
    const planMap = new Map(rencanas.map((r) => [r.studentId, r]));
    const ptMap = new Map(ptFinal.map((p) => [p.studentId, p]));
    const jCount = new Map<string, number>();
    for (const j of jurnals) jCount.set(j.studentId, (jCount.get(j.studentId) || 0) + 1);
    const tCount = new Map<string, { total: number; tercapai: number }>();
    for (const t of targets) {
      if (!tCount.has(t.studentId)) tCount.set(t.studentId, { total: 0, tercapai: 0 });
      const cur = tCount.get(t.studentId)!;
      cur.total += 1;
      if (t.status === "tercapai") cur.tercapai += 1;
    }

    const mapped = baseRows
      .map((r) => {
        const prof = profMap.get(r.studentId);
        const plan = planMap.get(r.studentId);
        const pt = ptMap.get(r.studentId);
        const tc = tCount.get(r.studentId) || { total: 0, tercapai: 0 };
        const tingkat = isClassTwelveName(r.className) ? "XII" : /^XI/i.test(r.className || "") ? "XI" : "X";
        return {
          ...r,
          tingkat,
          profilTerisi: Boolean(prof),
          citaCita: prof?.citaCita || "-",
          jumlahJurnal: jCount.get(r.studentId) || 0,
          targetTotal: tc.total,
          targetTercapai: tc.tercapai,
          jalurPascaLulus: plan?.jalurPascaLulus || "Belum Menentukan Pilihan",
          bidangUtama: plan?.kategoriBidangUtama || "-",
          tujuanProdi: plan?.namaProdiMinat || "-",
          statusTahap: plan?.statusTahap || "belum_menentukan",
          statusPersetujuanOrtu: plan?.statusPersetujuanOrtu || "belum_dibagikan",
          diterimaPt: pt ? `${pt.namaKampus} (${pt.programStudi})` : "-",
        };
      })
      .filter((row) => {
        if (filters.classLevel && filters.classLevel !== "ALL" && row.tingkat !== filters.classLevel) return false;
        if (filters.statusTahap && filters.statusTahap !== "ALL" && row.statusTahap !== filters.statusTahap) return false;
        return true;
      });

    await logGwAudit(access, "view_reports_gw", undefined, undefined, `Lihat laporan Guru Wali (${mapped.length} baris)`);

    return {
      rows: mapped,
      summary: {
        total: mapped.length,
        denganProfil: mapped.filter((r) => r.profilTerisi).length,
        denganRencana: mapped.filter((r) => r.jalurPascaLulus !== "Belum Menentukan Pilihan").length,
        konfirmasiOrtu: mapped.filter((r) => r.statusPersetujuanOrtu === "diketahui_disetujui").length,
      },
    };
  }

  static async buildReportExcelBuffer(access: GuruWaliAccessProfile, filters: any = {}): Promise<Buffer> {
    const { rows } = await GuruWaliStudiService.getReportsData(access, filters);
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Laporan Guru Wali");
    sheet.columns = [
      { header: "No", key: "no", width: 6 },
      { header: "Nama Murid", key: "fullName", width: 28 },
      { header: "NISN", key: "nisn", width: 15 },
      { header: "Kelas", key: "className", width: 14 },
      { header: "Guru Wali", key: "guruName", width: 26 },
      { header: "Profil Minat", key: "profil", width: 14 },
      { header: "Jml Jurnal", key: "jumlahJurnal", width: 12 },
      { header: "Target PDP", key: "pdp", width: 14 },
      { header: "Jalur Pasca-MA", key: "jalurPascaLulus", width: 24 },
      { header: "Bidang Jurusan", key: "bidangUtama", width: 24 },
      { header: "Prodi Diminati", key: "tujuanProdi", width: 24 },
      { header: "Konfirmasi Ortu", key: "statusPersetujuanOrtu", width: 20 },
      { header: "Penerimaan Final", key: "diterimaPt", width: 28 },
    ];
    rows.forEach((r, idx) => {
      sheet.addRow({
        no: idx + 1,
        fullName: r.fullName,
        nisn: r.nisn,
        className: r.className,
        guruName: r.guruName || "-",
        profil: r.profilTerisi ? "Sudah" : "Belum",
        jumlahJurnal: r.jumlahJurnal,
        pdp: `${r.targetTercapai}/${r.targetTotal}`,
        jalurPascaLulus: r.jalurPascaLulus,
        bidangUtama: r.bidangUtama,
        tujuanProdi: r.tujuanProdi,
        statusPersetujuanOrtu: r.statusPersetujuanOrtu,
        diterimaPt: r.diterimaPt,
      });
    });
    sheet.getRow(1).font = { bold: true };
    const buf = await workbook.xlsx.writeBuffer();
    await logGwAudit(access, "export_excel_gw", undefined, undefined, `Ekspor Excel Laporan Guru Wali (${rows.length} baris)`);
    return Buffer.from(buf);
  }

  // ═══════════════════════════════════════════════════════════════
  // 7. OPSI A — TOKEN AKSES MANDIRI MURID (/api/gw-public) (Keputusan #2)
  // ═══════════════════════════════════════════════════════════════

  static async issueStudentSelfToken(access: GuruWaliAccessProfile, studentId: string, expiresDays = 7) {
    await assertAssignedStudent(access, studentId, { requireWriter: true });
    const days = Math.max(1, Math.min(7, Number(expiresDays) || 7));
    const rawToken = generateReadableToken();
    const tokenHash = sha256Token(rawToken);
    const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

    const [created] = await db
      .insert(gwStudentSelfTokens)
      .values({
        studentId,
        issuedByEmployeeId: access.employeeId || null,
        tokenHash,
        scope: "profil_dan_rencana",
        expiresAt,
      })
      .returning();

    await logGwAudit(access, "issue_student_self_token", created.id, studentId, `Terbitkan token Opsi A berlaku ${days} hari`);
    return { id: created.id, token: rawToken, expiresAt };
  }

  static async revokeStudentSelfToken(access: GuruWaliAccessProfile, tokenId: string) {
    const [existing] = await db.select().from(gwStudentSelfTokens).where(eq(gwStudentSelfTokens.id, tokenId)).limit(1);
    if (!existing) throw new GwAccessError("Token tidak ditemukan.", 404);
    await assertAssignedStudent(access, existing.studentId, { requireWriter: true });
    await db.update(gwStudentSelfTokens).set({ revoked: true }).where(eq(gwStudentSelfTokens.id, tokenId));
    return { revoked: true };
  }

  private static async verifyPublicSelfCredentials(nisn: string, birthDate: string, rawToken: string) {
    const cleanNisn = (nisn || "").trim();
    const cleanDob = (birthDate || "").trim();
    const cleanToken = (rawToken || "").trim().toUpperCase();
    if (!cleanNisn || !cleanDob || !cleanToken) {
      throw new GwAccessError("NISN, Tanggal Lahir, dan Kode Token Guru Wali wajib diisi.", 400);
    }

    const [stu] = await db
      .select({
        id: studentProfiles.id,
        fullName: studentProfiles.fullName,
        nisn: studentProfiles.nisn,
        className: studentProfiles.className,
        birthDate: studentProfiles.birthDate,
      })
      .from(studentProfiles)
      .where(and(eq(studentProfiles.nisn, cleanNisn), eq(studentProfiles.status, "active")))
      .limit(1);

    if (!stu || String(stu.birthDate || "") !== cleanDob) {
      throw new GwAccessError("Data NISN atau Tanggal Lahir tidak cocok.", 401);
    }

    const hash = sha256Token(cleanToken);
    const [tok] = await db
      .select()
      .from(gwStudentSelfTokens)
      .where(
        and(
          eq(gwStudentSelfTokens.studentId, stu.id),
          eq(gwStudentSelfTokens.tokenHash, hash),
          eq(gwStudentSelfTokens.revoked, false)
        )
      )
      .limit(1);

    if (!tok || new Date(tok.expiresAt) < new Date()) {
      throw new GwAccessError("Token akses mandiri tidak valid atau sudah kedaluwarsa. Minta token baru ke Guru Wali.", 401);
    }

    return { stu, tok };
  }

  static async verifyPublicTokenSession(payload: { nisn: string; birthDate: string; token: string }) {
    const { stu, tok } = await GuruWaliStudiService.verifyPublicSelfCredentials(payload.nisn, payload.birthDate, payload.token);

    const [profil, rencanaUtama, masterPt, masterJalur] = await Promise.all([
      db.select().from(gwProfilMinatPotensi).where(eq(gwProfilMinatPotensi.studentId, stu.id)).orderBy(desc(gwProfilMinatPotensi.updatedAt)).limit(1),
      db.select().from(gwRencanaStudi).where(and(eq(gwRencanaStudi.studentId, stu.id), eq(gwRencanaStudi.prioritasPilihan, "utama"))).limit(1),
      db.select({ id: gwMasterPtProdi.id, namaPt: gwMasterPtProdi.namaPt, jenisPt: gwMasterPtProdi.jenisPt, programStudi: gwMasterPtProdi.programStudi, kategoriBidang: gwMasterPtProdi.kategoriBidang, statusVerifikasi: gwMasterPtProdi.statusVerifikasi })
        .from(gwMasterPtProdi).where(eq(gwMasterPtProdi.isActive, true)).orderBy(gwMasterPtProdi.namaPt),
      db.select({ id: gwMasterJalurSeleksi.id, kode: gwMasterJalurSeleksi.kode, namaJalur: gwMasterJalurSeleksi.namaJalur })
        .from(gwMasterJalurSeleksi).where(eq(gwMasterJalurSeleksi.isActive, true)),
    ]);

    return {
      student: { id: stu.id, fullName: stu.fullName, nisn: stu.nisn, className: stu.className },
      expiresAt: tok.expiresAt,
      profilMinat: profil[0] || null,
      rencanaUtama: rencanaUtama[0] || null,
      catalogPt: masterPt,
      catalogJalur: masterJalur,
    };
  }

  static async submitPublicSelfData(payload: {
    nisn: string;
    birthDate: string;
    token: string;
    profil?: any;
    rencanaUtama?: any;
  }) {
    const { stu, tok } = await GuruWaliStudiService.verifyPublicSelfCredentials(payload.nisn, payload.birthDate, payload.token);
    const ay = await getActiveAcademicYear();

    if (payload.profil) {
      const [existing] = await db
        .select()
        .from(gwProfilMinatPotensi)
        .where(eq(gwProfilMinatPotensi.studentId, stu.id))
        .limit(1);

      const p = payload.profil;
      const fields = {
        academicYearId: existing?.academicYearId || ay?.id || null,
        mapelDiminati: Array.isArray(p.mapelDiminati) ? p.mapelDiminati : existing?.mapelDiminati || [],
        mapelSulit: Array.isArray(p.mapelSulit) ? p.mapelSulit : existing?.mapelSulit || [],
        bidangAkademik: Array.isArray(p.bidangAkademik) ? p.bidangAkademik : existing?.bidangAkademik || [],
        bidangNonakademik: Array.isArray(p.bidangNonakademik) ? p.bidangNonakademik : existing?.bidangNonakademik || [],
        hobiAktivitas: p.hobiAktivitas ?? existing?.hobiAktivitas ?? null,
        keterampilan: Array.isArray(p.keterampilan) ? p.keterampilan : existing?.keterampilan || [],
        pengalamanOrganisasi: Array.isArray(p.pengalamanOrganisasi) ? p.pengalamanOrganisasi : existing?.pengalamanOrganisasi || [],
        kegiatanSosialKeagamaan: p.kegiatanSosialKeagamaan ?? existing?.kegiatanSosialKeagamaan ?? null,
        citaCita: p.citaCita ?? existing?.citaCita ?? null,
        bidangPekerjaanMinat: p.bidangPekerjaanMinat ?? existing?.bidangPekerjaanMinat ?? null,
        halInginDikembangkan: p.halInginDikembangkan ?? existing?.halInginDikembangkan ?? null,
        refleksiMurid: p.refleksiMurid ?? existing?.refleksiMurid ?? null,
        diisiMandiriAt: new Date(),
        sumberIsian: existing?.catatanObservasiGw ? "kolaborasi" : "murid",
        updatedAt: new Date(),
      };
      if (existing) {
        await db.update(gwProfilMinatPotensi).set(fields).where(eq(gwProfilMinatPotensi.id, existing.id));
      } else {
        await db.insert(gwProfilMinatPotensi).values({ studentId: stu.id, ...fields });
      }
    }

    if (payload.rencanaUtama) {
      await GuruWaliStudiService.upsertRencanaStudiInternal({
        studentId: stu.id,
        actorUserId: null,
        payload: { ...payload.rencanaUtama, prioritasPilihan: "utama", alasanPerubahan: "Diisi mandiri oleh murid via Token Opsi A" },
        actorLabel: "murid",
      });
    }

    await db
      .update(gwStudentSelfTokens)
      .set({ usedCount: tok.usedCount + 1 })
      .where(eq(gwStudentSelfTokens.id, tok.id));

    return { saved: true, studentName: stu.fullName };
  }
}
