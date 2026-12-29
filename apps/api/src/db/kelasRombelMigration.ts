import { eq, sql } from "drizzle-orm";
import { db } from "./index";
import { classes, masterJurusan, masterTingkat } from "./schema";
import logger from "../lib/logger";

export function inferTingkatAndJurusanFromClassName(className?: string | null): {
  tingkatKode: "X" | "XI" | "XII" | null;
  jurusanKode: "UMUM" | "IPA" | "IPS" | "AGAMA" | "BAHASA";
} {
  const upper = String(className || "").trim().toUpperCase();

  let tingkatKode: "X" | "XI" | "XII" | null = null;
  if (/^(XII|12)(\b|[-_\s.])/.test(upper) || upper === "XII" || upper === "12") {
    tingkatKode = "XII";
  } else if (/^(XI|11)(\b|[-_\s.])/.test(upper) || upper === "XI" || upper === "11") {
    tingkatKode = "XI";
  } else if (/^(X|10)(\b|[-_\s.])/.test(upper) || upper === "X" || upper === "10") {
    tingkatKode = "X";
  }

  let jurusanKode: "UMUM" | "IPA" | "IPS" | "AGAMA" | "BAHASA" = "UMUM";
  if (/\b(IPA|MIA|MIPA|SAINS)\b/.test(upper)) {
    jurusanKode = "IPA";
  } else if (/\b(IPS|IIS|SOSHUM|SOSIAL)\b/.test(upper)) {
    jurusanKode = "IPS";
  } else if (/\b(AGAMA|PK|IIK|KEAGAMAAN|MAK|TAHFIDZ)\b/.test(upper)) {
    jurusanKode = "AGAMA";
  } else if (/\b(BAHASA|IBB|SAS|SASTRA)\b/.test(upper)) {
    jurusanKode = "BAHASA";
  }

  return { tingkatKode, jurusanKode };
}

/**
 * Opsi A+ Auto-Migration & Idempotent Seed/Backfill untuk Master Tingkat, Peminatan,
 * Kapasitas 36 (Permendikbudristek 47/2023), Histori Pindah Tengah Semester (partial unique index),
 * dan jejak konversi PPDB pada `student_profiles`.
 */
export async function ensureKelasRombelArchitecture() {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "master_tingkat" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "angka" integer UNIQUE NOT NULL,
      "kode" varchar(10) UNIQUE NOT NULL,
      "nama_tingkat" varchar(60) NOT NULL,
      "fase" varchar(10) NOT NULL DEFAULT 'E',
      "urutan" integer NOT NULL DEFAULT 1,
      "is_active" boolean NOT NULL DEFAULT true,
      "created_at" timestamp DEFAULT now(),
      "updated_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "master_jurusan" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "kode_jurusan" varchar(20) UNIQUE NOT NULL,
      "nama_jurusan" varchar(100) NOT NULL,
      "kurikulum" varchar(60) NOT NULL DEFAULT 'Kurikulum Merdeka',
      "deskripsi" text,
      "urutan" integer NOT NULL DEFAULT 1,
      "is_active" boolean NOT NULL DEFAULT true,
      "created_at" timestamp DEFAULT now(),
      "updated_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`
    ALTER TABLE "classes" ADD COLUMN IF NOT EXISTS "tingkat_id" uuid REFERENCES "master_tingkat"("id") ON DELETE SET NULL;
  `);
  await db.execute(sql`
    ALTER TABLE "classes" ADD COLUMN IF NOT EXISTS "jurusan_id" uuid REFERENCES "master_jurusan"("id") ON DELETE SET NULL;
  `);
  await db.execute(sql`
    ALTER TABLE "classes" ADD COLUMN IF NOT EXISTS "kapasitas" integer NOT NULL DEFAULT 36;
  `);
  await db.execute(sql`
    ALTER TABLE "classes" ADD COLUMN IF NOT EXISTS "kurikulum" varchar(60) NOT NULL DEFAULT 'Kurikulum Merdeka';
  `);
  await db.execute(sql`
    ALTER TABLE "classes" ADD COLUMN IF NOT EXISTS "jenis_rombel" varchar(30) NOT NULL DEFAULT 'reguler';
  `);
  await db.execute(sql`
    ALTER TABLE "classes" ADD COLUMN IF NOT EXISTS "is_active" boolean NOT NULL DEFAULT true;
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "class_period_configs" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "class_id" uuid NOT NULL REFERENCES "classes"("id") ON DELETE CASCADE,
      "academic_year_id" uuid NOT NULL REFERENCES "academic_years"("id") ON DELETE CASCADE,
      "semester" varchar(10) NOT NULL,
      "kapasitas" integer,
      "kurikulum" varchar(60),
      "is_active" boolean NOT NULL DEFAULT true,
      "notes" text,
      "created_at" timestamp DEFAULT now(),
      "updated_at" timestamp DEFAULT now()
    );
  `);
  await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS "idx_class_period_cfg_unique"
      ON "class_period_configs" ("class_id", "academic_year_id", "semester");
  `);

  await db.execute(sql`
    ALTER TABLE "student_profiles" ADD COLUMN IF NOT EXISTS "ppdb_pendaftar_id" uuid REFERENCES "ppdb_pendaftar"("id") ON DELETE SET NULL;
  `);

  await db.execute(sql`
    ALTER TABLE "student_enrollments" ADD COLUMN IF NOT EXISTS "is_active" boolean NOT NULL DEFAULT true;
  `);
  await db.execute(sql`
    ALTER TABLE "student_enrollments" ADD COLUMN IF NOT EXISTS "tanggal_masuk" date;
  `);
  await db.execute(sql`
    ALTER TABLE "student_enrollments" ADD COLUMN IF NOT EXISTS "tanggal_keluar" date;
  `);
  await db.execute(sql`
    ALTER TABLE "student_enrollments" ADD COLUMN IF NOT EXISTS "transfer_reason" text;
  `);

  // Normalize rows that were already marked pindah/keluar so partial unique index creates cleanly
  await db.execute(sql`
    UPDATE "student_enrollments"
    SET "is_active" = false
    WHERE LOWER(COALESCE("enrollment_status", '')) IN ('pindah', 'keluar')
      AND "is_active" = true;
  `);

  // Drop old single-row unique index & replace with partial unique index (1 active rombel per student per period)
  await db.execute(sql`DROP INDEX IF EXISTS "idx_enrollments_student_period";`);
  await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS "idx_enrollments_student_active_period"
      ON "student_enrollments" ("student_id", "academic_year_id", "semester")
      WHERE "is_active" = true;
  `);
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS "idx_enrollments_student_period_lookup"
      ON "student_enrollments" ("student_id", "academic_year_id", "semester");
  `);
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS "idx_enrollments_class_period_active"
      ON "student_enrollments" ("class_id", "academic_year_id", "semester", "is_active");
  `);

  // Seed Master Tingkat & Jurusan + Backfill existing classes
  await db.transaction(async (tx) => {
    const tingkatSeeds = [
      { angka: 10, kode: "X", namaTingkat: "Kelas Sepuluh", fase: "E", urutan: 1 },
      { angka: 11, kode: "XI", namaTingkat: "Kelas Sebelas", fase: "F", urutan: 2 },
      { angka: 12, kode: "XII", namaTingkat: "Kelas Dua Belas", fase: "F", urutan: 3 },
    ];
    for (const seed of tingkatSeeds) {
      await tx.insert(masterTingkat).values(seed).onConflictDoNothing({ target: masterTingkat.kode });
    }

    const jurusanSeeds = [
      {
        kodeJurusan: "UMUM",
        namaJurusan: "Umum / Fase E",
        kurikulum: "Kurikulum Merdeka",
        deskripsi: "Kelompok belajar umum Fase E (Kelas X) atau paket reguler umum.",
        urutan: 1,
      },
      {
        kodeJurusan: "IPA",
        namaJurusan: "MIPA / Sains",
        kurikulum: "Kurikulum Merdeka",
        deskripsi: "Peminatan Paket Matematika & Ilmu Pengetahuan Alam (Fase F).",
        urutan: 2,
      },
      {
        kodeJurusan: "IPS",
        namaJurusan: "IPS / Sosial Humaniora",
        kurikulum: "Kurikulum Merdeka",
        deskripsi: "Peminatan Paket Ilmu Pengetahuan Sosial (Fase F).",
        urutan: 3,
      },
      {
        kodeJurusan: "AGAMA",
        namaJurusan: "Ilmu Keagamaan",
        kurikulum: "Kurikulum Merdeka",
        deskripsi: "Peminatan Paket Keagamaan Islam (Fase F).",
        urutan: 4,
      },
      {
        kodeJurusan: "BAHASA",
        namaJurusan: "Bahasa & Budaya",
        kurikulum: "Kurikulum Merdeka",
        deskripsi: "Peminatan Paket Bahasa & Sastra (Fase F).",
        urutan: 5,
      },
    ];
    for (const seed of jurusanSeeds) {
      await tx.insert(masterJurusan).values(seed).onConflictDoNothing({ target: masterJurusan.kodeJurusan });
    }

    const allTingkat = await tx.select().from(masterTingkat);
    const allJurusan = await tx.select().from(masterJurusan);
    const tingkatByKode = new Map(allTingkat.map((t) => [t.kode, t.id]));
    const jurusanByKode = new Map(allJurusan.map((j) => [j.kodeJurusan, j.id]));

    const clsRows = await tx
      .select({
        id: classes.id,
        name: classes.name,
        tingkatId: classes.tingkatId,
        jurusanId: classes.jurusanId,
      })
      .from(classes);

    for (const cls of clsRows) {
      if (cls.tingkatId && cls.jurusanId) continue;
      const inferred = inferTingkatAndJurusanFromClassName(cls.name);
      const nextTingkatId = cls.tingkatId || (inferred.tingkatKode ? tingkatByKode.get(inferred.tingkatKode) ?? null : null);
      const nextJurusanId = cls.jurusanId || (jurusanByKode.get(inferred.jurusanKode) ?? null);
      if (nextTingkatId !== cls.tingkatId || nextJurusanId !== cls.jurusanId) {
        await tx
          .update(classes)
          .set({
            tingkatId: nextTingkatId,
            jurusanId: nextJurusanId,
            updatedAt: new Date(),
          })
          .where(eq(classes.id, cls.id));
      }
    }
  });

  logger.info("Opsi A+ Kelas & Rombel master tables, partial index & backfill verified.");
}
