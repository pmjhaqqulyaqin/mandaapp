import fs from "fs";
import path from "path";
import { and, eq } from "drizzle-orm";
import {
  AlignmentType,
  BorderStyle,
  Document,
  ImageRun,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import { db } from "../../db";
import {
  academicYears,
  cardSettings,
  eofficeSettings,
  jenisSurats,
  masterKkas,
  mutationRecords,
  parentProfiles,
  siteSettings,
  studentProfiles,
  suratKeluars,
} from "../../db/schema";
import { EOfficeService } from "../eoffice/service";
import {
  escapeHtml,
  formatTanggalIndo,
  renderHtmlToPdfBuffer,
  sanitizeFilename,
} from "../../utils/exportHelpers";

function stripAcademicTitles(raw?: string | null): string {
  if (!raw) return "";
  return String(raw)
    .replace(/^(H\.|Hj\.|Drs\.|Dra\.|Prof\.|Dr\.|Ir\.|KH\.|Ust\.|Ustadz)\s+/gi, "")
    .replace(/,\s*(S\.Pd\.?I?|M\.Pd\.?I?|S\.Ag\.?|M\.Ag\.?|S\.Si\.?|M\.Si\.?|S\.Kom\.?|M\.Kom\.?|M\.M\.?|S\.E\.?|Ph\.D\.?|M\.A\.?|S\.H\.?|M\.H\.?|S\.Sos\.?).*$/i, "")
    .trim();
}

function readLocalUploadBuffer(rawUrl?: string | null): { buffer: Buffer; ext: string; dataUri: string } | null {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  let cleaned = rawUrl.trim();
  if (!cleaned) return null;
  if (cleaned.startsWith("/admin-api/")) cleaned = cleaned.slice("/admin-api".length);
  const uploadIdx = cleaned.indexOf("/uploads/");
  if (uploadIdx === -1) return null;
  const relPath = cleaned.slice(uploadIdx + "/uploads/".length).split("?")[0];
  if (!relPath) return null;

  const uploadsDir = path.resolve(process.cwd(), "uploads");
  const absPath = path.resolve(uploadsDir, relPath);
  if (!absPath.startsWith(uploadsDir + path.sep) && absPath !== uploadsDir) return null;
  if (!fs.existsSync(absPath)) return null;

  try {
    const buffer = fs.readFileSync(absPath);
    const ext = path.extname(absPath).replace(".", "").toLowerCase() || "png";
    const mimeMap: Record<string, string> = {
      png: "image/png",
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      webp: "image/webp",
      gif: "image/gif",
    };
    const mime = mimeMap[ext];
    if (!mime) return null;
    return {
      buffer,
      ext: ext === "jpeg" ? "jpg" : ext,
      dataUri: `data:${mime};base64,${buffer.toString("base64")}`,
    };
  } catch {
    return null;
  }
}

async function resolveSketJenisSuratId(): Promise<{ jenisSuratId: string; kkaKode: string } | null> {
  const allJenis = await db.select().from(jenisSurats).where(eq(jenisSurats.aktif, true));
  const sket =
    allJenis.find((j) => (j.kodeJenis || "").toUpperCase() === "SKET") ||
    allJenis.find((j) => (j.kodeNaskah || "").toUpperCase() === "SKET") ||
    allJenis.find((j) => /keterangan/i.test(j.namaJenis || "")) ||
    allJenis[0];

  if (!sket) return null;

  const eofficeCfg = await EOfficeService.getSettings().catch(() => null);
  let kkaKode = eofficeCfg?.kkaKesiswaanDefault || "";
  if (!kkaKode) {
    const [ksKka] = await db.select().from(masterKkas).where(eq(masterKkas.isKesiswaan, true)).limit(1);
    kkaKode = ksKka?.kode || sket.kodeKkaDefault || "KS.00";
  }

  return { jenisSuratId: sket.id, kkaKode };
}

/**
 * Preview next E-Office number (`SKet` / KKA Kesiswaan) without reserving/incrementing counter.
 */
export async function previewEofficeSuratPindahNumber(): Promise<{
  previewNomor: string | null;
  jenisLabel: string | null;
  kkaKode: string | null;
}> {
  try {
    const target = await resolveSketJenisSuratId();
    if (!target) return { previewNomor: null, jenisLabel: null, kkaKode: null };
    const preview = await EOfficeService.previewNextNomor({
      jenisSuratId: target.jenisSuratId,
      kkaKode: target.kkaKode,
    });
    return {
      previewNomor: preview.previewNomor,
      jenisLabel: "Surat Keterangan (SKet)",
      kkaKode: target.kkaKode,
    };
  } catch {
    return { previewNomor: null, jenisLabel: null, kkaKode: null };
  }
}

/**
 * Wajib Otomatis (Idempoten): Menarik nomor resmi `SKet` + KKA Kesiswaan dari E-Office
 * untuk mutasi keluar siswa dan menautkannya ke `mutation_records.eoffice_surat_keluar_id`.
 */
export async function ensureEofficeSuratPindahNumber(params: {
  mutationRecordId: string;
  student: { fullName?: string | null; nisn?: string | null; className?: string | null };
  toSchool?: string | null;
  userId: string;
}): Promise<{ nomorSurat: string | null; eofficeSuratKeluarId: string | null }> {
  const [existingRec] = await db
    .select({
      id: mutationRecords.id,
      suratNumber: mutationRecords.suratNumber,
      eofficeSuratKeluarId: mutationRecords.eofficeSuratKeluarId,
    })
    .from(mutationRecords)
    .where(eq(mutationRecords.id, params.mutationRecordId))
    .limit(1);

  if (!existingRec) return { nomorSurat: null, eofficeSuratKeluarId: null };

  if (existingRec.eofficeSuratKeluarId) {
    const [linked] = await db
      .select({ id: suratKeluars.id, nomorLengkap: suratKeluars.nomorLengkap })
      .from(suratKeluars)
      .where(eq(suratKeluars.id, existingRec.eofficeSuratKeluarId))
      .limit(1);
    if (linked) {
      if (existingRec.suratNumber !== linked.nomorLengkap) {
        await db
          .update(mutationRecords)
          .set({ suratNumber: linked.nomorLengkap, updatedAt: new Date() })
          .where(eq(mutationRecords.id, existingRec.id));
      }
      return { nomorSurat: linked.nomorLengkap, eofficeSuratKeluarId: linked.id };
    }
  }

  const target = await resolveSketJenisSuratId();
  if (!target) {
    return { nomorSurat: existingRec.suratNumber || null, eofficeSuratKeluarId: null };
  }

  const eofficeCfg = await EOfficeService.getSettings().catch(() => null);
  const studentName = params.student.fullName || "Peserta Didik";
  const generated = await EOfficeService.generateNomor({
    jenisSuratId: target.jenisSuratId,
    derajatKode: "B",
    kodeSatker: eofficeCfg?.kodeJabatanDefault || "MA.18.07",
    mandatJenis: "langsung",
    kkaKode: target.kkaKode,
    sifat: "Biasa",
    perihal: `Surat Keterangan Pindah Sekolah - ${studentName}${params.student.className ? ` (${params.student.className})` : ""}`,
    tujuan: params.toSchool || `Kepala Sekolah/Madrasah Tujuan / Orang Tua ${studentName}`,
    userId: params.userId,
  });

  await db
    .update(mutationRecords)
    .set({
      suratNumber: generated.nomorLengkap,
      eofficeSuratKeluarId: generated.id,
      updatedAt: new Date(),
    })
    .where(eq(mutationRecords.id, existingRec.id));

  return {
    nomorSurat: generated.nomorLengkap,
    eofficeSuratKeluarId: generated.id,
  };
}

interface SuratPindahContextData {
  record: any;
  student: any;
  parentName: string;
  tahunAjaran: string;
  nomorSurat: string;
  tanggalSuratIndo: string;
  tanggalEfektifIndo: string;
  kotaTanggal: string;
  kop: {
    barisKankemenag: string;
    namaMadrasahResmi: string;
    alamatKop: string;
    teleponKop: string;
    websiteKop: string;
  };
  kamad: {
    nama: string;
    nip: string;
  };
  assets: {
    kemenagLogo: { buffer: Buffer; ext: string; dataUri: string } | null;
    headmasterSig: { buffer: Buffer; ext: string; dataUri: string } | null;
    schoolStamp: { buffer: Buffer; ext: string; dataUri: string } | null;
    studentPhoto: { buffer: Buffer; ext: string; dataUri: string } | null;
  };
}

async function loadSuratPindahContext(mutationId: string, actorUserId: string): Promise<SuratPindahContextData> {
  const [rec] = await db.select().from(mutationRecords).where(eq(mutationRecords.id, mutationId)).limit(1);
  if (!rec) throw new Error("Catatan mutasi tidak ditemukan.");
  if (rec.type !== "keluar") throw new Error("Surat Keterangan Pindah hanya tersedia untuk mutasi keluar.");

  const [stu] = await db.select().from(studentProfiles).where(eq(studentProfiles.id, rec.studentId)).limit(1);
  if (!stu) throw new Error("Profil siswa tidak ditemukan.");

  const ensured = await ensureEofficeSuratPindahNumber({
    mutationRecordId: rec.id,
    student: { fullName: stu.fullName, nisn: stu.nisn, className: rec.fromClass || stu.className },
    toSchool: rec.toSchool,
    userId: actorUserId,
  });

  const [parentRows, settingRows, eofficeCfgRows, cardCfgRows, ayRows] = await Promise.all([
    db.select().from(parentProfiles).where(eq(parentProfiles.studentId, stu.id)),
    db.select({ key: siteSettings.key, value: siteSettings.value }).from(siteSettings),
    db.select().from(eofficeSettings).limit(1),
    db.select().from(cardSettings).limit(1),
    rec.academicYearId
      ? db.select().from(academicYears).where(eq(academicYears.id, rec.academicYearId)).limit(1)
      : db.select().from(academicYears).where(eq(academicYears.isActive, true)).limit(1),
  ]);

  const sMap: Record<string, string> = {};
  for (const r of settingRows) {
    if (r.key && r.value) sMap[r.key] = r.value;
  }
  const eCfg = eofficeCfgRows[0];
  const cCfg = cardCfgRows[0];
  const ay = ayRows[0];

  const ayah = parentRows.find((p) => p.type === "ayah") || parentRows.find((p) => p.type === "wali") || parentRows[0];
  const todayStr = new Date().toISOString().slice(0, 10);
  const effStr = rec.effectiveDate ? String(rec.effectiveDate).slice(0, 10) : todayStr;
  const tanggalSuratIndo = formatTanggalIndo(todayStr, false);
  const tanggalEfektifIndo = formatTanggalIndo(effStr, false);
  const city = sMap["school_city"] || sMap["city"] || "Wanasaba";

  const namaKamad =
    eCfg?.namaKamadTanpaGelar ||
    stripAcademicTitles(sMap["principal_name"] || sMap["headmaster_name"]) ||
    "Kepala Madrasah";
  const nipKamad = eCfg?.nipKamad || sMap["principal_nip"] || sMap["headmaster_nip"] || "-";

  return {
    record: rec,
    student: stu,
    parentName: ayah?.name || "-",
    tahunAjaran: ay?.tahunAjaran || sMap["active_academic_year"] || "2026/2027",
    nomorSurat: ensured.nomorSurat || rec.suratNumber || "-",
    tanggalSuratIndo,
    tanggalEfektifIndo,
    kotaTanggal: `${city}, ${tanggalSuratIndo}`,
    kop: {
      barisKankemenag: eCfg?.barisKankemenag || "KANTOR KEMENTERIAN AGAMA KABUPATEN LOMBOK TIMUR",
      namaMadrasahResmi:
        eCfg?.namaMadrasahResmi || (sMap["school_name"] || "MADRASAH ALIYAH NEGERI 2 LOMBOK TIMUR").toUpperCase(),
      alamatKop: eCfg?.alamatKop || sMap["address"] || "Jl. Desa Beririjarak Kec. Wanasaba, Lombok Timur",
      teleponKop: eCfg?.teleponKop || sMap["phone"] || "-",
      websiteKop: eCfg?.websiteKop || "www.mandualotim.sch.id",
    },
    kamad: { nama: namaKamad, nip: nipKamad },
    assets: {
      kemenagLogo: readLocalUploadBuffer(sMap["kemenag_logo_url"] || cCfg?.kemenagLogoUrl),
      headmasterSig: readLocalUploadBuffer(cCfg?.headmasterSignatureUrl),
      schoolStamp: readLocalUploadBuffer(sMap["school_stamp_url"] || cCfg?.schoolStampUrl),
      studentPhoto: readLocalUploadBuffer(stu.photoUrl),
    },
  };
}

function buildSuratPindahHtml(ctx: SuratPindahContextData): string {
  const birthDateFmt = ctx.student.birthDate ? formatTanggalIndo(String(ctx.student.birthDate).slice(0, 10), false) : "-";
  const ttl = ctx.student.birthPlace ? `${ctx.student.birthPlace}, ${birthDateFmt}` : birthDateFmt;
  const kelasLast = ctx.record.fromClass || ctx.student.className || "-";

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8" />
<style>
  @page { size: A4; margin: 18mm 20mm 20mm 25mm; }
  body { font-family: Arial, Helvetica, sans-serif; color: #000; font-size: 11pt; line-height: 1.5; margin: 0; }
  .kop { display: flex; align-items: center; gap: 14px; border-bottom: 3px double #000; padding-bottom: 8px; margin-bottom: 16px; }
  .kop-logo { width: 68px; height: 68px; object-fit: contain; flex-shrink: 0; }
  .kop-text { flex: 1; text-align: center; }
  .kop-l1 { font-size: 13pt; font-weight: bold; text-transform: uppercase; line-height: 1.2; }
  .kop-l2 { font-size: 11.5pt; font-weight: bold; text-transform: uppercase; line-height: 1.2; }
  .kop-l3 { font-size: 11pt; font-weight: bold; text-transform: uppercase; line-height: 1.25; }
  .kop-l4 { font-size: 8.5pt; line-height: 1.3; margin-top: 2px; }
  .title-block { text-align: center; margin: 14px 0 18px 0; }
  .title { font-size: 12pt; font-weight: bold; text-decoration: underline; text-transform: uppercase; letter-spacing: 0.4px; }
  .nomor { font-size: 10.5pt; margin-top: 3px; }
  p { margin: 0 0 10px 0; text-align: justify; }
  table.data { width: 100%; border-collapse: collapse; margin: 8px 0 14px 18px; }
  table.data td { padding: 3px 4px; vertical-align: top; font-size: 10.5pt; }
  table.data td.lbl { width: 190px; }
  table.data td.col { width: 14px; text-align: center; }
  .ttd-wrap { margin-top: 26px; display: flex; justify-content: space-between; align-items: flex-end; }
  .foto-box { width: 28mm; height: 38mm; border: 1px solid #333; display: flex; align-items: center; justify-content: center; font-size: 8.5pt; color: #555; text-align: center; overflow: hidden; }
  .foto-box img { width: 100%; height: 100%; object-fit: cover; }
  .ttd-box { width: 245px; position: relative; }
  .ttd-imgs { position: relative; height: 68px; margin: 4px 0; }
  .ttd-sig { max-height: 64px; max-width: 165px; position: relative; z-index: 2; }
  .ttd-stamp { max-height: 68px; max-width: 80px; position: absolute; left: -18px; top: 0; opacity: 0.8; z-index: 1; }
</style>
</head>
<body>
  <div class="kop">
    ${ctx.assets.kemenagLogo ? `<img src="${ctx.assets.kemenagLogo.dataUri}" class="kop-logo" alt="Logo Kemenag" />` : `<div class="kop-logo" style="border:1px dashed #999;display:flex;align-items:center;justify-content:center;font-size:8pt;">LOGO</div>`}
    <div class="kop-text">
      <div class="kop-l1">KEMENTERIAN AGAMA REPUBLIK INDONESIA</div>
      <div class="kop-l2">${escapeHtml(ctx.kop.barisKankemenag)}</div>
      <div class="kop-l3">${escapeHtml(ctx.kop.namaMadrasahResmi)}</div>
      <div class="kop-l4">${escapeHtml(ctx.kop.alamatKop)}<br/>Telepon ${escapeHtml(ctx.kop.teleponKop)} &nbsp;|&nbsp; Laman: ${escapeHtml(ctx.kop.websiteKop)}</div>
    </div>
  </div>

  <div class="title-block">
    <div class="title">SURAT KETERANGAN PINDAH SEKOLAH</div>
    <div class="nomor">Nomor : ${escapeHtml(ctx.nomorSurat)}</div>
  </div>

  <p>Yang bertanda tangan di bawah ini, Kepala ${escapeHtml(ctx.kop.namaMadrasahResmi)} menerangkan dengan sebenarnya bahwa peserta didik tersebut di bawah ini:</p>

  <table class="data">
    <tr><td class="lbl">Nama Lengkap</td><td class="col">:</td><td><strong>${escapeHtml(ctx.student.fullName || "-")}</strong></td></tr>
    <tr><td class="lbl">NIS / NISN</td><td class="col">:</td><td>${escapeHtml(ctx.student.nis || "-")} / ${escapeHtml(ctx.student.nisn || "-")}</td></tr>
    <tr><td class="lbl">Tempat, Tanggal Lahir</td><td class="col">:</td><td>${escapeHtml(ttl)}</td></tr>
    <tr><td class="lbl">Jenis Kelamin</td><td class="col">:</td><td>${escapeHtml(ctx.student.gender || "-")}</td></tr>
    <tr><td class="lbl">Kelas / Tingkat Terakhir</td><td class="col">:</td><td>${escapeHtml(kelasLast)}</td></tr>
    <tr><td class="lbl">Tahun Ajaran</td><td class="col">:</td><td>${escapeHtml(ctx.tahunAjaran)}</td></tr>
    <tr><td class="lbl">Nama Orang Tua / Wali</td><td class="col">:</td><td>${escapeHtml(ctx.parentName)}</td></tr>
    ${ctx.record.emisMutationCode ? `<tr><td class="lbl">Kode Dokumen EMIS</td><td class="col">:</td><td>${escapeHtml(ctx.record.emisMutationCode)}</td></tr>` : ""}
  </table>

  <p>Terhitung mulai tanggal <strong>${escapeHtml(ctx.tanggalEfektifIndo)}</strong> yang bersangkutan telah mengajukan permohonan pindah/mutasi peserta didik dari ${escapeHtml(ctx.kop.namaMadrasahResmi)} menuju satuan pendidikan berikut:</p>

  <table class="data">
    <tr><td class="lbl">Sekolah / Madrasah Tujuan</td><td class="col">:</td><td><strong>${escapeHtml(ctx.record.toSchool || "-")}</strong></td></tr>
    ${ctx.record.destinationAddress ? `<tr><td class="lbl">Alamat Tujuan</td><td class="col">:</td><td>${escapeHtml(ctx.record.destinationAddress)}</td></tr>` : ""}
    ${ctx.record.destinationNpsn ? `<tr><td class="lbl">NPSN / NSM Tujuan</td><td class="col">:</td><td>${escapeHtml(ctx.record.destinationNpsn)}</td></tr>` : ""}
    <tr><td class="lbl">Alasan Pindah</td><td class="col">:</td><td>${escapeHtml(ctx.record.reason || "Permintaan Orang Tua / Wali")}</td></tr>
  </table>

  <p>Demikian surat keterangan pindah ini dibuat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya dan menjadi syarat proses mutasi peserta didik pada sistem pendataan terkait.</p>

  <div class="ttd-wrap">
    <div style="margin-left: 18px;">
      <div class="foto-box">
        ${ctx.assets.studentPhoto ? `<img src="${ctx.assets.studentPhoto.dataUri}" alt="Pas Foto Siswa" />` : `Pas Foto<br/>3 x 4 cm`}
      </div>
    </div>
    <div class="ttd-box">
      <div>${escapeHtml(ctx.kotaTanggal)}</div>
      <div>Kepala Madrasah,</div>
      <div class="ttd-imgs">
        ${ctx.assets.schoolStamp ? `<img src="${ctx.assets.schoolStamp.dataUri}" class="ttd-stamp" alt="Stempel" />` : ""}
        ${ctx.assets.headmasterSig ? `<img src="${ctx.assets.headmasterSig.dataUri}" class="ttd-sig" alt="Tanda Tangan" />` : ""}
      </div>
      <div><strong>${escapeHtml(ctx.kamad.nama)}</strong></div>
      <div>NIP. ${escapeHtml(ctx.kamad.nip)}</div>
    </div>
  </div>
</body>
</html>`;
}

async function buildSuratPindahDocxBuffer(ctx: SuratPindahContextData): Promise<Buffer> {
  const birthDateFmt = ctx.student.birthDate ? formatTanggalIndo(String(ctx.student.birthDate).slice(0, 10), false) : "-";
  const ttl = ctx.student.birthPlace ? `${ctx.student.birthPlace}, ${birthDateFmt}` : birthDateFmt;
  const kelasLast = ctx.record.fromClass || ctx.student.className || "-";

  const noBorder = {
    top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  };

  const makeKvRow = (label: string, value: string, bold = false) =>
    new TableRow({
      children: [
        new TableCell({
          width: { size: 32, type: WidthType.PERCENTAGE },
          borders: noBorder,
          children: [new Paragraph({ children: [new TextRun({ text: label, font: "Arial", size: 22 })] })],
        }),
        new TableCell({
          width: { size: 4, type: WidthType.PERCENTAGE },
          borders: noBorder,
          children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: ":", font: "Arial", size: 22 })] })],
        }),
        new TableCell({
          width: { size: 64, type: WidthType.PERCENTAGE },
          borders: noBorder,
          children: [new Paragraph({ children: [new TextRun({ text: value || "-", bold, font: "Arial", size: 22 })] })],
        }),
      ],
    });

  const kopLogoCell = new TableCell({
    width: { size: 15, type: WidthType.PERCENTAGE },
    borders: { ...noBorder, bottom: { style: BorderStyle.DOUBLE, size: 12, color: "000000" } },
    children: [
      ctx.assets.kemenagLogo && (ctx.assets.kemenagLogo.ext === "png" || ctx.assets.kemenagLogo.ext === "jpg")
        ? new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new ImageRun({
                data: ctx.assets.kemenagLogo.buffer,
                transformation: { width: 64, height: 64 },
                type: ctx.assets.kemenagLogo.ext,
              }),
            ],
          })
        : new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "LOGO", size: 16, font: "Arial" })] }),
    ],
  });

  const kopTextCell = new TableCell({
    width: { size: 85, type: WidthType.PERCENTAGE },
    borders: { ...noBorder, bottom: { style: BorderStyle.DOUBLE, size: 12, color: "000000" } },
    children: [
      new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "KEMENTERIAN AGAMA REPUBLIK INDONESIA", bold: true, size: 26, font: "Arial" })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: ctx.kop.barisKankemenag, bold: true, size: 22, font: "Arial" })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: ctx.kop.namaMadrasahResmi, bold: true, size: 21, font: "Arial" })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: ctx.kop.alamatKop, size: 17, font: "Arial" })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 100 }, children: [new TextRun({ text: `Telepon ${ctx.kop.teleponKop} | Laman: ${ctx.kop.websiteKop}`, size: 17, font: "Arial" })] }),
    ],
  });

  const sigRuns: any[] = [];
  if (ctx.assets.headmasterSig && (ctx.assets.headmasterSig.ext === "png" || ctx.assets.headmasterSig.ext === "jpg")) {
    sigRuns.push(
      new ImageRun({
        data: ctx.assets.headmasterSig.buffer,
        transformation: { width: 120, height: 48 },
        type: ctx.assets.headmasterSig.ext,
      })
    );
  }

  const doc = new Document({
    sections: [
      {
        children: [
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [new TableRow({ children: [kopLogoCell, kopTextCell] })],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 240, after: 40 },
            children: [new TextRun({ text: "SURAT KETERANGAN PINDAH SEKOLAH", bold: true, underline: {}, size: 24, font: "Arial" })],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 220 },
            children: [new TextRun({ text: `Nomor : ${ctx.nomorSurat}`, size: 22, font: "Arial" })],
          }),
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            spacing: { after: 120 },
            children: [
              new TextRun({
                text: `Yang bertanda tangan di bawah ini, Kepala ${ctx.kop.namaMadrasahResmi} menerangkan dengan sebenarnya bahwa peserta didik tersebut di bawah ini:`,
                size: 22,
                font: "Arial",
              }),
            ],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              makeKvRow("Nama Lengkap", ctx.student.fullName || "-", true),
              makeKvRow("NIS / NISN", `${ctx.student.nis || "-"} / ${ctx.student.nisn || "-"}`),
              makeKvRow("Tempat, Tanggal Lahir", ttl),
              makeKvRow("Jenis Kelamin", ctx.student.gender || "-"),
              makeKvRow("Kelas / Tingkat Terakhir", kelasLast),
              makeKvRow("Tahun Ajaran", ctx.tahunAjaran),
              makeKvRow("Nama Orang Tua / Wali", ctx.parentName),
              ...(ctx.record.emisMutationCode ? [makeKvRow("Kode Dokumen EMIS", ctx.record.emisMutationCode)] : []),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            spacing: { before: 160, after: 120 },
            children: [
              new TextRun({
                text: `Terhitung mulai tanggal ${ctx.tanggalEfektifIndo} yang bersangkutan telah mengajukan permohonan pindah/mutasi peserta didik dari ${ctx.kop.namaMadrasahResmi} menuju satuan pendidikan berikut:`,
                size: 22,
                font: "Arial",
              }),
            ],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              makeKvRow("Sekolah / Madrasah Tujuan", ctx.record.toSchool || "-", true),
              ...(ctx.record.destinationAddress ? [makeKvRow("Alamat Tujuan", ctx.record.destinationAddress)] : []),
              ...(ctx.record.destinationNpsn ? [makeKvRow("NPSN / NSM Tujuan", ctx.record.destinationNpsn)] : []),
              makeKvRow("Alasan Pindah", ctx.record.reason || "Permintaan Orang Tua / Wali"),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            spacing: { before: 160, after: 320 },
            children: [
              new TextRun({
                text: "Demikian surat keterangan pindah ini dibuat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya dan menjadi syarat proses mutasi peserta didik pada sistem pendataan terkait.",
                size: 22,
                font: "Arial",
              }),
            ],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 52, type: WidthType.PERCENTAGE },
                    borders: noBorder,
                    children: [new Paragraph({ children: [] })],
                  }),
                  new TableCell({
                    width: { size: 48, type: WidthType.PERCENTAGE },
                    borders: noBorder,
                    children: [
                      new Paragraph({ children: [new TextRun({ text: ctx.kotaTanggal, size: 22, font: "Arial" })] }),
                      new Paragraph({ children: [new TextRun({ text: "Kepala Madrasah,", size: 22, font: "Arial" })] }),
                      new Paragraph({ spacing: { before: 80, after: 80 }, children: sigRuns }),
                      new Paragraph({ children: [new TextRun({ text: ctx.kamad.nama, bold: true, size: 22, font: "Arial" })] }),
                      new Paragraph({ children: [new TextRun({ text: `NIP. ${ctx.kamad.nip}`, size: 22, font: "Arial" })] }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      },
    ],
  });

  return Buffer.from(await Packer.toBuffer(doc));
}

export async function generateSuratPindahBuffer(params: {
  mutationId: string;
  format: "pdf" | "docx";
  actorUserId: string;
}): Promise<{ buffer: Buffer; mimeType: string; filename: string; nomorSurat: string }> {
  const ctx = await loadSuratPindahContext(params.mutationId, params.actorUserId);
  const safeStudent = sanitizeFilename(ctx.student.fullName || "Siswa", "Siswa");

  if (params.format === "docx") {
    const buffer = await buildSuratPindahDocxBuffer(ctx);
    return {
      buffer,
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      filename: `Surat_Keterangan_Pindah_${safeStudent}.docx`,
      nomorSurat: ctx.nomorSurat,
    };
  }

  const html = buildSuratPindahHtml(ctx);
  const buffer = await renderHtmlToPdfBuffer(html, {
    format: "A4",
    displayHeaderFooter: false,
    margin: { top: "18mm", bottom: "18mm", left: "22mm", right: "18mm" },
  });

  return {
    buffer,
    mimeType: "application/pdf",
    filename: `Surat_Keterangan_Pindah_${safeStudent}.pdf`,
    nomorSurat: ctx.nomorSurat,
  };
}
