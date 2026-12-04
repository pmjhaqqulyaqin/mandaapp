/**
 * CLI Migrasi Data LKD Lama (lapkin) -> Modul LKH Generator MandaApp
 *
 * Cara pakai:
 *   1. Pastikan database MandaApp sudah menjalankan migrasi 0028_lkh_generator.sql.
 *   2. Siapkan environment variable:
 *      - LAPKIN_DATABASE_URL="postgresql://..." (Database LKD lama)
 *      - DATABASE_URL="postgresql://..."        (Database MandaApp tujuan, otomatis dibaca dari .env)
 *   3. Jalankan Dry-Run terlebih dahulu (aman, tidak menulis ke DB tujuan):
 *      npm run db:migrate-lapkin -- --dry-run
 *   4. Jika hasil pemetaan NIP & jumlah baris sudah valid, eksekusi migrasi:
 *      npm run db:migrate-lapkin -- --execute
 *
 * Opsi tambahan:
 *   --execute        Simpan data hasil migrasi ke PostgreSQL MandaApp
 *   --dry-run        Simulasi saja (default jika --execute tidak diberikan)
 *   --include-jadwal Turut migrasikan sync_jadwal lama ke lkh_work_schedules
 */

import dotenv from "dotenv";
import path from "path";
import { Pool } from "pg";

dotenv.config({ path: path.resolve(process.cwd(), ".env") });

const HARI_TO_DOW: Record<string, number> = {
  senin: 1,
  selasa: 2,
  rabu: 3,
  kamis: 4,
  jumat: 5,
  "jum'at": 5,
  sabtu: 6,
};

function normalizeNip(raw?: string | null): string {
  if (!raw) return "";
  return String(raw).replace(/[^0-9A-Za-z]/g, "").toUpperCase();
}

function normalizeLkhSource(raw?: string | null): string {
  const s = String(raw || "").toLowerCase();
  if (s.includes("jadwal")) return "jadwal";
  if (s.includes("tugas")) return "tugas";
  if (s.includes("kalender") || s.includes("agenda")) return "agenda";
  if (s.includes("template")) return "template";
  if (s.includes("catatan")) return "catatan";
  return "manual";
}

function parseTugasTemplatesToDayPatterns(templatesRaw: unknown): Array<{ hari: string; uraian: string[] }> {
  let arr: any[] = [];
  if (Array.isArray(templatesRaw)) {
    arr = templatesRaw;
  } else if (typeof templatesRaw === "string") {
    try {
      const parsed = JSON.parse(templatesRaw);
      if (Array.isArray(parsed)) arr = parsed;
    } catch {
      arr = templatesRaw ? [templatesRaw] : [];
    }
  }

  const patterns: Array<{ hari: string; uraian: string[] }> = [];
  const plainStrings: string[] = [];

  for (const item of arr) {
    if (typeof item === "string" && item.trim()) {
      plainStrings.push(item.trim());
    } else if (item && typeof item === "object") {
      const hari = String(item.hari || "Senin");
      const uraian = Array.isArray(item.uraian)
        ? item.uraian.map((u: any) => String(u).trim()).filter(Boolean)
        : typeof item.uraian === "string" && item.uraian.trim()
        ? [item.uraian.trim()]
        : [];
      if (uraian.length > 0) patterns.push({ hari, uraian });
    }
  }

  if (plainStrings.length > 0) {
    patterns.push({ hari: "Senin", uraian: plainStrings });
  }
  return patterns;
}

async function main() {
  const args = process.argv.slice(2);
  const execute = args.includes("--execute") || args.includes("--commit");
  const isDryRun = !execute || args.includes("--dry-run");
  const includeJadwal = args.includes("--include-jadwal");

  const lapkinUrl = process.env.LAPKIN_DATABASE_URL;
  const targetUrl = process.env.DATABASE_URL;

  if (!lapkinUrl) {
    console.error("ERROR: LAPKIN_DATABASE_URL belum disetel pada environment atau file .env");
    process.exit(1);
  }
  if (!targetUrl) {
    console.error("ERROR: DATABASE_URL (MandaApp) belum disetel pada environment atau file .env");
    process.exit(1);
  }

  console.log("===============================================================");
  console.log(" MIGRASI LKD LAMA (lapkin) -> LKH GENERATOR MANDAAPP");
  console.log(` Mode          : ${isDryRun ? "DRY-RUN (Simulasi Aman - Tanpa Penulisan DB)" : "EXECUTE (Menulis ke Database Tujuan)"}`);
  console.log(` Include Jadwal: ${includeJadwal ? "Ya" : "Tidak (Gunakan KBM MandaApp)"}`);
  console.log("===============================================================");

  const srcPool = new Pool({ connectionString: lapkinUrl });
  const dstPool = new Pool({ connectionString: targetUrl });

  const stats = {
    sourceUsers: 0,
    matchedLinkedUsers: 0,
    unlinkedEmployeesInMandaApp: 0,
    orphanUsersNoEmployee: 0,
    signaturesUpdated: 0,
    lkhEntriesSource: 0,
    lkhEntriesMigrated: 0,
    tasksSource: 0,
    tasksMigrated: 0,
    agendasSource: 0,
    agendasMigrated: 0,
    workSchedulesSource: 0,
    workSchedulesMigrated: 0,
    masterReferensiMigrated: 0,
    masterKalenderMigrated: 0,
  };

  try {
    // 1. Load MandaApp employees & linked user accounts
    const empRes = await dstPool.query<{
      id: string;
      nip: string | null;
      name: string;
      user_id: string | null;
      signature_url: string | null;
    }>(`SELECT id, nip, name, user_id, signature_url FROM employees`);

    const empByNip = new Map<string, (typeof empRes.rows)[number]>();
    for (const row of empRes.rows) {
      const k = normalizeNip(row.nip);
      if (k) empByNip.set(k, row);
    }

    // 2. Load legacy lapkin users + sync_profil
    const srcUsersRes = await srcPool.query<{
      id: number;
      nip: string;
      nama: string;
      role: string;
    }>(`SELECT id, nip, nama, role FROM users ORDER BY id ASC`);
    stats.sourceUsers = srcUsersRes.rowCount || 0;

    const srcProfilRes = await srcPool.query<{
      user_id: number;
      nip: string | null;
      jabatan: string | null;
      nama_kepsek: string | null;
      nip_kepsek: string | null;
      ttd_url: string | null;
    }>(`SELECT user_id, nip, jabatan, nama_kepsek, nip_kepsek, ttd_url FROM sync_profil`);

    const profilByUser = new Map<number, (typeof srcProfilRes.rows)[number]>();
    for (const p of srcProfilRes.rows) profilByUser.set(p.user_id, p);

    // Mapping legacy user_id -> { userId, employeeId }
    const userMapping = new Map<number, { mandaUserId: string; employeeId: string; nip: string }>();
    const unlinkedReports: string[] = [];
    const orphanReports: string[] = [];

    for (const lu of srcUsersRes.rows) {
      const profil = profilByUser.get(lu.id);
      const normNip = normalizeNip(profil?.nip || lu.nip);
      const emp = normNip ? empByNip.get(normNip) : undefined;

      if (!emp) {
        stats.orphanUsersNoEmployee += 1;
        orphanReports.push(`- ${lu.nama} (NIP LKD: ${lu.nip})`);
        continue;
      }

      if (!emp.user_id) {
        stats.unlinkedEmployeesInMandaApp += 1;
        unlinkedReports.push(`- ${emp.name} (NIP: ${emp.nip}) [Pegawai ditemukan di MandaApp, namun akun login belum ditautkan]`);
        // Still opportunistically backfill employee digital signature if empty
        if (profil?.ttd_url && !emp.signature_url) {
          if (!isDryRun) {
            await dstPool.query(`UPDATE employees SET signature_url = $1, updated_at = now() WHERE id = $2 AND signature_url IS NULL`, [
              profil.ttd_url,
              emp.id,
            ]);
          }
          stats.signaturesUpdated += 1;
        }
        continue;
      }

      stats.matchedLinkedUsers += 1;
      userMapping.set(lu.id, { mandaUserId: emp.user_id, employeeId: emp.id, nip: normNip });

      if (profil?.ttd_url && !emp.signature_url) {
        if (!isDryRun) {
          await dstPool.query(`UPDATE employees SET signature_url = $1, updated_at = now() WHERE id = $2 AND signature_url IS NULL`, [
            profil.ttd_url,
            emp.id,
          ]);
        }
        stats.signaturesUpdated += 1;
      }
    }

    if (!isDryRun) {
      await dstPool.query("BEGIN");
    }

    // 3. Migrate sync_lkh -> lkh_entries
    const srcLkh = await srcPool.query<{
      user_id: number;
      client_id: string;
      tanggal: string;
      kegiatan: string;
      uraian: string;
      keterangan_output: string | null;
      sumber_id: string | null;
      tipe_sumber: string | null;
      is_deleted: boolean;
    }>(`SELECT user_id, client_id, tanggal, kegiatan, uraian, keterangan_output, sumber_id, tipe_sumber, is_deleted FROM sync_lkh WHERE COALESCE(is_deleted, false) = false`);
    stats.lkhEntriesSource = srcLkh.rowCount || 0;

    for (const row of srcLkh.rows) {
      const target = userMapping.get(row.user_id);
      if (!target || !row.tanggal || !/^\d{4}-\d{2}-\d{2}$/.test(row.tanggal)) continue;
      const clientUid = `legacy-lkd-lkh-${row.user_id}-${row.client_id}`.slice(0, 98);
      if (!isDryRun) {
        const res = await dstPool.query(
          `INSERT INTO lkh_entries (
            user_id, employee_id, entry_date, kegiatan, uraian, output_text,
            status, verification_status, source_type, source_ref_key, client_uid
          ) VALUES ($1, $2, $3, $4, $5, $6, 'saved', 'none', $7, $8, $9)
          ON CONFLICT (user_id, client_uid) DO NOTHING`,
          [
            target.mandaUserId,
            target.employeeId,
            row.tanggal,
            (row.kegiatan || "Kegiatan Harian").slice(0, 250),
            row.uraian || row.kegiatan || "-",
            row.keterangan_output,
            normalizeLkhSource(row.tipe_sumber),
            row.sumber_id ? `legacy:${row.sumber_id}` : null,
            clientUid,
          ]
        );
        stats.lkhEntriesMigrated += res.rowCount || 0;
      } else {
        stats.lkhEntriesMigrated += 1;
      }
    }

    // 4. Migrate sync_tugas_tambahan -> lkh_additional_tasks
    const srcTasks = await srcPool.query<{
      user_id: number;
      client_id: string;
      nama_tugas: string;
      kategori: string | null;
      templates: unknown;
      is_draft: boolean;
      is_deleted: boolean;
    }>(`SELECT user_id, client_id, nama_tugas, kategori, templates, is_draft, is_deleted FROM sync_tugas_tambahan WHERE COALESCE(is_deleted, false) = false`);
    stats.tasksSource = srcTasks.rowCount || 0;

    for (const row of srcTasks.rows) {
      const target = userMapping.get(row.user_id);
      if (!target || !row.nama_tugas) continue;
      const clientUid = `legacy-lkd-task-${row.user_id}-${row.client_id}`.slice(0, 98);
      const dayPatterns = parseTugasTemplatesToDayPatterns(row.templates);
      if (!isDryRun) {
        const res = await dstPool.query(
          `INSERT INTO lkh_additional_tasks (
            user_id, employee_id, nama_tugas, kategori, status, day_patterns, client_uid
          ) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)
          ON CONFLICT (user_id, client_uid) DO NOTHING`,
          [
            target.mandaUserId,
            target.employeeId,
            row.nama_tugas.slice(0, 250),
            (row.kategori || "Tugas Tambahan").slice(0, 95),
            row.is_draft ? "tertunda" : "berjalan",
            JSON.stringify(dayPatterns),
            clientUid,
          ]
        );
        stats.tasksMigrated += res.rowCount || 0;
      } else {
        stats.tasksMigrated += 1;
      }
    }

    // 5. Migrate sync_kalender -> lkh_agendas
    const srcKal = await srcPool.query<{
      user_id: number;
      client_id: string;
      tanggal: string;
      status: string | null;
      keterangan: string | null;
      is_deleted: boolean;
    }>(`SELECT user_id, client_id, tanggal, status, keterangan, is_deleted FROM sync_kalender WHERE COALESCE(is_deleted, false) = false`);
    stats.agendasSource = srcKal.rowCount || 0;

    for (const row of srcKal.rows) {
      const target = userMapping.get(row.user_id);
      if (!target || !row.tanggal || !/^\d{4}-\d{2}-\d{2}$/.test(row.tanggal)) continue;
      const clientUid = `legacy-lkd-agenda-${row.user_id}-${row.client_id}`.slice(0, 98);
      const statusText = row.status || "Terjadwal";
      const isHoliday = /libur|cuti/i.test(statusText);
      if (!isDryRun) {
        const res = await dstPool.query(
          `INSERT INTO lkh_agendas (
            user_id, employee_id, title, description, event_date, category, status, is_holiday, client_uid
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
          ON CONFLICT (user_id, client_uid) DO NOTHING`,
          [
            target.mandaUserId,
            target.employeeId,
            (row.keterangan || statusText).slice(0, 250),
            row.keterangan,
            row.tanggal,
            isHoliday ? "holiday" : "kegiatan",
            statusText.slice(0, 75),
            isHoliday,
            clientUid,
          ]
        );
        stats.agendasMigrated += res.rowCount || 0;
      } else {
        stats.agendasMigrated += 1;
      }
    }

    // 6. Optional: Migrate sync_jadwal -> lkh_work_schedules
    if (includeJadwal) {
      const srcJadwal = await srcPool.query<{
        user_id: number;
        client_id: string;
        hari: string | null;
        jam_mulai: string | null;
        jam_selesai: string | null;
        mata_pelajaran: string | null;
        kelas: string | null;
        ruangan: string | null;
        is_deleted: boolean;
      }>(`SELECT user_id, client_id, hari, jam_mulai, jam_selesai, mata_pelajaran, kelas, ruangan, is_deleted FROM sync_jadwal WHERE COALESCE(is_deleted, false) = false`);
      stats.workSchedulesSource = srcJadwal.rowCount || 0;

      for (const row of srcJadwal.rows) {
        const target = userMapping.get(row.user_id);
        const dow = HARI_TO_DOW[String(row.hari || "").toLowerCase().trim()];
        if (!target || !dow) continue;
        const clientUid = `legacy-lkd-jadwal-${row.user_id}-${row.client_id}`.slice(0, 98);
        const title = [row.mata_pelajaran, row.kelas ? `(${row.kelas})` : ""].filter(Boolean).join(" ") || "Kegiatan Terjadwal";
        if (!isDryRun) {
          const res = await dstPool.query(
            `INSERT INTO lkh_work_schedules (
              user_id, employee_id, day_of_week, schedule_type, shift_name, location, start_time, end_time, activity_title, client_uid
            ) VALUES ($1, $2, $3, 'rutin', 'Migrasi LKD', $4, $5, $6, $7, $8)
            ON CONFLICT (user_id, client_uid) DO NOTHING`,
            [
              target.mandaUserId,
              target.employeeId,
              dow,
              row.ruangan,
              (row.jam_mulai || "07:30").slice(0, 10),
              (row.jam_selesai || "09:00").slice(0, 10),
              title.slice(0, 250),
              clientUid,
            ]
          );
          stats.workSchedulesMigrated += res.rowCount || 0;
        } else {
          stats.workSchedulesMigrated += 1;
        }
      }
    }

    // 7. Migrate master_referensi (tugas -> global templates) & master_kalender -> school_events if non-duplicate
    const srcRef = await srcPool.query<{ id: number; jenis: string; nilai: string }>(`SELECT id, jenis, nilai FROM master_referensi ORDER BY id ASC`);
    for (const row of srcRef.rows) {
      if (row.jenis === "tugas" && row.nilai?.trim()) {
        const clientUid = `legacy-lkd-ref-${row.id}`;
        if (!isDryRun) {
          const res = await dstPool.query(
            `INSERT INTO lkh_templates (
              user_id, is_global, title, category, uraian_format, example_output, is_active, client_uid
            ) VALUES (NULL, true, $1, 'Tugas Tambahan', $2, 'Laporan / Dokumentasi', true, $3)
            ON CONFLICT (COALESCE("user_id", '__global__'), "client_uid") DO NOTHING`,
            [row.nilai.trim().slice(0, 250), `Melaksanakan tugas ${row.nilai.trim()}.`, clientUid]
          );
          stats.masterReferensiMigrated += res.rowCount || 0;
        } else {
          stats.masterReferensiMigrated += 1;
        }
      }
    }

    const srcMasterKal = await srcPool.query<{
      id: number;
      tanggal_mulai: string;
      tanggal_selesai: string | null;
      status: string;
      keterangan: string | null;
    }>(`SELECT id, tanggal_mulai, tanggal_selesai, status, keterangan FROM master_kalender ORDER BY id ASC`);
    for (const mk of srcMasterKal.rows) {
      if (!mk.tanggal_mulai || !/^\d{4}-\d{2}-\d{2}$/.test(mk.tanggal_mulai)) continue;
      const title = (mk.keterangan || mk.status || "Agenda LKD").trim().slice(0, 250);
      const isHoliday = /libur|cuti/i.test(mk.status || "");
      const existing = await dstPool.query(
        `SELECT id FROM school_events WHERE event_date = $1 AND title = $2 LIMIT 1`,
        [mk.tanggal_mulai, title]
      );
      if ((existing.rowCount || 0) === 0) {
        if (!isDryRun) {
          await dstPool.query(
            `INSERT INTO school_events (title, description, event_date, end_date, category, academic_year)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [
              title,
              `Migrasi Kalender LKD (${mk.status})`,
              mk.tanggal_mulai,
              mk.tanggal_selesai && mk.tanggal_selesai !== mk.tanggal_mulai ? mk.tanggal_selesai : null,
              isHoliday ? "holiday" : "kegiatan",
              "Migrasi-LKD",
            ]
          );
        }
        stats.masterKalenderMigrated += 1;
      }
    }

    if (!isDryRun) {
      await dstPool.query("COMMIT");
    }

    console.log("\n📊 RINGKASAN MIGRASI:");
    console.table(stats);

    if (unlinkedReports.length > 0) {
      console.log(`\n⚠️  Pegawai di MandaApp yang belum menautkan akun login (${unlinkedReports.length}):`);
      unlinkedReports.slice(0, 20).forEach((l) => console.log(l));
      console.log("   -> Minta pegawai menautkan NIP di Profil MandaApp, lalu jalankan ulang script ini (idempoten).");
    }
    if (orphanReports.length > 0) {
      console.log(`\n⚠️  User LKD yang NIP-nya tidak ditemukan di tabel employees MandaApp (${orphanReports.length}):`);
      orphanReports.slice(0, 20).forEach((l) => console.log(l));
    }

    console.log(
      isDryRun
        ? "\n✅ DRY-RUN selesai. Tidak ada data yang ditulis. Jalankan dengan --execute untuk menerapkan migrasi."
        : "\n✅ MIGRASI SELESAI dan di-commit dengan aman."
    );
  } catch (err) {
    if (!isDryRun) {
      await dstPool.query("ROLLBACK").catch(() => {});
    }
    console.error("❌ Migrasi gagal dan telah di-rollback:", err);
    process.exitCode = 1;
  } finally {
    await srcPool.end();
    await dstPool.end();
  }
}

main();
