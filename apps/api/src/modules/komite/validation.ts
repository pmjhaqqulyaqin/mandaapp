import { z } from "zod";

export const createTarifSchema = z.object({
  kategori: z.enum(["DSPT", "SPP", "DAFTAR_ULANG"]),
  namaTarif: z.string().min(2).max(180),
  academicYearId: z.string().uuid(),
  angkatanKode: z.string().max(30).optional().nullable(),
  tingkat: z.string().max(20).optional().nullable(),
  nominalDefault: z.coerce.number().int().min(0),
});

export const updateTarifSchema = createTarifSchema.partial().extend({
  isActive: z.boolean().optional(),
});

export const generateTagihanSchema = z.object({
  academicYearId: z.string().uuid(),
  kategori: z.enum(["DSPT", "SPP", "DAFTAR_ULANG"]),
  jenisSub: z.enum(["DSPT", "SPP_BERJALAN", "TUNGGAKAN_LALU", "DAFTAR_ULANG"]),
  periodeKode: z.string().min(2).max(40),
  periodeUrut: z.coerce.number().int().min(0).default(0),
  labelTagihan: z.string().min(2).max(200),
  nominalAwal: z.coerce.number().int().positive(),
  classId: z.string().uuid().optional().nullable(),
  studentId: z.string().uuid().optional().nullable(),
  tarifId: z.string().uuid().optional().nullable(),
});

export const updateTagihanSchema = z.object({
  nominalAwal: z.coerce.number().int().min(0).optional(),
  nominalDiskon: z.coerce.number().int().min(0).optional(),
  labelTagihan: z.string().min(2).max(200).optional(),
  status: z.enum(["belum_lunas", "sebagian", "lunas", "nonaktif_mutasi"]).optional(),
  nonaktifAlasan: z.string().max(500).optional().nullable(),
});

export const paymentAllocationSchema = z.object({
  tagihanId: z.string().uuid(),
  nominalBayar: z.coerce.number().int().min(0),
  nominalDiskon: z.coerce.number().int().min(0).default(0),
});

export const kasirPaymentSchema = z.object({
  studentId: z.string().uuid(),
  idempotencyKey: z.string().min(8).max(120),
  metodePembayaran: z.enum(["tunai", "qris", "transfer"]),
  rekeningId: z.string().uuid().optional().nullable(),
  qrisId: z.string().uuid().optional().nullable(),
  alasanDiskon: z.string().max(400).optional().nullable(),
  catatan: z.string().max(500).optional().nullable(),
  allocations: z.array(paymentAllocationSchema).min(1),
});

export const waliPaymentSchema = z.object({
  studentId: z.string().uuid(),
  idempotencyKey: z.string().min(8).max(120),
  catatan: z.string().max(500).optional().nullable(),
  allocations: z.array(z.object({
    tagihanId: z.string().uuid(),
    nominalBayar: z.coerce.number().int().positive(),
  })).min(1),
});

export const submitSetoranSchema = z.object({
  transaksiIds: z.array(z.string().uuid()).min(1),
  metodeSetor: z.enum(["tunai", "transfer"]),
  buktiSetorUrl: z.string().max(500).optional().nullable(),
  catatanWali: z.string().max(500).optional().nullable(),
});

export const confirmSetoranSchema = z.object({
  approve: z.boolean(),
  catatanBendahara: z.string().max(500).optional().nullable(),
});

export const confirmDirectSetoranSchema = z.object({
  transaksiIds: z.array(z.string().uuid()).min(1, "Pilih minimal 1 nota yang akan diterima."),
  metodeSetor: z.enum(["tunai", "transfer"]).default("tunai"),
  buktiSetorUrl: z.string().max(500).optional().nullable(),
  catatanBendahara: z.string().max(500).optional().nullable(),
});

export const verifyOnlineSchema = z.object({
  approve: z.boolean(),
  alasanPenolakan: z.string().max(500).optional().nullable(),
});

export const expireKontanSchema = z.object({
  alasan: z.string().max(500).optional().nullable(),
});

export const koreksiTransaksiSchema = z.object({
  alasanKoreksi: z.string().min(3, "Alasan koreksi wajib diisi").max(500),
});

export const arusKasCreateSchema = z.object({
  jenisMutasi: z.enum(["pemasukan", "pengeluaran"]),
  akunKas: z.enum(["kas_bendahara_tunai", "bank_komite"]),
  kategoriArus: z.string().min(2).max(40),
  snpKode: z.string().max(20).optional().nullable(),
  nominal: z.coerce.number().int().positive(),
  academicYearId: z.string().uuid().optional().nullable(),
  lampiranUrl: z.string().max(500).optional().nullable(),
  keterangan: z.string().min(3).max(500),
});

export const assignPetugasSchema = z.object({
  userId: z.string().min(1),
  jabatanKomite: z.enum(["bendahara_komite", "kasir_komite", "pengawas_komite"]),
  canViewDashboard: z.boolean().default(true),
  canManageTagihan: z.boolean().default(false),
  canKasir: z.boolean().default(false),
  canDiscount: z.boolean().default(false),
  canVerifyOnline: z.boolean().default(false),
  canConfirmSetoran: z.boolean().default(false),
  canArusKas: z.boolean().default(false),
  canKoreksi: z.boolean().default(false),
  canLaporan: z.boolean().default(true),
  canPengaturan: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

export const updatePetugasSchema = z.object({
  jabatanKomite: z.enum(["bendahara_komite", "kasir_komite", "pengawas_komite"]),
  canViewDashboard: z.boolean().default(true),
  canManageTagihan: z.boolean().default(false),
  canKasir: z.boolean().default(false),
  canDiscount: z.boolean().default(false),
  canVerifyOnline: z.boolean().default(false),
  canConfirmSetoran: z.boolean().default(false),
  canArusKas: z.boolean().default(false),
  canKoreksi: z.boolean().default(false),
  canLaporan: z.boolean().default(true),
  canPengaturan: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

export const updateSettingsSchema = z.object({
  modulAktif: z.boolean().optional(),
  prefixKuitansi: z.string().min(2).max(30).optional(),
  waKonfirmasi: z.string().max(50).optional().nullable(),
  waNotifOtomatis: z.boolean().optional(),
  kontanPortalAktif: z.boolean().optional(),
  kontanBatasHari: z.coerce.number().int().min(1).max(30).optional(),
});

export const createRekeningSchema = z.object({
  namaBank: z.string().min(2).max(100),
  nomorRekening: z.string().min(4).max(80),
  atasNama: z.string().min(2).max(150),
  cabang: z.string().max(100).optional().nullable(),
  isActive: z.boolean().default(true),
  tampilPortalOrtu: z.boolean().default(true),
});

export const createQrisSchema = z.object({
  labelQris: z.string().min(2).max(150),
  merchantName: z.string().min(2).max(150),
  nmid: z.string().max(80).optional().nullable(),
  imageUrl: z.string().optional().nullable(),
  isActive: z.boolean().default(true),
  tampilPortalOrtu: z.boolean().default(true),
});

export const parentPaymentSchema = z.object({
  idempotencyKey: z.string().min(8).max(120),
  pilihanMetode: z.enum(["qris", "transfer", "kontan"]),
  rekeningId: z.string().uuid().optional().nullable(),
  qrisId: z.string().uuid().optional().nullable(),
  namaPengirim: z.string().max(150).optional().nullable(),
  buktiUrl: z.string().max(500).optional().nullable(),
  allocations: z.array(z.object({
    tagihanId: z.string().uuid(),
    nominalBayar: z.coerce.number().int().positive(),
  })).min(1),
});
