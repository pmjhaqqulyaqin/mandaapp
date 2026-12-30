import express from 'express';
import cors from 'cors';
import compression from 'compression';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import pinoHttp from 'pino-http';
import path from 'path';
import dotenv from 'dotenv';
import fs from 'fs';
import logger from './lib/logger';


import { authHandler } from './modules/auth';
import { nativeAuthRoutes } from './modules/auth/native';
import { studentRoutes } from './modules/students/routes';
import { newsRoutes } from './modules/news/routes';
import { eofficeRouter } from './modules/eoffice/routes';
import { schedulesRoutes } from './modules/schedules/routes';
import { cardsRoutes } from './modules/cards/routes';
import { galleryRoutes } from './modules/gallery/routes';
import { contactsRoutes } from './modules/contacts/routes';
import { settingsRoutes } from './modules/settings/routes';
import { usersRoutes } from './modules/users/routes';
import pagesRoutes from './modules/pages';
import menusRoutes from './modules/menus';
import { systemRoutes } from './modules/system/routes';

import classesRoutes from './modules/classes/routes';
import employeesRoutes from './modules/employees/routes';
import { ptspRoutes } from './modules/ptsp/routes';
import { eventsRoutes } from './modules/events/routes';
import { nisRoutes } from './modules/nis/routes';
import { examRoutes } from './modules/exams/routes';
import { ppdbRoutes } from './modules/ppdb/routes';
import { attendanceRoutes } from './modules/attendance/routes';
import { jurnalRoutes } from './modules/jurnal/routes';
import analyticsRoutes from './modules/analytics/routes';
import { parentPortalRoutes } from './modules/parent-portal/routes';
import { kbmRoutes } from './modules/kbm/routes';
import { tracerRoutes } from './modules/tracer/routes';
import mutationRoutes from './modules/mutation';
import { teacherDutiesRouter } from './modules/teacher-duties/routes';
import { subjectRoutes } from './modules/subjects';
import { announcementsRoutes } from './modules/announcements/routes';
import { downloadsRoutes } from './modules/downloads/routes';
import { integrationsRoutes } from './modules/integrations/routes';
import { raporRoutes } from './modules/rapor/routes';
import { lkhRoutes } from './modules/lkh/routes';
import { externalAttendanceRoutes } from './modules/external-attendance/routes';
import waRoutes from './modules/wa/routes';
import komiteRoutes from './modules/komite/routes';
import { kesiswaanBkRoutes, publicBkRoutes } from './modules/kesiswaan-bk/routes';
import { ensureKbkTables } from './modules/kesiswaan-bk/migrate';
import { guruWaliRoutes, publicGuruWaliRoutes } from './modules/guru-wali/routes';
import { ensureGuruWaliTables } from './modules/guru-wali/migrate';
import { ensureRoleAndEmployeeSyncMigration } from './db/roleMigration';
import { ensureAcademicPeriodsMaster } from './db/academicPeriodMigration';
import { academicPeriodsRouter, academicYearsAliasRouter } from './modules/academic-periods/routes';

dotenv.config();

const app = express();
app.use(compression());
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
const PORT = process.env.PORT || 3001;

// Ensure uploads directory exists
const uploadDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
  logger.info({ path: uploadDir }, 'Created missing uploads directory');
}

// HTTP request logging (structured JSON in production)
app.use(pinoHttp({
  logger,
  autoLogging: {
    ignore: (req) => {
      // Don't log health checks and static assets
      const url = (req as any).url || '';
      return url === '/health' || url.startsWith('/uploads/');
    },
  },
  // Don't log request/response bodies
  serializers: {
    req: (req) => ({
      method: req.method,
      url: req.url,
      remoteAddress: req.remoteAddress,
    }),
    res: (res) => ({ statusCode: res.statusCode }),
  },
}));

// Trust proxy is required for 'Secure' cookies to work when running behind 
// Railway's or Vercel's reverse proxy (use number = hops, not boolean)
app.set('trust proxy', 1);

// Global rate limiting — 200 requests per 15 minutes per IP
// Exclude /api/external-attendance which applies dedicated per-userId limiting for simultaneous field check-ins
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.path.startsWith('/api/external-attendance'),
  message: { error: 'Terlalu banyak request. Silakan coba lagi nanti.' },
  validate: { trustProxy: false },
});
app.use(globalLimiter);

// Stricter rate limit for public form submissions (PPDB, contacts)
const formLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: { error: 'Terlalu banyak percobaan pengiriman. Silakan coba lagi dalam 15 menit.' },
  validate: { trustProxy: false },
});
app.use('/api/ppdb/daftar', formLimiter);
app.use('/api/contacts', formLimiter);
app.use('/api/bk-public', formLimiter);
app.use('/api/gw-public', formLimiter);

// Stricter rate limit for auth endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: 'Terlalu banyak percobaan login. Silakan coba lagi dalam 15 menit.' },
  validate: { trustProxy: false },
});
app.use('/api/auth', authLimiter);
app.use('/api/native-auth', authLimiter);
app.use('/api/parent-portal/login', authLimiter);

// Rate limit for self-update endpoints (public, modifies student data)
const selfUpdateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Terlalu banyak percobaan update data. Silakan coba lagi dalam 15 menit.' },
  validate: { trustProxy: false },
});
app.use('/api/students/self-update', selfUpdateLimiter);

// Rate limit for integration sync endpoints (heavy DB queries)
const syncLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: { error: 'Too many sync requests. Please try again later.' },
  validate: { trustProxy: false },
});
app.use('/api/integrations/v1', syncLimiter);

app.use(cors({
  origin: (origin, callback) => {
    const isProd = process.env.NODE_ENV === 'production';
    const allowedOrigins = [
      process.env.FRONTEND_URL?.replace(/\/+$/, ''),
      process.env.APP_URL?.replace(/\/+$/, ''),
      process.env.BETTER_AUTH_URL?.replace(/\/+$/, '').replace(/\/api\/auth$/, ''),
      'https://mandualotim.sch.id',
      'https://app.mandualotim.sch.id',
      ...(!isProd
        ? [
            'http://localhost:5173',
            'http://localhost:5174',
            'http://mandualotim.sch.id',
            'http://app.mandualotim.sch.id',
          ]
        : []),
    ].filter(Boolean) as string[];

    // Allow requests with no origin (same-origin via Nginx proxy, curl, etc.)
    if (!origin) return callback(null, true);

    if (allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  allowedHeaders: ['Content-Type', 'Authorization', 'Accept', 'X-Device-Key-Id'],
  credentials: true
}));

app.use(express.json({ limit: '5mb' }));
// On-the-fly thumbnail generator with disk cache (reduces ~900KB → ~40KB per image)
const thumbCacheDir = path.join(process.cwd(), 'uploads', 'thumbs');
if (!fs.existsSync(thumbCacheDir)) fs.mkdirSync(thumbCacheDir, { recursive: true });

app.get('/uploads/thumb/:filename', async (req, res) => {
  try {
    // SEC-01: Sanitize filename to prevent path traversal
    const rawFilename = req.params.filename;
    if (!rawFilename || rawFilename.includes('..') || rawFilename.includes('/') || rawFilename.includes('\\') || rawFilename.includes('\0')) {
      return res.status(400).send('Invalid filename');
    }
    // Only allow image extensions
    if (!/\.(jpg|jpeg|png|gif|webp|svg)$/i.test(rawFilename)) {
      return res.status(400).send('Invalid file type');
    }

    const width = Math.min(parseInt(req.query.w as string) || 400, 800);
    const cacheKey = `${width}_${rawFilename.replace(/\.[^.]+$/, '')}.webp`;
    const cachePath = path.join(thumbCacheDir, cacheKey);

    // Serve from disk cache if available
    if (fs.existsSync(cachePath)) {
      res.setHeader('Content-Type', 'image/webp');
      res.setHeader('Cache-Control', 'public, max-age=2592000, immutable');
      return res.sendFile(cachePath);
    }

    const sharp = (await import('sharp')).default;
    const uploadsDir = path.join(process.cwd(), 'uploads');
    const filePath = path.resolve(uploadsDir, rawFilename);

    // Double-check: resolved path must stay within uploads directory
    if (!filePath.startsWith(uploadsDir + path.sep) && filePath !== uploadsDir) {
      return res.status(400).send('Invalid filename');
    }

    if (!fs.existsSync(filePath)) {
      return res.status(404).send('Not found');
    }
    const buffer = await sharp(filePath)
      .resize(width, undefined, { withoutEnlargement: true })
      .webp({ quality: 75 })
      .toBuffer();

    // Save to disk cache (fire-and-forget)
    fs.writeFile(cachePath, buffer, () => {});

    res.setHeader('Content-Type', 'image/webp');
    res.setHeader('Cache-Control', 'public, max-age=2592000, immutable'); // 30 days
    res.send(buffer);
  } catch (err) {
    logger.error({ err }, 'Thumbnail generation failed');
    res.status(500).send('Thumbnail generation failed');
  }
});

app.use('/uploads', express.static(path.join(process.cwd(), 'uploads'), {
  maxAge: '30d',
  setHeaders: (res, filePath) => {
    const lower = filePath.toLowerCase();
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (lower.endsWith('.pdf')) {
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', 'inline; filename="' + path.basename(filePath) + '"');
    } else if (/\.(html|htm|js|mjs)$/i.test(lower)) {
      res.setHeader('Content-Disposition', 'attachment; filename="' + path.basename(filePath) + '"');
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    } else if (/\.(svg|xml)$/i.test(lower)) {
      res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; script-src 'none'; object-src 'none'");
    }
  }
}));

// Auth handler
app.all("/api/auth/*", authHandler);
app.use("/api/native-auth", nativeAuthRoutes);

// API Routes
app.use("/api/students", studentRoutes);
app.use("/api/news", newsRoutes);
app.use('/api/eoffice', eofficeRouter);
app.use("/api/schedules", schedulesRoutes);
app.use("/api/cards", cardsRoutes);
app.use("/api/gallery", galleryRoutes);
app.use("/api/contacts", contactsRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/users", usersRoutes);
app.use("/api/pages", pagesRoutes);
app.use("/api/menus", menusRoutes);
app.use("/api/system", systemRoutes);

import { ijazahRoutes } from './modules/ijazah/routes';

app.use("/api/classes", classesRoutes);
app.use("/api/employees", employeesRoutes);
app.use("/api/ptsp", ptspRoutes);
app.use("/api/events", eventsRoutes);
app.use("/api/academic-periods", academicPeriodsRouter);
app.use("/api/academic-years", academicYearsAliasRouter);
app.use("/api/nis", nisRoutes);
app.use("/api/exams", examRoutes);
app.use("/api/ppdb", ppdbRoutes);
app.use("/api/ijazah", ijazahRoutes);
app.use("/api/attendance", attendanceRoutes);
app.use("/api/wa", waRoutes);
app.use("/api/jurnal", jurnalRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/parent-portal", parentPortalRoutes);
app.use("/api/kbm", kbmRoutes);
app.use("/api/tracer", tracerRoutes);
app.use("/api/mutations", mutationRoutes);
app.use("/api/teacher-duties", teacherDutiesRouter);
app.use("/api/subjects", subjectRoutes);
app.use("/api/announcements", announcementsRoutes);
app.use("/api/downloads", downloadsRoutes);
app.use("/api/integrations", integrationsRoutes);
app.use("/api/rapor", raporRoutes);
app.use("/api/lkh", lkhRoutes);
app.use("/api/external-attendance", externalAttendanceRoutes);
app.use("/api/komite", komiteRoutes);
app.use("/api/kesiswaan-bk", kesiswaanBkRoutes);
app.use("/api/bk-public", publicBkRoutes);
app.use("/api/guru-wali", guruWaliRoutes);
app.use("/api/gw-public", publicGuruWaliRoutes);

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

import { db } from './db';
import { ensureKomiteTables } from './db/komiteMigration';
import { ensureJurnalAndRaporIntegrity } from './db/jurnalRaporMigration';
import { ensureEofficePma12Tables } from './db/eofficeMigration';
import { ensureExternalAttendanceTables } from './db/extAttendanceMigration';
import { ensureEmployeeOwnershipPortability } from './db/employeePortabilityMigration';
import { ExternalAttendanceService } from './modules/external-attendance/service';
import { ensureMutasiArchitectureAndReconcileV3, ensureMutasiSchemaColumns } from './db/mutasiMigration';
import { reconcileMutasiPeriodData } from './db/kelasRombelMigration';
import { sql } from 'drizzle-orm';

async function runMigrationStep(name: string, fn: () => Promise<void>) {
  try {
    await fn();
  } catch (err) {
    logger.error({ err, step: name }, `Auto-migration step failed: ${name}`);
  }
}

async function runAutoMigration() {
  try {
    const cols = [
      'headmaster_signature_url',
      'kemenag_logo_url',
      'school_stamp_url',
      'custom_template_horizontal_front_url',
      'custom_template_horizontal_back_url',
      'custom_template_vertical_front_url',
      'custom_template_vertical_back_url'
    ];
    
    // Check if table exists first
    const tableCheck = await db.execute(sql`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_name = 'card_settings'
      );
    `);
    
    // tableCheck.rows is where PostgreSQL puts the results
    const rows = (tableCheck as any).rows || tableCheck;
    if (rows[0] && rows[0].exists) {
      logger.info("Checking card_settings table schema...");
      for (const col of cols) {
        try {
          await db.execute(sql.raw(`ALTER TABLE "card_settings" ADD COLUMN IF NOT EXISTS "${col}" text;`));
        } catch (err: any) {
          // Ignore if column already exists (in case IF NOT EXISTS isn't supported on old PG)
        }
      }
      logger.info("Schema check completed.");
    }

    logger.info("Checking master_subjects table...");
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "master_subjects" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "kode" varchar(20) NOT NULL UNIQUE,
        "nama" varchar(150) NOT NULL,
        "short_name" varchar(50),
        "kelompok" varchar(50) DEFAULT 'Kelompok A (Umum)',
        "is_active" boolean DEFAULT true,
        "max_jam_ke" integer,
        "min_jam_ke" integer,
        "allow_single_split" boolean DEFAULT false,
        "is_heavy" boolean DEFAULT false,
        "custom_split_rule" jsonb,
        "order_num" integer DEFAULT 0,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);
    // MIGRATION SCRIPT: Move data to master_subjects
    try {
      // 1. Migrate kbm_subjects
      const hasKbm = await db.execute(sql`SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'kbm_subjects');`);
      if (((hasKbm as any).rows || hasKbm)[0]?.exists) {
        logger.info("Migrating kbm_subjects data to master_subjects...");
        await db.execute(sql`
          INSERT INTO "master_subjects" (id, kode, nama, is_active, max_jam_ke, min_jam_ke, allow_single_split, is_heavy, custom_split_rule)
          SELECT id, kode, nama, is_active, max_jam_ke, min_jam_ke, allow_single_split, is_heavy, custom_split_rule
          FROM "kbm_subjects"
          ON CONFLICT (kode) DO NOTHING;
        `);
      }

      // 2. Migrate ijazah_subjects (match by name or generate code)
      const hasIjazah = await db.execute(sql`SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'ijazah_subjects');`);
      if (((hasIjazah as any).rows || hasIjazah)[0]?.exists) {
        logger.info("Migrating ijazah_subjects data to master_subjects...");
        const ijazahRes = await db.execute(sql`SELECT * FROM "ijazah_subjects"`);
        const ijazahRows = (ijazahRes as any).rows || ijazahRes;
        
        for (const row of ijazahRows) {
          const exists = await db.execute(sql`SELECT id FROM "master_subjects" WHERE nama = ${row.name}`);
          const existsRows = (exists as any).rows || exists;
          if (existsRows.length > 0) {
             const masterId = existsRows[0].id;
             await db.execute(sql`UPDATE "master_subjects" SET short_name = ${row.short_name}, kelompok = ${row.group}, order_num = ${row.order_num} WHERE id = ${masterId}`);
             
             // Check if mappings exist before update
             const hasMap = await db.execute(sql`SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'ijazah_subject_mappings');`);
             if (((hasMap as any).rows || hasMap)[0]?.exists) {
               await db.execute(sql`UPDATE "ijazah_subject_mappings" SET subject_id = ${masterId} WHERE subject_id = ${row.id}`);
             }
             const hasGrades = await db.execute(sql`SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'ijazah_grades');`);
             if (((hasGrades as any).rows || hasGrades)[0]?.exists) {
               await db.execute(sql`UPDATE "ijazah_grades" SET subject_id = ${masterId} WHERE subject_id = ${row.id}`);
             }
             await db.execute(sql`DELETE FROM "ijazah_subjects" WHERE id = ${row.id}`);
          } else {
             let code = row.short_name || row.name.substring(0, 3).toUpperCase() + Math.floor(Math.random() * 1000);
             let suffix = 1;
             while (true) {
               const codeExists = await db.execute(sql`SELECT id FROM "master_subjects" WHERE kode = ${code}`);
               if (((codeExists as any).rows || codeExists).length === 0) break;
               code = code + suffix;
               suffix++;
             }
             const newIdRes = await db.execute(sql`
               INSERT INTO "master_subjects" (kode, nama, short_name, kelompok, order_num, is_active)
               VALUES (${code}, ${row.name}, ${row.short_name}, ${row.group}, ${row.order_num}, ${row.is_active})
               RETURNING id
             `);
             const newId = ((newIdRes as any).rows || newIdRes)[0].id;
             
             const hasMap = await db.execute(sql`SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'ijazah_subject_mappings');`);
             if (((hasMap as any).rows || hasMap)[0]?.exists) {
               await db.execute(sql`UPDATE "ijazah_subject_mappings" SET subject_id = ${newId} WHERE subject_id = ${row.id}`);
             }
             const hasGrades = await db.execute(sql`SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'ijazah_grades');`);
             if (((hasGrades as any).rows || hasGrades)[0]?.exists) {
               await db.execute(sql`UPDATE "ijazah_grades" SET subject_id = ${newId} WHERE subject_id = ${row.id}`);
             }
             await db.execute(sql`DELETE FROM "ijazah_subjects" WHERE id = ${row.id}`);
          }
        }
      }

      // 3. Migrate jurnal_mapel_codes
      const hasJurnal = await db.execute(sql`SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'jurnal_mapel_codes');`);
      if (((hasJurnal as any).rows || hasJurnal)[0]?.exists) {
        logger.info("Migrating jurnal_mapel_codes data to master_subjects...");
        const jurnalRes = await db.execute(sql`SELECT * FROM "jurnal_mapel_codes"`);
        const jurnalRows = (jurnalRes as any).rows || jurnalRes;
        for (const row of jurnalRows) {
          const exists = await db.execute(sql`SELECT id FROM "master_subjects" WHERE kode = ${row.kode}`);
          if (((exists as any).rows || exists).length === 0) {
             await db.execute(sql`INSERT INTO "master_subjects" (kode, nama) VALUES (${row.kode}, ${row.subject_name})`);
          }
          await db.execute(sql`DELETE FROM "jurnal_mapel_codes" WHERE id = ${row.id}`);
        }
      }
    } catch (migErr) {
      logger.error({ err: migErr }, "Data migration to master_subjects failed");
    }

    // Auto-create Ijazah tables if they don't exist
    logger.info("Checking ijazah tables...");
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "ijazah_subjects" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "name" varchar(150) NOT NULL,
        "group" varchar(50) NOT NULL,
        "order_num" integer DEFAULT 0,
        "is_active" boolean DEFAULT true,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "ijazah_settings" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "academic_year_id" uuid NOT NULL,
        "report_weight" integer DEFAULT 60,
        "exam_weight" integer DEFAULT 40,
        "is_active" boolean DEFAULT true,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "ijazah_grades" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "student_id" uuid NOT NULL,
        "subject_id" uuid NOT NULL,
        "semester_1" integer,
        "semester_2" integer,
        "semester_3" integer,
        "semester_4" integer,
        "semester_5" integer,
        "exam_score" integer,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);
    // FK constraints (idempotent)
    try {
      await db.execute(sql`
        DO $$ BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ijazah_settings_academic_year_id_academic_years_id_fk') THEN
            ALTER TABLE "ijazah_settings" ADD CONSTRAINT "ijazah_settings_academic_year_id_academic_years_id_fk"
              FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE no action ON UPDATE no action;
          END IF;
          IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ijazah_grades_student_id_student_profiles_id_fk') THEN
            ALTER TABLE "ijazah_grades" ADD CONSTRAINT "ijazah_grades_student_id_student_profiles_id_fk"
              FOREIGN KEY ("student_id") REFERENCES "public"."student_profiles"("id") ON DELETE cascade ON UPDATE no action;
          END IF;
          IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ijazah_grades_subject_id_ijazah_subjects_id_fk') THEN
            ALTER TABLE "ijazah_grades" ADD CONSTRAINT "ijazah_grades_subject_id_ijazah_subjects_id_fk"
              FOREIGN KEY ("subject_id") REFERENCES "public"."ijazah_subjects"("id") ON DELETE cascade ON UPDATE no action;
          END IF;
        END $$;
      `);
    } catch (fkErr) {
      logger.warn({ err: fkErr }, "FK constraint setup (non-critical)");
    }
    logger.info("Ijazah tables ready.");

    // Auto-create ijazah_subject_mappings table
    logger.info("Checking ijazah_subject_mappings table...");
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "ijazah_subject_mappings" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "subject_id" uuid NOT NULL,
        "class_ids" jsonb DEFAULT '[]'::jsonb,
        "sem1" boolean DEFAULT false,
        "sem2" boolean DEFAULT false,
        "sem3" boolean DEFAULT false,
        "sem4" boolean DEFAULT false,
        "sem5" boolean DEFAULT false,
        "um" boolean DEFAULT false,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);
    // Add semester column if missing (backward compat)
    try {
      await db.execute(sql.raw(`ALTER TABLE "ijazah_subjects" ADD COLUMN IF NOT EXISTS "semester" varchar(20) DEFAULT 'global';`));
    } catch (e) { /* already exists */ }
    // FK for mappings
    try {
      await db.execute(sql`
        DO $$ BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ijazah_subject_mappings_subject_id_ijazah_subjects_id_fk') THEN
            ALTER TABLE "ijazah_subject_mappings" ADD CONSTRAINT "ijazah_subject_mappings_subject_id_ijazah_subjects_id_fk"
              FOREIGN KEY ("subject_id") REFERENCES "public"."ijazah_subjects"("id") ON DELETE cascade ON UPDATE no action;
          END IF;
        END $$;
      `);
    } catch (fkErr) {
      logger.warn({ err: fkErr }, "Mapping FK setup (non-critical)");
    }
    logger.info("ijazah_subject_mappings table ready.");

    // Auto-create Attendance tables
    logger.info("Checking attendance tables...");
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "attendance_records" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "student_id" uuid NOT NULL REFERENCES "student_profiles"("id") ON DELETE CASCADE,
        "class_id" uuid REFERENCES "classes"("id"),
        "date" date NOT NULL,
        "check_in" time,
        "check_out" time,
        "status" varchar(20) NOT NULL,
        "method" varchar(20) DEFAULT 'manual',
        "note" text,
        "recorded_by" text REFERENCES "user"("id"),
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now(),
        UNIQUE("student_id", "date")
      );
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "attendance_settings" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "academic_year_id" uuid REFERENCES "academic_years"("id"),
        "check_in_time" time NOT NULL DEFAULT '06:30',
        "late_time" time NOT NULL DEFAULT '07:30',
        "check_out_time" time NOT NULL DEFAULT '13:00',
        "is_active" boolean DEFAULT true,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);
    // Create indexes for attendance performance
    try {
      await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance_records(date);`);
      await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_attendance_student ON attendance_records(student_id);`);
      await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_attendance_class ON attendance_records(class_id);`);
      await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_attendance_status ON attendance_records(status);`);
    } catch (idxErr) { /* indexes may already exist */ }
    // Seed default settings if empty
    try {
      const settingsCheck = await db.execute(sql`SELECT COUNT(*) as c FROM attendance_settings;`);
      const rows = (settingsCheck as any).rows || settingsCheck;
      if (rows[0] && (Number(rows[0].c) === 0 || Number(rows[0].count) === 0)) {
        await db.execute(sql`
          INSERT INTO attendance_settings (id, check_in_time, late_time, check_out_time, is_active)
          VALUES (gen_random_uuid(), '06:30', '07:30', '13:00', true);
        `);
        logger.info("Seeded default attendance settings (06:30 / 07:30 / 13:00)");
      }
    } catch (seedErr) { /* non-critical */ }
    logger.info("Attendance tables ready.");

    // Auto-create Jurnal Mengajar tables
    logger.info("Checking jurnal mengajar tables...");
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "teaching_subjects" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "employee_id" uuid NOT NULL REFERENCES "employees"("id") ON DELETE CASCADE,
        "class_id" uuid NOT NULL REFERENCES "classes"("id"),
        "subject_name" varchar(150) NOT NULL,
        "day_of_week" integer NOT NULL,
        "jam_ke" varchar(20),
        "waktu_mulai" time,
        "waktu_selesai" time,
        "semester" varchar(10) DEFAULT 'ganjil',
        "tahun_ajaran" varchar(20),
        "is_active" boolean DEFAULT true,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "jurnal_entries" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "teaching_subject_id" uuid REFERENCES "teaching_subjects"("id"),
        "teacher_id" uuid NOT NULL REFERENCES "employees"("id"),
        "class_id" uuid NOT NULL REFERENCES "classes"("id"),
        "subject_name" varchar(150) NOT NULL,
        "date" date NOT NULL,
        "jam_ke" varchar(20),
        "waktu_mulai" time,
        "waktu_selesai" time,
        "link_rpp" text,
        "materi_pembelajaran" text,
        "metode" varchar(255),
        "capaian_pembelajaran" text,
        "kendala_dan_solusi" text,
        "catatan" text,
        "evaluasi" text,
        "jumlah_hadir" integer DEFAULT 0,
        "jumlah_izin" integer DEFAULT 0,
        "jumlah_sakit" integer DEFAULT 0,
        "jumlah_alpa" integer DEFAULT 0,
        "total_siswa" integer DEFAULT 0,
        "status" varchar(20) DEFAULT 'draft',
        "approved_by" text REFERENCES "user"("id"),
        "approved_at" timestamp,
        "rejection_note" text,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "jurnal_student_attendance" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "jurnal_entry_id" uuid NOT NULL REFERENCES "jurnal_entries"("id") ON DELETE CASCADE,
        "student_id" uuid NOT NULL REFERENCES "student_profiles"("id"),
        "status" varchar(20) NOT NULL,
        "note" text,
        "created_at" timestamp DEFAULT now()
      );
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "jurnal_attachments" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "jurnal_entry_id" uuid NOT NULL REFERENCES "jurnal_entries"("id") ON DELETE CASCADE,
        "file_type" varchar(20) NOT NULL,
        "file_url" varchar(500) NOT NULL,
        "file_name" varchar(255),
        "file_size" integer,
        "caption" text,
        "created_at" timestamp DEFAULT now()
      );
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "jurnal_templates" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "teacher_id" uuid NOT NULL REFERENCES "employees"("id"),
        "subject_name" varchar(150) NOT NULL,
        "title" varchar(255) NOT NULL,
        "content" text NOT NULL,
        "usage_count" integer DEFAULT 0,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);
    try {
      await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_jurnal_date ON jurnal_entries(date);`);
      await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_jurnal_teacher ON jurnal_entries(teacher_id);`);
      await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_jurnal_class ON jurnal_entries(class_id);`);
      await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_jurnal_status ON jurnal_entries(status);`);
      await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_teaching_employee ON teaching_subjects(employee_id);`);
      await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_teaching_day ON teaching_subjects(day_of_week);`);
    } catch (idxErr) { /* indexes may already exist */ }
    logger.info("Jurnal mengajar tables ready.");

    // Add kode_guru column to employees if not exists
    await db.execute(sql`ALTER TABLE employees ADD COLUMN IF NOT EXISTS kode_guru VARCHAR(10);`);

    // Create jurnal_mapel_codes table
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS jurnal_mapel_codes (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        kode VARCHAR(10) NOT NULL UNIQUE,
        subject_name VARCHAR(150) NOT NULL,
        created_at TIMESTAMP DEFAULT now(),
        updated_at TIMESTAMP DEFAULT now()
      );
    `);
    // Seed default mapel codes if table is empty
    const mapelCount = await db.execute(sql`SELECT COUNT(*) as cnt FROM jurnal_mapel_codes`);
    if (Number((mapelCount as any).rows?.[0]?.cnt || 0) === 0) {
      await db.execute(sql`
        INSERT INTO jurnal_mapel_codes (kode, subject_name) VALUES
        ('A','Al-Quran Hadits'),('B','Fikih'),('C','Akidah Akhlak'),('D','SKI'),
        ('E','Bahasa Arab'),('F','Pendidikan Pancasila'),('G','Bahasa Indonesia'),
        ('H','Bahasa Inggris'),('I','Matematika'),('J','Sejarah'),('K','Penjaskes'),
        ('L','Seni Budaya'),('M','Prakarya dan Kewirausahaan'),('N','Ilmu Tafsir'),
        ('O','Ilmu Hadits'),('P','Ushul Fikih'),('Q','Ekonomi'),('R','Geografi'),
        ('S','Sosiologi'),('T','Fisika'),('U','Kimia'),('V','Biologi'),
        ('W','Informatika'),('X','Bimbingan Konseling'),('Y','Tahfidz'),('Z','Mulok')
        ON CONFLICT (kode) DO NOTHING;
      `);
      logger.info("Seeded default mapel codes.");
    }

    // ─── Parent Portal ─────────────────────────────────────────
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS parent_links (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
        student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
        relation VARCHAR(20) DEFAULT 'wali',
        phone VARCHAR(50),
        notification_email BOOLEAN DEFAULT true,
        notification_wa BOOLEAN DEFAULT false,
        initial_password VARCHAR(50),
        created_at TIMESTAMP DEFAULT now()
      );
    `);
    await db.execute(sql`ALTER TABLE parent_links ADD COLUMN IF NOT EXISTS initial_password VARCHAR(50);`);
    logger.info("Parent portal tables ready.");

    // ─── KBM (Pembagian Tugas Mengajar) tables ──────────────────
    logger.info("Checking KBM tables...");
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "kbm_subjects" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "kode" varchar(10) NOT NULL UNIQUE,
        "nama" varchar(150) NOT NULL,
        "is_active" boolean DEFAULT true,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "distribusi_jam" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "academic_year_id" uuid NOT NULL REFERENCES "academic_years"("id"),
        "semester" varchar(10) NOT NULL,
        "guru_id" uuid NOT NULL REFERENCES "employees"("id") ON DELETE CASCADE,
        "kelas_id" uuid NOT NULL REFERENCES "classes"("id"),
        "subject_id" uuid NOT NULL REFERENCES "kbm_subjects"("id"),
        "jumlah_jam" integer NOT NULL DEFAULT 0,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "tugas_tambahan_master" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "nama_tugas" varchar(150) NOT NULL,
        "kategori" varchar(50) NOT NULL,
        "default_setara_jam" integer DEFAULT 0,
        "is_active" boolean DEFAULT true,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "tugas_tambahan" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "academic_year_id" uuid NOT NULL REFERENCES "academic_years"("id"),
        "semester" varchar(10) NOT NULL,
        "guru_id" uuid NOT NULL REFERENCES "employees"("id") ON DELETE CASCADE,
        "master_id" uuid NOT NULL REFERENCES "tugas_tambahan_master"("id"),
        "keterangan" text,
        "setara_jam" integer NOT NULL,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "ruangan" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "nama" varchar(100) NOT NULL,
        "tipe" varchar(50) DEFAULT 'reguler',
        "kapasitas" integer DEFAULT 40,
        "is_active" boolean DEFAULT true,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);
    // Indexes for distribusi_jam
    try {
      await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_distribusi_ay ON distribusi_jam(academic_year_id, semester);`);
      await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_distribusi_guru ON distribusi_jam(guru_id);`);
      await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_tugas_ay ON tugas_tambahan(academic_year_id, semester);`);
      await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_tugas_guru ON tugas_tambahan(guru_id);`);
      await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS idx_distribusi_unique ON distribusi_jam(academic_year_id, semester, guru_id, kelas_id, subject_id);`);
    } catch (idxErr) { /* indexes may already exist */ }

    // Phase 2: kbm_jadwal staging table
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "kbm_jadwal" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "academic_year_id" uuid NOT NULL REFERENCES "academic_years"("id"),
        "semester" varchar(10) NOT NULL,
        "guru_id" uuid NOT NULL REFERENCES "employees"("id") ON DELETE CASCADE,
        "kelas_id" uuid NOT NULL REFERENCES "classes"("id"),
        "subject_id" uuid NOT NULL REFERENCES "kbm_subjects"("id"),
        "ruangan_id" uuid REFERENCES "ruangan"("id"),
        "day_of_week" integer NOT NULL,
        "jam_ke" integer NOT NULL,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);
    try {
      await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_kbm_jadwal_ay ON kbm_jadwal(academic_year_id, semester);`);
      await db.execute(sql`ALTER TABLE "teaching_subjects" ADD COLUMN IF NOT EXISTS "kbm_generated" boolean DEFAULT false;`);
    } catch (e) { /* column/index may already exist */ }

    // Fix kbm_jadwal.subject_id FK: was pointing to kbm_subjects, should point to master_subjects
    try {
      await db.execute(sql`ALTER TABLE "kbm_jadwal" DROP CONSTRAINT IF EXISTS "kbm_jadwal_subject_id_fkey";`);
      await db.execute(sql`ALTER TABLE "kbm_jadwal" DROP CONSTRAINT IF EXISTS "kbm_jadwal_subject_id_kbm_subjects_id_fk";`);
      await db.execute(sql`
        DO $$ BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.table_constraints
            WHERE constraint_name = 'kbm_jadwal_subject_id_master_subjects_id_fk'
            AND table_name = 'kbm_jadwal'
          ) THEN
            ALTER TABLE "kbm_jadwal" ADD CONSTRAINT "kbm_jadwal_subject_id_master_subjects_id_fk"
              FOREIGN KEY ("subject_id") REFERENCES "public"."master_subjects"("id") ON DELETE no action ON UPDATE no action;
          END IF;
        END $$;
      `);
    } catch (e) { /* constraint may already be correct */ }
    logger.info("KBM tables ready.");

    // Auto-create Mutation tables
    logger.info("Checking mutation tables...");
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "mutation_records" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "student_id" uuid NOT NULL REFERENCES "student_profiles"("id") ON DELETE CASCADE,
        "type" varchar(20) NOT NULL,
        "reason" text,
        "from_school" varchar(255),
        "to_school" varchar(255),
        "from_class" varchar(100),
        "to_class" varchar(100),
        "surat_number" varchar(100),
        "effective_date" date,
        "status" varchar(20) DEFAULT 'aktif',
        "document_url" varchar(500),
        "created_by" text REFERENCES "user"("id"),
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);
    logger.info("Mutation tables ready.");

    // Auto-create Teacher Duties tables
    logger.info("Checking teacher duties tables...");
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "master_duty_types" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "name" varchar(150) NOT NULL,
        "color" varchar(20) DEFAULT '#14b8a6',
        "icon" varchar(20) DEFAULT '📋',
        "is_active" boolean DEFAULT true,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);
    
    // Seed default master duty types if empty
    try {
      const dutyTypesCheck = await db.execute(sql`SELECT COUNT(*) as c FROM master_duty_types;`);
      const rows = (dutyTypesCheck as any).rows || dutyTypesCheck;
      if (rows[0] && (Number(rows[0].c) === 0 || Number(rows[0].count) === 0)) {
        await db.execute(sql`
          INSERT INTO "master_duty_types" (id, name, color, icon) VALUES 
          (gen_random_uuid(), 'Pembina Upacara', '#ef4444', '🇮🇩'),
          (gen_random_uuid(), 'Imtaq Pagi', '#10b981', '🕌'),
          (gen_random_uuid(), 'Piket Pagi', '#f59e0b', '🌅'),
          (gen_random_uuid(), 'Piket Guru', '#3b82f6', '👨‍🏫');
        `);
      }
    } catch (e) { /* ignore */ }

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "teacher_duties" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "duty_date" date NOT NULL,
        "teacher_id" uuid NOT NULL REFERENCES "employees"("id") ON DELETE CASCADE,
        "duty_type_id" uuid NOT NULL REFERENCES "master_duty_types"("id") ON DELETE CASCADE,
        "notes" text,
        "academic_year" varchar(20),
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);
    logger.info("Teacher duties tables ready.");

    // Auto-create Popup Announcements table
    logger.info("Checking popup_announcements table...");
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "popup_announcements" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "title" varchar(255) NOT NULL,
        "description" text,
        "type" varchar(30) NOT NULL DEFAULT 'image',
        "image_url" text,
        "link_url" text,
        "link_label" varchar(100),
        "is_active" boolean DEFAULT true,
        "start_date" timestamp,
        "end_date" timestamp,
        "priority" integer DEFAULT 0,
        "created_by" text,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);
    logger.info("Popup announcements table ready.");

    // Auto-create Downloads table
    logger.info("Checking downloads table...");
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "downloads" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "title" varchar(255) NOT NULL,
        "description" text,
        "file_name" varchar(255) NOT NULL,
        "file_path" text NOT NULL,
        "file_size" integer NOT NULL DEFAULT 0,
        "file_type" varchar(20) NOT NULL DEFAULT 'pdf',
        "category" varchar(50) NOT NULL DEFAULT 'pdf_documents',
        "download_count" integer NOT NULL DEFAULT 0,
        "is_published" boolean NOT NULL DEFAULT true,
        "uploaded_by" text REFERENCES "user"("id"),
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);
    logger.info("Downloads table ready.");

    // Auto-create Integration API table
    logger.info("Checking integration_apps table...");
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "integration_apps" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "name" varchar(150) NOT NULL,
        "api_key" varchar(100) UNIQUE NOT NULL,
        "is_active" boolean DEFAULT true,
        "created_by" text REFERENCES "user"("id"),
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);
    logger.info("Integration Apps table ready.");

    // Auto-create Kartu Login Peserta table
    logger.info("Checking exam_login_cards table...");
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "exam_login_cards" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "ujian_id" uuid NOT NULL REFERENCES "ujian"("id") ON DELETE cascade,
        "siswa_id" uuid NOT NULL REFERENCES "student_profiles"("id"),
        "ruang_id" uuid REFERENCES "ruang_ujian"("id") ON DELETE set null,
        "username" varchar(30) NOT NULL,
        "password" varchar(20) NOT NULL,
        "nomor_urut" integer NOT NULL,
        "created_at" timestamp DEFAULT now()
      );
    `);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_exam_login_cards_ujian_id ON exam_login_cards(ujian_id);`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_exam_login_cards_ruang_id ON exam_login_cards(ruang_id);`);
    logger.info("Exam Login Cards table ready.");

    // Auto-create LKH Generator columns & tables
    logger.info("Checking LKH Generator tables...");
    await db.execute(sql`ALTER TABLE "employees" ADD COLUMN IF NOT EXISTS "signature_url" text;`);
    await db.execute(sql`ALTER TABLE "employees" ADD COLUMN IF NOT EXISTS "phone" varchar(50);`);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "lkh_work_schedules" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
        "employee_id" uuid REFERENCES "employees"("id") ON DELETE SET NULL,
        "day_of_week" integer NOT NULL,
        "schedule_type" varchar(20) NOT NULL DEFAULT 'rutin',
        "shift_name" varchar(100),
        "unit_kerja" varchar(100),
        "location" varchar(150),
        "start_time" varchar(10) NOT NULL,
        "end_time" varchar(10) NOT NULL,
        "activity_title" varchar(255) NOT NULL,
        "description" text,
        "color" varchar(20) DEFAULT '#059669',
        "is_active" boolean NOT NULL DEFAULT true,
        "client_uid" varchar(100) NOT NULL,
        "server_version" integer NOT NULL DEFAULT 1,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now(),
        "deleted_at" timestamp
      );
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "lkh_additional_tasks" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
        "employee_id" uuid REFERENCES "employees"("id") ON DELETE SET NULL,
        "kbm_tugas_id" uuid REFERENCES "tugas_tambahan"("id") ON DELETE SET NULL,
        "nama_tugas" varchar(255) NOT NULL,
        "jabatan_terkait" varchar(150),
        "kategori" varchar(100) NOT NULL DEFAULT 'Tugas Tambahan',
        "periode" varchar(100),
        "start_date" date,
        "end_date" date,
        "responsibility_desc" text,
        "default_output" varchar(255),
        "status" varchar(30) NOT NULL DEFAULT 'berjalan',
        "day_patterns" jsonb DEFAULT '[]',
        "client_uid" varchar(100) NOT NULL,
        "server_version" integer NOT NULL DEFAULT 1,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now(),
        "deleted_at" timestamp
      );
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "lkh_templates" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "user_id" text REFERENCES "user"("id") ON DELETE CASCADE,
        "is_global" boolean NOT NULL DEFAULT false,
        "scope_role" varchar(50),
        "title" varchar(255) NOT NULL,
        "category" varchar(100) NOT NULL DEFAULT 'KBM',
        "uraian_format" text NOT NULL,
        "example_output" varchar(255),
        "is_active" boolean NOT NULL DEFAULT true,
        "usage_count" integer NOT NULL DEFAULT 0,
        "client_uid" varchar(100) NOT NULL,
        "server_version" integer NOT NULL DEFAULT 1,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now(),
        "deleted_at" timestamp
      );
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "lkh_agendas" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
        "employee_id" uuid REFERENCES "employees"("id") ON DELETE SET NULL,
        "title" varchar(255) NOT NULL,
        "description" text,
        "event_date" date NOT NULL,
        "end_date" date,
        "start_time" varchar(10),
        "end_time" varchar(10),
        "location" varchar(150),
        "category" varchar(80) NOT NULL DEFAULT 'Kegiatan',
        "status" varchar(80) NOT NULL DEFAULT 'Terjadwal',
        "is_holiday" boolean NOT NULL DEFAULT false,
        "reminder_minutes" integer,
        "client_uid" varchar(100) NOT NULL,
        "server_version" integer NOT NULL DEFAULT 1,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now(),
        "deleted_at" timestamp
      );
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "lkh_notes" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
        "employee_id" uuid REFERENCES "employees"("id") ON DELETE SET NULL,
        "note_date" date NOT NULL,
        "title" varchar(255) NOT NULL,
        "content" text NOT NULL,
        "category" varchar(100) NOT NULL DEFAULT 'Tugas Lainnya',
        "output_hint" varchar(255),
        "is_converted" boolean NOT NULL DEFAULT false,
        "converted_lkh_id" uuid,
        "client_uid" varchar(100) NOT NULL,
        "server_version" integer NOT NULL DEFAULT 1,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now(),
        "deleted_at" timestamp
      );
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "lkh_entries" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
        "employee_id" uuid REFERENCES "employees"("id") ON DELETE SET NULL,
        "entry_date" date NOT NULL,
        "group_label" varchar(100),
        "kegiatan" varchar(255) NOT NULL,
        "uraian" text NOT NULL,
        "output_text" varchar(500),
        "notes" text,
        "sort_order" integer NOT NULL DEFAULT 0,
        "status" varchar(20) NOT NULL DEFAULT 'saved',
        "verification_status" varchar(20) NOT NULL DEFAULT 'none',
        "verified_by" text REFERENCES "user"("id") ON DELETE SET NULL,
        "verified_at" timestamp,
        "verification_note" text,
        "source_type" varchar(30) NOT NULL DEFAULT 'manual',
        "source_ref_key" varchar(255),
        "client_uid" varchar(100) NOT NULL,
        "server_version" integer NOT NULL DEFAULT 1,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now(),
        "deleted_at" timestamp
      );
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "lkh_user_preferences" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "user_id" text NOT NULL UNIQUE REFERENCES "user"("id") ON DELETE CASCADE,
        "working_days_mode" varchar(20) NOT NULL DEFAULT 'mon_sat',
        "default_report_place" varchar(150),
        "supervisor_name" varchar(150),
        "supervisor_nip" varchar(50),
        "unit_kerja" varchar(150),
        "signature_url" text,
        "custom_categories" jsonb DEFAULT '[]',
        "agenda_statuses" jsonb DEFAULT '[]',
        "updated_at" timestamp DEFAULT now()
      );
    `);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_lkh_entries_user_date" ON "lkh_entries" ("user_id", "entry_date");`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_lkh_entries_employee_date" ON "lkh_entries" ("employee_id", "entry_date");`);
    await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS "uq_lkh_entries_user_client_uid" ON "lkh_entries" ("user_id", "client_uid");`);
    await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS "uq_lkh_work_schedules_user_client_uid" ON "lkh_work_schedules" ("user_id", "client_uid");`);
    await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS "uq_lkh_additional_tasks_user_client_uid" ON "lkh_additional_tasks" ("user_id", "client_uid");`);
    await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS "uq_lkh_agendas_user_client_uid" ON "lkh_agendas" ("user_id", "client_uid");`);
    await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS "uq_lkh_notes_user_client_uid" ON "lkh_notes" ("user_id", "client_uid");`);
    await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS "uq_lkh_templates_client_uid" ON "lkh_templates" (COALESCE("user_id", '__global__'), "client_uid");`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_lkh_agendas_user_date" ON "lkh_agendas" ("user_id", "event_date");`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_lkh_notes_user_date" ON "lkh_notes" ("user_id", "note_date");`);
    logger.info("LKH Generator tables ready.");

    // ═══ PERF-03: Database Indexes for frequently-queried columns ═════════════
    // Using IF NOT EXISTS so they're safe to run repeatedly on every startup.
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_student_status ON student_profiles(status);`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_student_class_id ON student_profiles(class_id);`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_student_class_name ON student_profiles(class_name);`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_student_nisn ON student_profiles(nisn);`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance_records(date);`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_attendance_student ON attendance_records(student_id);`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_jurnal_teaching_subject ON jurnal_entries(teaching_subject_id);`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_jurnal_date ON jurnal_entries(date);`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_parent_links_user ON parent_links(user_id);`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_parent_links_student ON parent_links(student_id);`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_teaching_subjects_employee ON teaching_subjects(employee_id);`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_teaching_subjects_class ON teaching_subjects(class_id);`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_employees_status ON employees(status);`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_session_user ON session(user_id);`);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "user_menu_usage" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
        "menu_key" varchar(64) NOT NULL,
        "hit_count" integer DEFAULT 0 NOT NULL,
        "last_used_at" timestamp with time zone DEFAULT now() NOT NULL,
        "created_at" timestamp with time zone DEFAULT now() NOT NULL
      );
    `);
    await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS "uq_user_menu_usage_user_menu" ON "user_menu_usage" ("user_id", "menu_key");`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_user_menu_usage_user_hits" ON "user_menu_usage" ("user_id", "hit_count" DESC, "last_used_at" DESC);`);
    await runMigrationStep("ensureMutasiSchemaColumns", ensureMutasiSchemaColumns);
    await runMigrationStep("ensureKomiteTables", ensureKomiteTables);
    await runMigrationStep("ensureKbkTables", ensureKbkTables);
    await runMigrationStep("ensureGuruWaliTables", ensureGuruWaliTables);
    await runMigrationStep("ensureRoleAndEmployeeSyncMigration", ensureRoleAndEmployeeSyncMigration);
    await runMigrationStep("ensureAcademicPeriodsMaster", ensureAcademicPeriodsMaster);
    await runMigrationStep("reconcileMutasiPeriodData", reconcileMutasiPeriodData);
    await runMigrationStep("ensureMutasiArchitectureAndReconcileV3", ensureMutasiArchitectureAndReconcileV3);
    await runMigrationStep("ensureJurnalAndRaporIntegrity", ensureJurnalAndRaporIntegrity);
    await runMigrationStep("ensureEofficePma12Tables", ensureEofficePma12Tables);
    await runMigrationStep("ensureExternalAttendanceTables", ensureExternalAttendanceTables);
    await runMigrationStep("ensureEmployeeOwnershipPortability", ensureEmployeeOwnershipPortability);
    logger.info("Database indexes and module migrations verified.");

  } catch (err) {
    logger.error({ err }, "Auto-migration failed");
  }
}

app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err?.message === 'Not allowed by CORS') {
    return res.status(403).json({ error: 'CORS origin not allowed' });
  }
  if (err?.name === 'MulterError' || (err?.message && /file|gambar|pdf|format|size|limit|diizinkan/i.test(err.message))) {
    return res.status(400).json({ error: err.message || 'Upload file tidak valid' });
  }
  logger.error({ err }, 'Unhandled Express error');
  return res.status(err?.status || 500).json({
    error: process.env.NODE_ENV === 'production' ? 'Internal server error' : (err?.message || 'Internal server error'),
  });
});

(async () => {
  await runAutoMigration();
  // Jalankan pembersihan retensi UU PDP (180 hari bawaan) secara aman setiap 12 jam
  setTimeout(() => {
    ExternalAttendanceService.purgeExpiredPiiRetention().catch(() => {});
  }, 15_000);
  setInterval(() => {
    ExternalAttendanceService.purgeExpiredPiiRetention().catch(() => {});
  }, 12 * 60 * 60 * 1000);

  // Worker pengingat presensi kegiatan eksternal (pembukaan & menjelang penutupan) tiap 30 detik
  setTimeout(() => {
    ExternalAttendanceService.runScheduledReminderTick().catch(() => {});
  }, 10_000);
  setInterval(() => {
    ExternalAttendanceService.runScheduledReminderTick().catch(() => {});
  }, 30_000);

  app.listen(PORT, () => {
    logger.info({ port: PORT }, `Server is running on port ${PORT}`);
  });
})();
