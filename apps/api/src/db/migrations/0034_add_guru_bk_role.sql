-- Idempotent SQL migration: Seed system role 'guru_bk' for Jenis Pegawai 'Guru BK'

INSERT INTO "master_roles" (
  "slug",
  "name",
  "description",
  "color",
  "is_system",
  "is_staff_role",
  "is_assignable_tugas_tambahan",
  "is_exclusive",
  "is_auto_from_class",
  "sort_order"
)
VALUES (
  'guru_bk',
  'Guru BK',
  'Guru Bimbingan dan Konseling (konseling privat, asesmen & pendampingan)',
  'teal',
  true,
  true,
  true,
  false,
  false,
  8
)
ON CONFLICT ("slug") DO UPDATE SET
  "is_system" = true,
  "is_staff_role" = true,
  "is_assignable_tugas_tambahan" = true,
  "is_exclusive" = false,
  "is_auto_from_class" = false;
