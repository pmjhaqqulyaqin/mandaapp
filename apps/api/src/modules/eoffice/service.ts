import { db } from '../../db';
import {
  eofficeDisposisiLogs,
  eofficeKodeJabatans,
  eofficeSettings,
  employees,
  jenisSurats,
  masterKkas,
  suratKeluars,
  suratMasuks,
  user,
} from '../../db/schema';
import { ensureEofficePma12Tables, PMA_DEFAULT_KKAS, PMA_DEFAULT_KODE_JABATANS, PMA_DEFAULT_TEMPLATES } from '../../db/eofficeMigration';
import { eq, desc, asc, and, ne, inArray, notInArray, sql } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';
import ExcelJS from 'exceljs';
import fs from 'fs';
import path from 'path';

export interface EOfficeRequester {
  id: string;
  role: string;
  name?: string;
}

export const EOFFICE_TU_ADMIN_ROLES = ['admin', 'kepala_tu', 'pegawai_tu'];
export const EOFFICE_LEADERSHIP_ROLES = ['admin', 'kepala_madrasah', 'kepala_tu', 'pegawai_tu'];
export const EOFFICE_DISPOSISI_CREATOR_ROLES = ['admin', 'kepala_madrasah', 'kepala_tu'];

const ALLOWED_DERAJAT = new Set(['B', 'T', 'R', 'SR']);
const RESTRICTED_DERAJAT = new Set(['R', 'SR', 'T']);
const ALLOWED_MANDAT = new Set(['langsung', 'an', 'ub', 'plt', 'plh']);
const ALLOWED_SIFAT = new Set(['Biasa', 'Segera', 'Sangat Segera']);
const ALLOWED_SATUAN_LAMPIRAN = new Set(['lembar', 'dokumen', 'berkas', 'bundel']);

function normalizeDerajat(val?: string | null): string {
  const upper = (val || 'B').trim().toUpperCase();
  return ALLOWED_DERAJAT.has(upper) ? upper : 'B';
}

function normalizeMandat(val?: string | null): string {
  const lower = (val || 'langsung').trim().toLowerCase();
  return ALLOWED_MANDAT.has(lower) ? lower : 'langsung';
}

function normalizeSifat(val?: string | null): string {
  const trimmed = (val || 'Biasa').trim();
  return ALLOWED_SIFAT.has(trimmed) ? trimmed : 'Biasa';
}

function normalizeSatuanLampiran(val?: string | null): string {
  const lower = (val || 'lembar').trim().toLowerCase();
  return ALLOWED_SATUAN_LAMPIRAN.has(lower) ? lower : 'lembar';
}

function isLeadershipOrTu(role?: string): boolean {
  return Boolean(role && EOFFICE_LEADERSHIP_ROLES.includes(role));
}

function isTuAdmin(role?: string): boolean {
  return Boolean(role && EOFFICE_TU_ADMIN_ROLES.includes(role));
}

function isRestrictedDegree(derajat?: string | null): boolean {
  return Boolean(derajat && RESTRICTED_DERAJAT.has(derajat.trim().toUpperCase()));
}

function safeDeleteLocalUpload(fileUrl?: string | null) {
  if (!fileUrl || !fileUrl.startsWith('/uploads/eoffice_')) return;
  try {
    const filename = path.basename(fileUrl);
    if (!filename.startsWith('eoffice_')) return;
    const uploadsDir = path.resolve(process.cwd(), 'uploads');
    const targetPath = path.resolve(uploadsDir, filename);
    if (!targetPath.startsWith(uploadsDir + path.sep)) return;
    if (fs.existsSync(targetPath)) {
      fs.unlinkSync(targetPath);
    }
  } catch {
    // non-fatal cleanup error
  }
}

export function formatUrutNumber(
  nomorUrut: number,
  kodeJenis: string,
  digitUrutMode: string | null | undefined,
  globalUseLeadingZero: boolean,
  globalLength: number
): string {
  const mode = digitUrutMode || 'global_setting';
  if (mode === 'pma_natural') return String(nomorUrut);
  if (mode === 'pad_2') return String(nomorUrut).padStart(2, '0');
  if (mode === 'pad_3') return String(nomorUrut).padStart(3, '0');

  if (kodeJenis.toUpperCase() === 'SK') {
    return String(nomorUrut);
  }
  if (globalUseLeadingZero) {
    return String(nomorUrut).padStart(Math.max(2, Math.min(6, globalLength || 3)), '0');
  }
  return String(nomorUrut);
}

export function buildFormattedNomorSurat(params: {
  jenisSurat: {
    kodeJenis: string;
    kodeNaskah?: string | null;
    formatPenomoran: string;
    butuhKka?: boolean | null;
    butuhDerajat?: boolean | null;
    butuhMandat?: boolean | null;
    digitUrutMode?: string | null;
    kodeKkaDefault?: string | null;
  };
  nomorUrut: number;
  tahun: string;
  bulan: string;
  kodeSatker: string;
  mandatJenis?: string | null;
  kodeJabatanMandat?: string | null;
  kkaKode?: string | null;
  derajatKode?: string | null;
  useLeadingZero: boolean;
  leadingZeroLength: number;
}): {
  nomorLengkap: string;
  effectiveKodeSatker: string;
  effectiveMandat: string;
  effectiveDerajat: string;
  effectiveKka: string;
} {
  const { jenisSurat, nomorUrut, tahun, bulan, useLeadingZero, leadingZeroLength } = params;
  const effectiveMandat = normalizeMandat(params.mandatJenis);
  const baseSatker = (params.kodeSatker || 'MA.18.07').trim();
  const mandatJab = (params.kodeJabatanMandat || '').trim();

  let effectiveKodeSatker = baseSatker;
  if (jenisSurat.butuhMandat !== false && mandatJab) {
    if (effectiveMandat === 'an' || effectiveMandat === 'ub') {
      effectiveKodeSatker = mandatJab === baseSatker ? baseSatker : `${baseSatker}/${mandatJab}`;
    } else if (effectiveMandat === 'plt' || effectiveMandat === 'plh') {
      effectiveKodeSatker = mandatJab;
    }
  }

  const effectiveDerajat = jenisSurat.butuhDerajat ? normalizeDerajat(params.derajatKode) : '';
  const effectiveKka = jenisSurat.butuhKka
    ? (params.kkaKode || jenisSurat.kodeKkaDefault || '').trim()
    : (params.kkaKode || '').trim();

  if (jenisSurat.butuhKka && jenisSurat.formatPenomoran.includes('{{kka_kode}}') && !effectiveKka) {
    throw new Error('Kode Klasifikasi Arsip (KKA) wajib dipilih untuk jenis surat ini.');
  }

  const kodeNaskah = (jenisSurat.kodeNaskah || jenisSurat.kodeJenis || '').trim();
  const urutStr = formatUrutNumber(
    nomorUrut,
    jenisSurat.kodeJenis,
    jenisSurat.digitUrutMode,
    useLeadingZero,
    leadingZeroLength
  );

  let out = jenisSurat.formatPenomoran;
  out = out.replaceAll('{{nomor_urut}}', urutStr);
  out = out.replaceAll('{{tahun}}', tahun);
  out = out.replaceAll('{{bulan}}', bulan);
  out = out.replaceAll('{{kode_satker}}', effectiveKodeSatker);
  out = out.replaceAll('{{kode_jabatan}}', effectiveKodeSatker);
  out = out.replaceAll('{{kode_jabatan_mandat}}', mandatJab || baseSatker);
  out = out.replaceAll('{{kode_naskah}}', kodeNaskah);
  out = out.replaceAll('{{kka_kode}}', effectiveKka);
  out = out.replaceAll('{{derajat}}', effectiveDerajat);

  // Clean up accidental double/leading/trailing slashes if optional tokens were empty
  out = out.replace(/\/{2,}/g, '/').replace(/^\/+|\/+$/g, '').trim();

  return {
    nomorLengkap: out,
    effectiveKodeSatker: baseSatker,
    effectiveMandat,
    effectiveDerajat: effectiveDerajat || 'B',
    effectiveKka,
  };
}

export class EOfficeService {
  // --- Settings & Kode Jabatan ---
  static async getSettings() {
    const rows = await db.select().from(eofficeSettings).limit(1);
    if (rows.length > 0) return rows[0];
    await ensureEofficePma12Tables();
    const after = await db.select().from(eofficeSettings).limit(1);
    return after[0];
  }

  static async updateSettings(userId: string, data: any) {
    const current = await this.getSettings();
    const [updated] = await db
      .update(eofficeSettings)
      .set({
        kodeJabatanDefault: data.kodeJabatanDefault !== undefined ? String(data.kodeJabatanDefault).trim() || 'MA.18.07' : current.kodeJabatanDefault,
        barisKankemenag: data.barisKankemenag !== undefined ? String(data.barisKankemenag).trim() : current.barisKankemenag,
        namaMadrasahResmi: data.namaMadrasahResmi !== undefined ? String(data.namaMadrasahResmi).trim() : current.namaMadrasahResmi,
        alamatKop: data.alamatKop !== undefined ? String(data.alamatKop).trim() : current.alamatKop,
        teleponKop: data.teleponKop !== undefined ? String(data.teleponKop).trim() : current.teleponKop,
        websiteKop: data.websiteKop !== undefined ? String(data.websiteKop).trim() : current.websiteKop,
        namaKamadTanpaGelar: data.namaKamadTanpaGelar !== undefined ? (String(data.namaKamadTanpaGelar).trim() || null) : current.namaKamadTanpaGelar,
        nipKamad: data.nipKamad !== undefined ? (String(data.nipKamad).trim() || null) : current.nipKamad,
        namaKaurTuTanpaGelar: data.namaKaurTuTanpaGelar !== undefined ? (String(data.namaKaurTuTanpaGelar).trim() || null) : current.namaKaurTuTanpaGelar,
        nipKaurTu: data.nipKaurTu !== undefined ? (String(data.nipKaurTu).trim() || null) : current.nipKaurTu,
        useLeadingZero: data.useLeadingZero !== undefined ? Boolean(data.useLeadingZero) : current.useLeadingZero,
        leadingZeroLength: data.leadingZeroLength !== undefined ? Math.max(2, Math.min(6, Number(data.leadingZeroLength) || 3)) : current.leadingZeroLength,
        kkaKesiswaanDefault: data.kkaKesiswaanDefault !== undefined ? (String(data.kkaKesiswaanDefault).trim() || 'KS.05') : current.kkaKesiswaanDefault,
        updatedBy: userId,
        updatedAt: new Date(),
      })
      .where(eq(eofficeSettings.id, current.id))
      .returning();

    if (data.kodeJabatanDefault) {
      const targetKode = String(data.kodeJabatanDefault).trim();
      const existingKj = await db.select().from(eofficeKodeJabatans).where(eq(eofficeKodeJabatans.kode, targetKode)).limit(1);
      if (existingKj.length > 0) {
        await db.update(eofficeKodeJabatans).set({ isDefault: false });
        await db.update(eofficeKodeJabatans).set({ isDefault: true, aktif: true }).where(eq(eofficeKodeJabatans.id, existingKj[0].id));
      }
    }

    return updated;
  }

  static async listKodeJabatans() {
    return await db
      .select()
      .from(eofficeKodeJabatans)
      .orderBy(desc(eofficeKodeJabatans.isDefault), asc(eofficeKodeJabatans.urutan), asc(eofficeKodeJabatans.kode));
  }

  static async createKodeJabatan(data: any) {
    const kode = String(data.kode || '').trim();
    const namaJabatan = String(data.namaJabatan || '').trim();
    const jabatanTampil = String(data.jabatanTampil || namaJabatan).trim();
    if (!kode || !namaJabatan) {
      throw new Error('Kode dan nama jabatan wajib diisi.');
    }

    return await db.transaction(async (tx) => {
      if (data.isDefault) {
        await tx.update(eofficeKodeJabatans).set({ isDefault: false });
        const settingsRows = await tx.select().from(eofficeSettings).limit(1);
        if (settingsRows.length > 0) {
          await tx.update(eofficeSettings).set({ kodeJabatanDefault: kode, updatedAt: new Date() }).where(eq(eofficeSettings.id, settingsRows[0].id));
        }
      }
      if (data.isMandatDefault) {
        await tx.update(eofficeKodeJabatans).set({ isMandatDefault: false });
      }
      const [inserted] = await tx
        .insert(eofficeKodeJabatans)
        .values({
          id: uuidv4(),
          kode,
          namaJabatan,
          jabatanTampil,
          isMandatDefault: Boolean(data.isMandatDefault),
          isDefault: Boolean(data.isDefault),
          aktif: data.aktif !== undefined ? Boolean(data.aktif) : true,
          urutan: Number(data.urutan) || 10,
        })
        .returning();
      return inserted;
    });
  }

  static async updateKodeJabatan(id: string, data: any) {
    return await db.transaction(async (tx) => {
      const [existing] = await tx.select().from(eofficeKodeJabatans).where(eq(eofficeKodeJabatans.id, id)).limit(1);
      if (!existing) throw new Error('Kode jabatan tidak ditemukan.');

      const nextKode = data.kode !== undefined ? String(data.kode).trim() : existing.kode;
      if (data.isDefault) {
        await tx.update(eofficeKodeJabatans).set({ isDefault: false });
        const settingsRows = await tx.select().from(eofficeSettings).limit(1);
        if (settingsRows.length > 0) {
          await tx.update(eofficeSettings).set({ kodeJabatanDefault: nextKode, updatedAt: new Date() }).where(eq(eofficeSettings.id, settingsRows[0].id));
        }
      }
      if (data.isMandatDefault) {
        await tx.update(eofficeKodeJabatans).set({ isMandatDefault: false });
      }

      const [updated] = await tx
        .update(eofficeKodeJabatans)
        .set({
          kode: nextKode,
          namaJabatan: data.namaJabatan !== undefined ? String(data.namaJabatan).trim() : existing.namaJabatan,
          jabatanTampil: data.jabatanTampil !== undefined ? String(data.jabatanTampil).trim() : existing.jabatanTampil,
          isMandatDefault: data.isMandatDefault !== undefined ? Boolean(data.isMandatDefault) : existing.isMandatDefault,
          isDefault: data.isDefault !== undefined ? Boolean(data.isDefault) : existing.isDefault,
          aktif: data.aktif !== undefined ? Boolean(data.aktif) : existing.aktif,
          urutan: data.urutan !== undefined ? Number(data.urutan) : existing.urutan,
        })
        .where(eq(eofficeKodeJabatans.id, id))
        .returning();
      return updated;
    });
  }

  static async deleteKodeJabatan(id: string) {
    const all = await db.select().from(eofficeKodeJabatans);
    if (all.length <= 1) {
      throw new Error('Minimal satu kode jabatan harus tetap tersedia.');
    }
    const target = all.find((x) => x.id === id);
    if (!target) throw new Error('Kode jabatan tidak ditemukan.');
    if (target.isDefault) {
      throw new Error('Kode jabatan utama default tidak boleh dihapus sebelum memilih pengganti.');
    }
    await db.delete(eofficeKodeJabatans).where(eq(eofficeKodeJabatans.id, id));
    return { success: true };
  }

  // --- Jenis Surat Templates ---
  static async getAllJenisSurat() {
    return await db.select().from(jenisSurats).orderBy(asc(jenisSurats.kategoriPma), asc(jenisSurats.namaJenis));
  }

  static async createJenisSurat(data: any) {
    if (!data.namaJenis || !data.kodeJenis || !data.formatPenomoran) {
      throw new Error('Nama jenis, kode jenis, dan format penomoran wajib diisi.');
    }
    const [created] = await db
      .insert(jenisSurats)
      .values({
        id: uuidv4(),
        namaJenis: String(data.namaJenis).trim(),
        kodeJenis: String(data.kodeJenis).trim(),
        kategoriPma: data.kategoriPma || 'korespondensi_eksternal',
        kodeNaskah: (data.kodeNaskah || data.kodeJenis || '').trim(),
        formatPenomoran: String(data.formatPenomoran).trim(),
        butuhKka: data.butuhKka !== undefined ? Boolean(data.butuhKka) : true,
        butuhDerajat: data.butuhDerajat !== undefined ? Boolean(data.butuhDerajat) : false,
        butuhMandat: data.butuhMandat !== undefined ? Boolean(data.butuhMandat) : true,
        digitUrutMode: data.digitUrutMode || 'global_setting',
        kodeKkaDefault: data.kodeKkaDefault ? String(data.kodeKkaDefault).trim() : null,
        keterangan: data.keterangan ? String(data.keterangan).trim() : null,
        aktif: data.aktif !== undefined ? Boolean(data.aktif) : true,
      })
      .returning();
    return created;
  }

  static async updateJenisSurat(id: string, data: any) {
    const [existing] = await db.select().from(jenisSurats).where(eq(jenisSurats.id, id)).limit(1);
    if (!existing) throw new Error('Jenis surat tidak ditemukan.');
    const [updated] = await db
      .update(jenisSurats)
      .set({
        namaJenis: data.namaJenis !== undefined ? String(data.namaJenis).trim() : existing.namaJenis,
        kodeJenis: data.kodeJenis !== undefined ? String(data.kodeJenis).trim() : existing.kodeJenis,
        kategoriPma: data.kategoriPma !== undefined ? data.kategoriPma : existing.kategoriPma,
        kodeNaskah: data.kodeNaskah !== undefined ? String(data.kodeNaskah).trim() : existing.kodeNaskah,
        formatPenomoran: data.formatPenomoran !== undefined ? String(data.formatPenomoran).trim() : existing.formatPenomoran,
        butuhKka: data.butuhKka !== undefined ? Boolean(data.butuhKka) : existing.butuhKka,
        butuhDerajat: data.butuhDerajat !== undefined ? Boolean(data.butuhDerajat) : existing.butuhDerajat,
        butuhMandat: data.butuhMandat !== undefined ? Boolean(data.butuhMandat) : existing.butuhMandat,
        digitUrutMode: data.digitUrutMode !== undefined ? data.digitUrutMode : existing.digitUrutMode,
        kodeKkaDefault: data.kodeKkaDefault !== undefined ? (data.kodeKkaDefault ? String(data.kodeKkaDefault).trim() : null) : existing.kodeKkaDefault,
        keterangan: data.keterangan !== undefined ? (data.keterangan ? String(data.keterangan).trim() : null) : existing.keterangan,
        aktif: data.aktif !== undefined ? Boolean(data.aktif) : existing.aktif,
        updatedAt: new Date(),
      })
      .where(eq(jenisSurats.id, id))
      .returning();
    return updated;
  }

  static async deleteJenisSurat(id: string) {
    const used = await db.select({ id: suratKeluars.id }).from(suratKeluars).where(eq(suratKeluars.jenisSuratId, id)).limit(1);
    if (used.length > 0) {
      throw new Error('Jenis surat ini sudah memiliki riwayat penomoran. Nonaktifkan saja agar arsip historis tetap aman.');
    }
    return await db.delete(jenisSurats).where(eq(jenisSurats.id, id));
  }

  static async seedTemplates() {
    await ensureEofficePma12Tables();
    // Apply missing PMA preset templates idempotently
    const existingRows = await db.select().from(jenisSurats);
    const existingCodes = new Set(existingRows.map((r) => (r.kodeJenis || '').toUpperCase()));
    let added = 0;

    for (const tpl of PMA_DEFAULT_TEMPLATES) {
      if (!existingCodes.has(tpl.kodeJenis.toUpperCase())) {
        await db.insert(jenisSurats).values({ id: uuidv4(), ...tpl, aktif: true });
        added++;
      } else {
        const current = existingRows.find((r) => (r.kodeJenis || '').toUpperCase() === tpl.kodeJenis.toUpperCase());
        if (current && current.formatPenomoran === '{{derajat}}-{{nomor_urut}}/{{kode_satker}}/{{kka_kode}}/{{bulan}}/{{tahun}}') {
          await db
            .update(jenisSurats)
            .set({
              formatPenomoran: tpl.formatPenomoran,
              kategoriPma: tpl.kategoriPma,
              kodeNaskah: tpl.kodeNaskah,
              butuhMandat: tpl.butuhMandat,
              updatedAt: new Date(),
            })
            .where(eq(jenisSurats.id, current.id));
        }
      }
    }

    for (const kj of PMA_DEFAULT_KODE_JABATANS) {
      await db.insert(eofficeKodeJabatans).values({ id: uuidv4(), ...kj }).onConflictDoNothing({ target: eofficeKodeJabatans.kode });
    }

    for (const kka of PMA_DEFAULT_KKAS) {
      const ex = await db.select().from(masterKkas).where(eq(masterKkas.kode, kka.kode)).limit(1);
      if (ex.length === 0) {
        await db.insert(masterKkas).values({ id: uuidv4(), ...kka, aktif: true });
      }
    }

    return { success: true, addedTemplates: added };
  }

  // --- Surat Keluar Query & Sequencing ---
  static async geSuratKeluarList(requester?: EOfficeRequester) {
    const list = await db
      .select({
        surat: suratKeluars,
        jenis: jenisSurats,
        pengambilId: user.id,
        pengambilName: user.name,
        pengambilRole: user.role,
      })
      .from(suratKeluars)
      .leftJoin(jenisSurats, eq(suratKeluars.jenisSuratId, jenisSurats.id))
      .leftJoin(user, eq(suratKeluars.userIdPengambil, user.id))
      .orderBy(desc(suratKeluars.tahun), desc(suratKeluars.nomorUrut));

    const canSeeAllRestricted = !requester || isLeadershipOrTu(requester.role);

    return list
      .filter((item) => {
        if (canSeeAllRestricted) return true;
        if (!isRestrictedDegree(item.surat.derajatKode)) return true;
        return Boolean(requester?.id && item.surat.userIdPengambil === requester.id);
      })
      .map((item) => ({
        ...item.surat,
        jenis_surats: item.jenis,
        pengambil: item.pengambilId
          ? {
              id: item.pengambilId,
              name: item.pengambilName,
              role: item.pengambilRole,
            }
          : null,
      }));
  }

  private static async computeNextUrut(tx: any, jenisSurat: { id: string; kodeJenis: string }, tahunSekarang: string): Promise<number> {
    const isSk = (jenisSurat.kodeJenis || '').toUpperCase() === 'SK';
    if (isSk) {
      const skTypes = await tx
        .select({ id: jenisSurats.id })
        .from(jenisSurats)
        .where(sql`UPPER(${jenisSurats.kodeJenis}) = 'SK'`);
      const skIds = skTypes.map((r: any) => r.id);
      const lastSk = await tx
        .select({ nomorUrut: suratKeluars.nomorUrut })
        .from(suratKeluars)
        .where(and(eq(suratKeluars.tahun, tahunSekarang), inArray(suratKeluars.jenisSuratId, skIds.length ? skIds : [jenisSurat.id])))
        .orderBy(desc(suratKeluars.nomorUrut))
        .limit(1);
      return (lastSk[0]?.nomorUrut || 0) + 1;
    }

    // 1 Main yearly series for all non-SK letters (PMA 12/2026 preference: SK isolated, main unified)
    const skTypes = await tx
      .select({ id: jenisSurats.id })
      .from(jenisSurats)
      .where(sql`UPPER(${jenisSurats.kodeJenis}) = 'SK'`);
    const skIds = skTypes.map((r: any) => r.id);

    const lastMain = await tx
      .select({ nomorUrut: suratKeluars.nomorUrut })
      .from(suratKeluars)
      .where(
        skIds.length > 0
          ? and(eq(suratKeluars.tahun, tahunSekarang), notInArray(suratKeluars.jenisSuratId, skIds))
          : eq(suratKeluars.tahun, tahunSekarang)
      )
      .orderBy(desc(suratKeluars.nomorUrut))
      .limit(1);

    return (lastMain[0]?.nomorUrut || 0) + 1;
  }

  static async previewNextNomor(params: {
    jenisSuratId: string;
    derajatKode?: string;
    kodeSatker?: string;
    mandatJenis?: string;
    kodeJabatanMandat?: string;
    kkaKode?: string;
  }) {
    const tahunSekarang = new Date().getFullYear().toString();
    const bulanSekarang = (new Date().getMonth() + 1).toString().padStart(2, '0');
    const settings = await this.getSettings();
    const jenisRows = await db.select().from(jenisSurats).where(eq(jenisSurats.id, params.jenisSuratId)).limit(1);
    if (!jenisRows.length) throw new Error('Jenis surat tidak ditemukan');
    const jenisSurat = jenisRows[0];

    const nextUrut = await this.computeNextUrut(db, jenisSurat, tahunSekarang);
    const built = buildFormattedNomorSurat({
      jenisSurat,
      nomorUrut: nextUrut,
      tahun: tahunSekarang,
      bulan: bulanSekarang,
      kodeSatker: params.kodeSatker || settings?.kodeJabatanDefault || 'MA.18.07',
      mandatJenis: params.mandatJenis,
      kodeJabatanMandat: params.kodeJabatanMandat,
      kkaKode: params.kkaKode,
      derajatKode: params.derajatKode,
      useLeadingZero: Boolean(settings?.useLeadingZero),
      leadingZeroLength: settings?.leadingZeroLength || 3,
    });

    return {
      nextUrut,
      previewNomor: built.nomorLengkap,
      seri: (jenisSurat.kodeJenis || '').toUpperCase() === 'SK' ? 'Khusus SK' : 'Agenda Utama',
      tahun: tahunSekarang,
      bulan: bulanSekarang,
    };
  }

  static async generateNomor(data: {
    jenisSuratId: string;
    derajatKode?: string;
    kodeSatker?: string;
    mandatJenis?: string;
    kodeJabatanMandat?: string;
    kkaKode?: string;
    perihal: string;
    tujuan?: string;
    sifat?: string;
    jumlahLampiran?: number;
    satuanLampiran?: string;
    nomorSalinan?: string;
    keteranganAkses?: string;
    userId: string;
  }) {
    if (!data.perihal || !String(data.perihal).trim()) {
      throw new Error('Perihal surat wajib diisi.');
    }

    const tahunSekarang = new Date().getFullYear().toString();
    const bulanSekarang = (new Date().getMonth() + 1).toString().padStart(2, '0');
    const settings = await this.getSettings();

    return await db.transaction(async (tx) => {
      const jenisRows = await tx.select().from(jenisSurats).where(eq(jenisSurats.id, data.jenisSuratId)).limit(1);
      if (!jenisRows.length) throw new Error('Jenis Surat tidak ditemukan');
      const jenisSurat = jenisRows[0];

      const isSk = (jenisSurat.kodeJenis || '').toUpperCase() === 'SK';
      const lockKey = isSk ? `eoffice_keluar_sk_${tahunSekarang}` : `eoffice_keluar_main_${tahunSekarang}`;
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`);

      const nextUrut = await this.computeNextUrut(tx, jenisSurat, tahunSekarang);
      const built = buildFormattedNomorSurat({
        jenisSurat,
        nomorUrut: nextUrut,
        tahun: tahunSekarang,
        bulan: bulanSekarang,
        kodeSatker: data.kodeSatker || settings?.kodeJabatanDefault || 'MA.18.07',
        mandatJenis: data.mandatJenis,
        kodeJabatanMandat: data.kodeJabatanMandat,
        kkaKode: data.kkaKode,
        derajatKode: data.derajatKode,
        useLeadingZero: Boolean(settings?.useLeadingZero),
        leadingZeroLength: settings?.leadingZeroLength || 3,
      });

      let nomorSalinanClean = data.nomorSalinan ? String(data.nomorSalinan).trim() : null;
      if ((built.effectiveDerajat === 'R' || built.effectiveDerajat === 'SR') && !nomorSalinanClean) {
        nomorSalinanClean = 'SALINAN';
      }

      const result = await tx
        .insert(suratKeluars)
        .values({
          id: uuidv4(),
          jenisSuratId: jenisSurat.id,
          nomorUrut: nextUrut,
          nomorLengkap: built.nomorLengkap,
          derajatKode: jenisSurat.butuhDerajat ? built.effectiveDerajat : 'B',
          kodeSatker: built.effectiveKodeSatker,
          mandatJenis: built.effectiveMandat,
          kodeJabatanMandat: data.kodeJabatanMandat ? String(data.kodeJabatanMandat).trim() : null,
          kkaKode: built.effectiveKka || null,
          bulan: bulanSekarang,
          tahun: tahunSekarang,
          perihal: String(data.perihal).trim(),
          tujuan: data.tujuan ? String(data.tujuan).trim() : null,
          sifat: normalizeSifat(data.sifat),
          jumlahLampiran: Math.max(0, Number(data.jumlahLampiran) || 0),
          satuanLampiran: normalizeSatuanLampiran(data.satuanLampiran),
          nomorSalinan: nomorSalinanClean,
          keteranganAkses: data.keteranganAkses ? String(data.keteranganAkses).trim() : null,
          parafLogsJson: [],
          userIdPengambil: data.userId,
          updatedAt: new Date(),
        })
        .returning();

      return result[0];
    });
  }

  static async getAgendaSummary(requester?: EOfficeRequester) {
    const tahunSekarang = new Date().getFullYear().toString();
    const keluarVisible = await this.geSuratKeluarList(requester);
    const masukVisible = await this.getSuratMasukList(requester);

    const keluarTahunIni = keluarVisible.filter((s) => s.tahun === tahunSekarang);
    const masukTahunIni = masukVisible.filter((s) => s.tahun === tahunSekarang);

    const skList = keluarTahunIni.filter((s) => (s.jenis_surats?.kodeJenis || '').toUpperCase() === 'SK');
    const mainList = keluarTahunIni.filter((s) => (s.jenis_surats?.kodeJenis || '').toUpperCase() !== 'SK');

    const lastMainSurat = mainList[0] || keluarVisible.find((s) => (s.jenis_surats?.kodeJenis || '').toUpperCase() !== 'SK') || null;
    const lastSkSurat = skList[0] || keluarVisible.find((s) => (s.jenis_surats?.kodeJenis || '').toUpperCase() === 'SK') || null;

    return {
      tahunAktif: tahunSekarang,
      lastMainSurat: lastMainSurat
        ? { id: lastMainSurat.id, nomorLengkap: lastMainSurat.nomorLengkap, nomorUrut: lastMainSurat.nomorUrut, perihal: lastMainSurat.perihal }
        : null,
      lastSkSurat: lastSkSurat
        ? { id: lastSkSurat.id, nomorLengkap: lastSkSurat.nomorLengkap, nomorUrut: lastSkSurat.nomorUrut, perihal: lastSkSurat.perihal }
        : null,
      totalKeluarTahunIni: keluarTahunIni.length,
      totalMasukTahunIni: masukTahunIni.length,
      belumDisposisiCount: masukVisible.filter((m) => !m.statusDisposisi || m.statusDisposisi === 'menunggu').length,
      dalamProsesCount: masukVisible.filter((m) => m.statusDisposisi === 'didisposisikan' || m.statusDisposisi === 'diproses').length,
      selesaiDisposisiCount: masukVisible.filter((m) => m.statusDisposisi === 'selesai').length,
    };
  }

  // --- Surat Masuk & Disposisi Digital ---
  static async getSuratMasukList(requester?: EOfficeRequester) {
    const rows = await db
      .select({
        masuk: suratMasuks,
        penerimaId: user.id,
        penerimaName: user.name,
        penerimaRole: user.role,
      })
      .from(suratMasuks)
      .leftJoin(user, eq(suratMasuks.userIdPenerima, user.id))
      .orderBy(desc(suratMasuks.tahun), desc(suratMasuks.nomorUrut));

    const logs = await db
      .select({
        log: eofficeDisposisiLogs,
        dariName: user.name,
      })
      .from(eofficeDisposisiLogs)
      .leftJoin(user, eq(eofficeDisposisiLogs.dariUserId, user.id))
      .orderBy(desc(eofficeDisposisiLogs.createdAt));

    const logsByMasuk = new Map<string, any[]>();
    for (const item of logs) {
      const list = logsByMasuk.get(item.log.suratMasukId) || [];
      list.push({
        ...item.log,
        dariName: item.dariName || item.log.dariJabatan,
      });
      logsByMasuk.set(item.log.suratMasukId, list);
    }

    const canSeeAllRestricted = !requester || isLeadershipOrTu(requester.role);

    return rows
      .filter((row) => {
        if (canSeeAllRestricted) return true;
        if (!isRestrictedDegree(row.masuk.derajat)) return true;
        if (requester?.id && row.masuk.userIdPenerima === requester.id) return true;
        const rowLogs = logsByMasuk.get(row.masuk.id) || [];
        return Boolean(
          requester?.id &&
            rowLogs.some((l) => Array.isArray(l.kepadaUserIds) && l.kepadaUserIds.includes(requester.id))
        );
      })
      .map((row) => ({
        ...row.masuk,
        penerima: row.penerimaId
          ? { id: row.penerimaId, name: row.penerimaName, role: row.penerimaRole }
          : null,
        disposisiLogs: logsByMasuk.get(row.masuk.id) || [],
      }));
  }

  static async registerSuratMasuk(data: any) {
    if (!data.pengirim || !data.nomorSuratAsli || !data.perihal || !data.tanggalSurat) {
      throw new Error('Pengirim, nomor surat asli, tanggal surat, dan perihal wajib diisi.');
    }

    const tanggalStr = String(data.tanggalSurat).slice(0, 10);
    const tahunSekarang = new Date().getFullYear().toString();

    return await db.transaction(async (tx) => {
      const lockKey = `eoffice_masuk_${tahunSekarang}`;
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`);

      const lastMasukList = await tx
        .select({ nomorUrut: suratMasuks.nomorUrut })
        .from(suratMasuks)
        .where(eq(suratMasuks.tahun, tahunSekarang))
        .orderBy(desc(suratMasuks.nomorUrut))
        .limit(1);

      const lastUrut = lastMasukList.length > 0 ? lastMasukList[0].nomorUrut || 0 : 0;
      const nextUrut = lastUrut + 1;
      const nomorAgenda = `M-${String(nextUrut).padStart(3, '0')}/${tahunSekarang}`;

      const inserted = await tx
        .insert(suratMasuks)
        .values({
          id: uuidv4(),
          nomorUrut: nextUrut,
          nomorAgenda,
          tahun: tahunSekarang,
          nomorSuratAsli: String(data.nomorSuratAsli).trim(),
          tanggalSurat: tanggalStr,
          pengirim: String(data.pengirim).trim(),
          perihal: String(data.perihal).trim(),
          statusDokumen: data.statusDokumen === 'Tembusan' ? 'Tembusan' : 'Asli',
          lampiranText: data.lampiranText ? String(data.lampiranText).trim() : null,
          kkaKode: data.kkaKode ? String(data.kkaKode).trim() : null,
          unitTujuan: data.unitTujuan ? String(data.unitTujuan).trim() : null,
          sumberMedia: ['fisik', 'elektronik_wa', 'elektronik_email'].includes(data.sumberMedia) ? data.sumberMedia : 'fisik',
          sifat: normalizeSifat(data.sifat),
          derajat: normalizeDerajat(data.derajat),
          statusDisposisi: 'menunggu',
          penerimaEkspedisi: data.penerimaEkspedisi ? String(data.penerimaEkspedisi).trim() : null,
          userIdPenerima: data.userIdPenerima,
          updatedAt: new Date(),
        })
        .returning();

      return inserted[0];
    });
  }

  static async createDisposisi(suratMasukId: string, actor: EOfficeRequester, data: any) {
    const [surat] = await db.select().from(suratMasuks).where(eq(suratMasuks.id, suratMasukId)).limit(1);
    if (!surat) throw new Error('Surat masuk tidak ditemukan.');

    const kepadaUnitList: string[] = Array.isArray(data.kepadaUnitList)
      ? data.kepadaUnitList.map((v: any) => String(v).trim()).filter(Boolean)
      : [];
    const kepadaUserIds: string[] = Array.isArray(data.kepadaUserIds)
      ? data.kepadaUserIds.map((v: any) => String(v).trim()).filter(Boolean)
      : [];
    const petunjukList: string[] = Array.isArray(data.petunjukList)
      ? data.petunjukList.map((v: any) => String(v).trim()).filter(Boolean)
      : [];

    if (kepadaUnitList.length === 0 && !data.catatan) {
      throw new Error('Pilih minimal satu tujuan disposisi atau isi catatan petunjuk.');
    }

    const defaultDariJabatan =
      actor.role === 'kepala_madrasah'
        ? 'Kepala Madrasah'
        : actor.role === 'kepala_tu'
        ? 'Kepala Urusan Tata Usaha'
        : 'Administrator Tata Usaha';

    return await db.transaction(async (tx) => {
      const [inserted] = await tx
        .insert(eofficeDisposisiLogs)
        .values({
          id: uuidv4(),
          suratMasukId,
          dariUserId: actor.id,
          dariJabatan: data.dariJabatan ? String(data.dariJabatan).trim() : defaultDariJabatan,
          kepadaUnitList,
          kepadaUserIds,
          petunjukList,
          catatan: data.catatan ? String(data.catatan).trim() : null,
          statusTindakLanjut: 'terkirim',
          batasWaktu: data.batasWaktu ? String(data.batasWaktu).slice(0, 10) : null,
        })
        .returning();

      await tx
        .update(suratMasuks)
        .set({
          statusDisposisi: 'didisposisikan',
          unitTujuan: kepadaUnitList.join(', ') || surat.unitTujuan,
          catatanPimpinan: data.catatan ? String(data.catatan).trim() : surat.catatanPimpinan,
          tanggalDiajukanKembali: data.batasWaktu ? String(data.batasWaktu).slice(0, 10) : surat.tanggalDiajukanKembali,
          updatedAt: new Date(),
        })
        .where(eq(suratMasuks.id, suratMasukId));

      return inserted;
    });
  }

  static async updateDisposisiStatus(logId: string, actor: EOfficeRequester, data: any) {
    const [log] = await db.select().from(eofficeDisposisiLogs).where(eq(eofficeDisposisiLogs.id, logId)).limit(1);
    if (!log) throw new Error('Data disposisi tidak ditemukan.');

    const isRecipient = Array.isArray(log.kepadaUserIds) && log.kepadaUserIds.includes(actor.id);
    if (!isLeadershipOrTu(actor.role) && !isRecipient) {
      throw new Error('Anda tidak berwenang memperbarui status tindak lanjut disposisi ini.');
    }

    const nextStatus = ['terkirim', 'dibaca', 'diproses', 'selesai'].includes(data.statusTindakLanjut)
      ? data.statusTindakLanjut
      : 'diproses';

    return await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(eofficeDisposisiLogs)
        .set({
          statusTindakLanjut: nextStatus,
          catatanPenyelesaian: data.catatanPenyelesaian !== undefined ? String(data.catatanPenyelesaian).trim() : log.catatanPenyelesaian,
          diselesaikanOlehUserId: nextStatus === 'selesai' ? actor.id : log.diselesaikanOlehUserId,
          diselesaikanAt: nextStatus === 'selesai' ? new Date() : log.diselesaikanAt,
        })
        .where(eq(eofficeDisposisiLogs.id, logId))
        .returning();

      const allLogs = await tx
        .select()
        .from(eofficeDisposisiLogs)
        .where(eq(eofficeDisposisiLogs.suratMasukId, log.suratMasukId));

      const allDone = allLogs.length > 0 && allLogs.every((l) => l.statusTindakLanjut === 'selesai');
      const anyActive = allLogs.some((l) => l.statusTindakLanjut === 'diproses' || l.statusTindakLanjut === 'dibaca');

      await tx
        .update(suratMasuks)
        .set({
          statusDisposisi: allDone ? 'selesai' : anyActive ? 'diproses' : 'didisposisikan',
          tanggalPenyelesaian: allDone ? new Date().toISOString().slice(0, 10) : null,
          updatedAt: new Date(),
        })
        .where(eq(suratMasuks.id, log.suratMasukId));

      return updated;
    });
  }

  static async listDisposisiRecipients() {
    const rows = await db
      .select({
        id: user.id,
        name: user.name,
        role: user.role,
        position: employees.position,
      })
      .from(user)
      .leftJoin(employees, eq(employees.userId, user.id))
      .where(and(eq(user.approvalStatus, 'approved'), ne(user.role, 'orang_tua'), ne(user.role, 'student')))
      .orderBy(asc(user.name));
    return rows.filter((r) => Boolean(r.role));
  }

  // --- EXCEL EXPORTS ---
  static async exportRekapSuratKeluar(requester?: EOfficeRequester) {
    const data = (await this.geSuratKeluarList(requester)).slice().reverse();
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Surat Keluar PMA 12-2026');

    sheet.columns = [
      { header: 'No', key: 'no', width: 5 },
      { header: 'Tanggal Generate', key: 'tanggal', width: 16 },
      { header: 'No. Urut', key: 'urut', width: 10 },
      { header: 'Derajat', key: 'derajat', width: 10 },
      { header: 'Mandat', key: 'mandat', width: 12 },
      { header: 'KKA', key: 'kka', width: 12 },
      { header: 'Nomor Lengkap', key: 'nomor', width: 34 },
      { header: 'Perihal', key: 'perihal', width: 42 },
      { header: 'Tujuan', key: 'tujuan', width: 30 },
      { header: 'Sifat', key: 'sifat', width: 15 },
      { header: 'Lampiran', key: 'lampiran', width: 18 },
      { header: 'Salinan', key: 'salinan', width: 14 },
      { header: 'Petugas', key: 'petugas', width: 22 },
    ];

    sheet.getRow(1).font = { bold: true };

    data.forEach((row: any, i) => {
      sheet.addRow({
        no: i + 1,
        tanggal: row.tanggalGenerate ? new Date(row.tanggalGenerate).toLocaleDateString('id-ID') : '',
        urut: row.nomorUrut,
        derajat: row.derajatKode || 'B',
        mandat: row.mandatJenis && row.mandatJenis !== 'langsung' ? `${row.mandatJenis}${row.kodeJabatanMandat ? ` (${row.kodeJabatanMandat})` : ''}` : 'Langsung',
        kka: row.kkaKode || '-',
        nomor: row.nomorLengkap,
        perihal: row.perihal,
        tujuan: row.tujuan || '-',
        sifat: row.sifat || 'Biasa',
        lampiran: row.jumlahLampiran ? `${row.jumlahLampiran} ${row.satuanLampiran || 'lembar'}` : '-',
        salinan: row.nomorSalinan || '-',
        petugas: row.pengambil?.name || 'Sistem',
      });
    });

    return await workbook.xlsx.writeBuffer();
  }

  static async exportRekapSuratMasuk(requester?: EOfficeRequester) {
    const data = (await this.getSuratMasukList(requester)).slice().reverse();
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Surat Masuk PMA 12-2026');

    sheet.columns = [
      { header: 'No', key: 'no', width: 5 },
      { header: 'No. Urut', key: 'no_urut', width: 10 },
      { header: 'Tgl Terima', key: 'tgl_terima', width: 15 },
      { header: 'No. Agenda', key: 'agenda', width: 18 },
      { header: 'Status', key: 'status_dok', width: 12 },
      { header: 'Derajat', key: 'derajat', width: 10 },
      { header: 'Sifat', key: 'sifat', width: 15 },
      { header: 'Tgl Surat', key: 'tgl_surat', width: 14 },
      { header: 'No. Surat Asli', key: 'asli', width: 28 },
      { header: 'Pengirim / Asal', key: 'pengirim', width: 32 },
      { header: 'Perihal', key: 'perihal', width: 40 },
      { header: 'Unit Tujuan / Disposisi', key: 'tujuan', width: 28 },
      { header: 'Status Penyelesaian', key: 'disposisi', width: 18 },
    ];

    sheet.getRow(1).font = { bold: true };

    data.forEach((row: any, i) => {
      sheet.addRow({
        no: i + 1,
        no_urut: row.nomorUrut || '-',
        tgl_terima: row.tanggalDiterima ? new Date(row.tanggalDiterima).toLocaleDateString('id-ID') : '',
        agenda: row.nomorAgenda,
        status_dok: row.statusDokumen || 'Asli',
        derajat: row.derajat || 'B',
        sifat: row.sifat || 'Biasa',
        tgl_surat: row.tanggalSurat ? new Date(row.tanggalSurat).toLocaleDateString('id-ID') : '',
        asli: row.nomorSuratAsli,
        pengirim: row.pengirim,
        perihal: row.perihal,
        tujuan: row.unitTujuan || '-',
        disposisi: row.statusDisposisi || 'menunggu',
      });
    });

    return await workbook.xlsx.writeBuffer();
  }

  // --- KKA (Klasifikasi Kode Arsip) ---
  static async getAllKka() {
    return await db.select().from(masterKkas).orderBy(desc(masterKkas.isKesiswaan), asc(masterKkas.kode));
  }

  static async createKka(data: { kode: string; keterangan: string; bidang?: string; isKesiswaan?: boolean }) {
    if (!data.kode || !data.keterangan) {
      throw new Error('Kode KKA dan keterangan wajib diisi.');
    }
    const [created] = await db
      .insert(masterKkas)
      .values({
        id: uuidv4(),
        kode: String(data.kode).trim(),
        keterangan: String(data.keterangan).trim(),
        bidang: data.bidang ? String(data.bidang).trim() : 'Umum',
        isKesiswaan: Boolean(data.isKesiswaan),
        aktif: true,
      })
      .returning();
    return created;
  }

  static async updateKka(id: string, data: any) {
    const [existing] = await db.select().from(masterKkas).where(eq(masterKkas.id, id)).limit(1);
    if (!existing) throw new Error('KKA tidak ditemukan.');
    const [updated] = await db
      .update(masterKkas)
      .set({
        kode: data.kode !== undefined ? String(data.kode).trim() : existing.kode,
        keterangan: data.keterangan !== undefined ? String(data.keterangan).trim() : existing.keterangan,
        bidang: data.bidang !== undefined ? String(data.bidang).trim() : existing.bidang,
        isKesiswaan: data.isKesiswaan !== undefined ? Boolean(data.isKesiswaan) : existing.isKesiswaan,
        aktif: data.aktif !== undefined ? Boolean(data.aktif) : existing.aktif,
      })
      .where(eq(masterKkas.id, id))
      .returning();
    return updated;
  }

  static async deleteKka(id: string) {
    return await db.delete(masterKkas).where(eq(masterKkas.id, id));
  }

  // --- Surat Keluar Mutations with Ownership & Cleanup ---
  private static assertSuratKeluarMutationAccess(surat: any, requester: EOfficeRequester) {
    const isOwner = surat.userIdPengambil && surat.userIdPengambil === requester.id;
    if (!isTuAdmin(requester.role) && !isOwner) {
      throw new Error('Akses ditolak: hanya Tata Usaha/Admin atau pengambil nomor yang dapat mengubah arsip ini.');
    }
  }

  static async deleteSuratKeluar(id: string, requester: EOfficeRequester) {
    const [existing] = await db.select().from(suratKeluars).where(eq(suratKeluars.id, id)).limit(1);
    if (!existing) throw new Error('Surat keluar tidak ditemukan.');
    this.assertSuratKeluarMutationAccess(existing, requester);
    await db.delete(suratKeluars).where(eq(suratKeluars.id, id));
    safeDeleteLocalUpload(existing.fileUrl);
    return { success: true };
  }

  static async uploadSuratKeluar(id: string, file: any, requester: EOfficeRequester) {
    if (!file) throw new Error('File tidak ditemukan');
    const [existing] = await db.select().from(suratKeluars).where(eq(suratKeluars.id, id)).limit(1);
    if (!existing) {
      safeDeleteLocalUpload(`/uploads/${file.filename}`);
      throw new Error('Surat keluar tidak ditemukan.');
    }
    this.assertSuratKeluarMutationAccess(existing, requester);

    const newUrl = `/uploads/${file.filename}`;
    await db
      .update(suratKeluars)
      .set({ fileUrl: newUrl, updatedAt: new Date() })
      .where(eq(suratKeluars.id, id));

    if (existing.fileUrl && existing.fileUrl !== newUrl) {
      safeDeleteLocalUpload(existing.fileUrl);
    }
    return { fileUrl: newUrl };
  }

  static async updateSuratKeluar(id: string, data: any, requester: EOfficeRequester) {
    const [existing] = await db.select().from(suratKeluars).where(eq(suratKeluars.id, id)).limit(1);
    if (!existing) throw new Error('Surat keluar tidak ditemukan.');
    this.assertSuratKeluarMutationAccess(existing, requester);

    const [updated] = await db
      .update(suratKeluars)
      .set({
        perihal: data.perihal !== undefined ? String(data.perihal).trim() : existing.perihal,
        tujuan: data.tujuan !== undefined ? (data.tujuan ? String(data.tujuan).trim() : null) : existing.tujuan,
        sifat: data.sifat !== undefined ? normalizeSifat(data.sifat) : existing.sifat,
        jumlahLampiran: data.jumlahLampiran !== undefined ? Math.max(0, Number(data.jumlahLampiran) || 0) : existing.jumlahLampiran,
        satuanLampiran: data.satuanLampiran !== undefined ? normalizeSatuanLampiran(data.satuanLampiran) : existing.satuanLampiran,
        nomorSalinan: data.nomorSalinan !== undefined ? (data.nomorSalinan ? String(data.nomorSalinan).trim() : null) : existing.nomorSalinan,
        keteranganAkses: data.keteranganAkses !== undefined ? (data.keteranganAkses ? String(data.keteranganAkses).trim() : null) : existing.keteranganAkses,
        parafLogsJson: Array.isArray(data.parafLogsJson) ? data.parafLogsJson : existing.parafLogsJson,
        updatedAt: new Date(),
      })
      .where(eq(suratKeluars.id, id))
      .returning();

    return updated;
  }

  // --- Surat Masuk Mutations with Cleanup ---
  static async uploadSuratMasuk(id: string, file: any) {
    if (!file) throw new Error('File tidak ditemukan');
    const [existing] = await db.select().from(suratMasuks).where(eq(suratMasuks.id, id)).limit(1);
    if (!existing) {
      safeDeleteLocalUpload(`/uploads/${file.filename}`);
      throw new Error('Surat masuk tidak ditemukan.');
    }

    const newUrl = `/uploads/${file.filename}`;
    await db
      .update(suratMasuks)
      .set({ fileUrl: newUrl, updatedAt: new Date() })
      .where(eq(suratMasuks.id, id));

    if (existing.fileUrl && existing.fileUrl !== newUrl) {
      safeDeleteLocalUpload(existing.fileUrl);
    }
    return { fileUrl: newUrl };
  }

  static async deleteSuratMasuk(id: string) {
    const [existing] = await db.select().from(suratMasuks).where(eq(suratMasuks.id, id)).limit(1);
    if (!existing) throw new Error('Surat masuk tidak ditemukan.');
    await db.delete(suratMasuks).where(eq(suratMasuks.id, id));
    safeDeleteLocalUpload(existing.fileUrl);
    return { success: true };
  }

  static async updateSuratMasuk(id: string, data: any) {
    const [existing] = await db.select().from(suratMasuks).where(eq(suratMasuks.id, id)).limit(1);
    if (!existing) throw new Error('Surat masuk tidak ditemukan.');

    const [updated] = await db
      .update(suratMasuks)
      .set({
        perihal: data.perihal !== undefined ? String(data.perihal).trim() : existing.perihal,
        pengirim: data.pengirim !== undefined ? String(data.pengirim).trim() : existing.pengirim,
        nomorSuratAsli: data.nomorSuratAsli !== undefined ? String(data.nomorSuratAsli).trim() : existing.nomorSuratAsli,
        tanggalSurat: data.tanggalSurat !== undefined ? String(data.tanggalSurat).slice(0, 10) : existing.tanggalSurat,
        statusDokumen: data.statusDokumen !== undefined ? (data.statusDokumen === 'Tembusan' ? 'Tembusan' : 'Asli') : existing.statusDokumen,
        lampiranText: data.lampiranText !== undefined ? (data.lampiranText ? String(data.lampiranText).trim() : null) : existing.lampiranText,
        kkaKode: data.kkaKode !== undefined ? (data.kkaKode ? String(data.kkaKode).trim() : null) : existing.kkaKode,
        unitTujuan: data.unitTujuan !== undefined ? (data.unitTujuan ? String(data.unitTujuan).trim() : null) : existing.unitTujuan,
        sumberMedia: data.sumberMedia !== undefined ? (['fisik', 'elektronik_wa', 'elektronik_email'].includes(data.sumberMedia) ? data.sumberMedia : existing.sumberMedia) : existing.sumberMedia,
        sifat: data.sifat !== undefined ? normalizeSifat(data.sifat) : existing.sifat,
        derajat: data.derajat !== undefined ? normalizeDerajat(data.derajat) : existing.derajat,
        statusDisposisi: data.statusDisposisi !== undefined ? data.statusDisposisi : existing.statusDisposisi,
        catatanPimpinan: data.catatanPimpinan !== undefined ? (data.catatanPimpinan ? String(data.catatanPimpinan).trim() : null) : existing.catatanPimpinan,
        tanggalPenyelesaian: data.tanggalPenyelesaian !== undefined ? (data.tanggalPenyelesaian ? String(data.tanggalPenyelesaian).slice(0, 10) : null) : existing.tanggalPenyelesaian,
        tanggalDiajukanKembali: data.tanggalDiajukanKembali !== undefined ? (data.tanggalDiajukanKembali ? String(data.tanggalDiajukanKembali).slice(0, 10) : null) : existing.tanggalDiajukanKembali,
        penerimaEkspedisi: data.penerimaEkspedisi !== undefined ? (data.penerimaEkspedisi ? String(data.penerimaEkspedisi).trim() : null) : existing.penerimaEkspedisi,
        updatedAt: new Date(),
      })
      .where(eq(suratMasuks.id, id))
      .returning();

    return updated;
  }
}
