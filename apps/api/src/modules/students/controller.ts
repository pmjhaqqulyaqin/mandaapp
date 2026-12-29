import { Request, Response } from "express";
import { StudentService } from "./service";
import * as xlsx from "xlsx";
import puppeteer from "puppeteer";
import { generateBukuIndukTemplate } from "./template";
import { AuditLogger } from "../../utils/auditLogger";
import { db } from "../../db";
import { classes, employees, gwPenugasanGuruWali, studentProfiles } from "../../db/schema";
import { and, eq } from "drizzle-orm";
import { resolveWaliHomeroomScope } from "../../utils/homeroomScope";
import { ClassRombelValidationError } from "../classes/rombelHelpers";

async function checkStudentScopeAccess(req: Request, studentId: string): Promise<{ allowed: boolean; reason?: string }> {
  const role = req.authUser?.role || "";
  if (role !== "wali_kelas" && role !== "guru_wali") {
    return { allowed: true };
  }
  const [stu] = await db
    .select({ id: studentProfiles.id, classId: studentProfiles.classId })
    .from(studentProfiles)
    .where(eq(studentProfiles.id, studentId))
    .limit(1);
  if (!stu) return { allowed: true }; // let caller return 404

  const [emp] = await db
    .select({ id: employees.id })
    .from(employees)
    .where(eq(employees.userId, req.authUser!.id))
    .limit(1);
  if (!emp) {
    return { allowed: false, reason: "Profil pegawai belum tertaut." };
  }

  if (role === "wali_kelas") {
    if (stu.classId) {
      const [cls] = await db
        .select({ id: classes.id })
        .from(classes)
        .where(and(eq(classes.id, stu.classId), eq(classes.homeroomTeacherId, emp.id)))
        .limit(1);
      if (cls) return { allowed: true };
    }
    return { allowed: false, reason: "Akses ditolak: siswa bukan bagian dari kelas binaan Anda." };
  }

  // role === 'guru_wali'
  const [gw] = await db
    .select({ id: gwPenugasanGuruWali.id })
    .from(gwPenugasanGuruWali)
    .where(
      and(
        eq(gwPenugasanGuruWali.guruEmployeeId, emp.id),
        eq(gwPenugasanGuruWali.studentId, studentId),
        eq(gwPenugasanGuruWali.status, "aktif")
      )
    )
    .limit(1);
  if (gw) return { allowed: true };
  return { allowed: false, reason: "Akses ditolak: siswa bukan murid dampingan Guru Wali Anda." };
}

export class StudentController {
  static async getAll(req: Request, res: Response) {
    try {
      const classFilter = req.query.class as string;
      const classIdFilter = req.query.classId as string;
      const statusFilter = req.query.status as string;
      const academicYearId = req.query.academicYearId as string | undefined;
      const semester = req.query.semester as string | undefined;
      const includeAll = req.query.includeAll === "1" || req.query.includeAll === "true";
      const includeInactive = req.query.includeInactive === "1" || req.query.includeInactive === "true";
      const homeroomOnly = req.query.homeroomOnly === "1" || req.query.homeroomOnly === "true";
      // PERF-04: Optional pagination — backward compatible (no params = return all)
      const page = req.query.page ? parseInt(req.query.page as string) : undefined;
      const limit = req.query.limit ? parseInt(req.query.limit as string) : undefined;
      let allowedClassIds: string[] | undefined = undefined;
      if (homeroomOnly) {
        const scope = await resolveWaliHomeroomScope(req);
        if (scope.isWaliRole) {
          allowedClassIds = scope.classIds;
        }
      }
      const students = await StudentService.getAllStudents(
        classFilter,
        classIdFilter,
        statusFilter,
        page,
        limit,
        allowedClassIds,
        { academicYearId, semester, includeAll, includeInactive }
      );
      res.json(students);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch students" });
    }
  }

  static async bulkUpdate(req: Request, res: Response) {
    try {
      if (req.authUser?.role === "wali_kelas") {
        return res.status(403).json({ error: "Wali Kelas tidak berwenang melakukan pembaruan massal / mutasi siswa." });
      }
      const { studentIds, classId, status, graduationYear } = req.body;
      if (!studentIds || !Array.isArray(studentIds) || studentIds.length === 0) {
        return res.status(400).json({ error: "studentIds array is required" });
      }
      
      const updateData: any = {};
      if (classId !== undefined) updateData.classId = classId;
      if (status !== undefined) updateData.status = status;
      if (graduationYear !== undefined) updateData.graduationYear = graduationYear;

      const results = await StudentService.bulkUpdateStudents(studentIds, updateData, req.authUser?.id);
      res.json({ message: "Bulk update successful", count: results.length, data: results });
    } catch (error: any) {
      const status = error instanceof ClassRombelValidationError ? error.statusCode : 500;
      res.status(status).json({ error: error.message || "Failed to perform bulk update" });
    }
  }

  static async pullFromNIS(req: Request, res: Response) {
    try {
      if (req.authUser?.role === "wali_kelas") {
        return res.status(403).json({ error: "Wali Kelas tidak berwenang menarik data siswa dari NIS." });
      }
      const { studentIds, classId } = req.body;
      if (!studentIds?.length || !classId) {
        return res.status(400).json({ error: "studentIds dan classId wajib diisi" });
      }
      const results = await StudentService.bulkUpdateStudents(studentIds, { classId, status: 'active' });
      res.json({ message: `${results.length} siswa berhasil di-assign ke kelas.`, count: results.length });
    } catch (error: any) {
      const status = error instanceof ClassRombelValidationError ? error.statusCode : 500;
      res.status(status).json({ error: error.message || "Failed to pull from NIS" });
    }
  }

  static async downloadTemplate(req: Request, res: Response) {
    try {
      const ExcelJS = require('exceljs');
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('DataSiswa');

      worksheet.columns = [
        { header: 'NamaSiswa', key: 'fullName', width: 25 },
        { header: 'NISN', key: 'nisn', width: 20 },
        { header: 'NIS', key: 'nis', width: 15 },
        { header: 'Kelas', key: 'className', width: 20 },
        { header: 'TempatLahir', key: 'birthPlace', width: 20 },
        { header: 'TanggalLahir', key: 'birthDate', width: 15 },
        { header: 'JenisKelamin', key: 'gender', width: 15 },
        { header: 'Alamat', key: 'address', width: 30 }
      ];

      // Fetch dynamic class names from DB
      const classes = await require('../classes/service').ClassService.getAllClasses();
      const classNames = classes.map((c: any) => {
        const major = c.jurusanNama || c.jurusanKode || '';
        return major && major !== 'Umum / Fase E' ? `${c.name} - ${major}` : c.name;
      });

      // Create a hidden sheet to store the dropdown list values cleanly (bypassing 255char limit)
      const listSheet = workbook.addWorksheet('SystemData', { state: 'hidden' });
      classNames.forEach((name: string, idx: number) => {
        listSheet.getCell(`A${idx + 1}`).value = name;
      });

      // Apply Data Validation loops for first 500 rows
      for (let i = 2; i <= 500; i++) {
        // Gender Dropdown
        worksheet.getCell(`G${i}`).dataValidation = {
          type: 'list',
          allowBlank: true,
          formulae: ['"Laki-laki,Perempuan"']
        };

        // Class Dropdown (if there are classes)
        if (classNames.length > 0) {
           worksheet.getCell(`D${i}`).dataValidation = {
             type: 'list',
             allowBlank: true,
             formulae: [`SystemData!$A$1:$A$${classNames.length}`]
           };
        }
      }

      worksheet.addRow({
        fullName: 'Budi Santoso',
        nisn: '1234567890',
        nis: '1001',
        className: classNames[0] || '',
        birthPlace: 'Jakarta',
        birthDate: '2008-01-01',
        gender: 'Laki-laki',
        address: 'Jl. Merdeka No 1'
      });

      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', 'attachment; filename="template_data_siswa.xlsx"');
      
      await workbook.xlsx.write(res);
      res.end();
    } catch (error: any) {
      res.status(500).json({ error: "Failed to generate template", details: error.message });
    }
  }

  static async create(req: Request, res: Response) {
    try {
      if (req.authUser?.role === "wali_kelas") {
        return res.status(403).json({ error: "Wali Kelas tidak berwenang menambahkan data siswa baru." });
      }
      // Sanitize empty strings that break postgres date columns
      if (req.body.birthDate === '') req.body.birthDate = null;
      if (req.body.classId === '') req.body.classId = null;

      const student = await StudentService.createStudent(req.body);
      res.status(201).json(student);
    } catch (error: any) {
      const status = error instanceof ClassRombelValidationError ? error.statusCode : 500;
      res.status(status).json({ error: error.message || "Failed to create student" });
    }
  }

  static async uploadExcel(req: Request, res: Response) {
    try {
      if (req.authUser?.role === "wali_kelas") {
        return res.status(403).json({ error: "Wali Kelas tidak berwenang mengimpor Excel data siswa." });
      }
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const workbook = xlsx.read(req.file.buffer, { type: 'buffer' });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const data: any[] = xlsx.utils.sheet_to_json(worksheet);

      // Fetch classes to map dropdown value back to classId
      const classesData = await require('../classes/service').ClassService.getAllClasses();

      const mappedData = data.map((row) => {
        let parsedDate: string | null = null;
        const rawDate = row['Tanggal Lahir'] || row.TanggalLahir;
        if (rawDate) {
          const d = new Date(rawDate);
          if (!isNaN(d.getTime())) {
            parsedDate = d.toISOString();
          }
        }

        const rawClassName = String(row.Kelas || row.NamaKelas || '').trim();
        const matchedClass = classesData.find((c: any) => {
          const major = c.jurusanNama || c.jurusanKode || '';
          const dropdownValue = major && major !== 'Umum / Fase E' ? `${c.name} - ${major}` : c.name;
          return dropdownValue === rawClassName || c.name === rawClassName;
        });

        return {
          fullName: row.Nama || row.NamaSiswa || row.Name,
          nisn: String(row.NISN || ''),
          nis: String(row.NIS || ''),
          classId: matchedClass ? matchedClass.id : null,
          className: matchedClass ? matchedClass.name : rawClassName.substring(0, 50),
          birthPlace: row['Tempat Lahir'] || row.TempatLahir,
          birthDate: parsedDate,
          gender: row['Jenis Kelamin'] || row.JenisKelamin || row.Gender,
          address: row.Alamat || row.Address
        };
      }).filter((r) => r.nisn && r.nisn.trim() !== ''); // Only insert valid rows with NISN

      if (mappedData.length === 0) {
        return res.status(400).json({ error: "No valid data found in Excel. Ensure column NISN exists." });
      }

      const results = await StudentService.bulkCreateStudents(mappedData);
      res.status(201).json({ message: `Successfully imported ${results.length} students.`, data: results });
    } catch (error: any) {
      const status = error instanceof ClassRombelValidationError ? error.statusCode : 500;
      res.status(status).json({ error: error.message || "Failed to process Excel file", details: error.message });
    }
  }

  static async getById(req: Request, res: Response) {
    try {
      const scope = await checkStudentScopeAccess(req, req.params.id);
      if (!scope.allowed) {
        return res.status(403).json({ error: scope.reason || "Akses ditolak." });
      }
      let student;
      if (req.query.complete === 'true') {
        student = await StudentService.getStudentCompleteData(req.params.id);
      } else {
        student = await StudentService.getStudentById(req.params.id);
      }
      if (!student) return res.status(404).json({ error: "Not found" });
      
      await AuditLogger.log(req, "VIEW_STUDENT", "student", req.params.id);
      
      res.json(student);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to fetch student" });
    }
  }

  static async generateBukuInduk(req: Request, res: Response) {
    try {
      const scope = await checkStudentScopeAccess(req, req.params.id);
      if (!scope.allowed) {
        return res.status(403).json({ error: scope.reason || "Akses ditolak." });
      }
      const completeStudentData = await StudentService.getStudentCompleteData(req.params.id);
      if (!completeStudentData) return res.status(404).json({ error: "Not found" });

      // Build data payload for the PDF template using real data from all tables
      const templateData = {
        student: completeStudentData,
        parents: completeStudentData.parents && completeStudentData.parents.length > 0 ? completeStudentData.parents : [],
        education: completeStudentData.education && completeStudentData.education.length > 0 ? completeStudentData.education[0] : {},
        physical: completeStudentData.physical && completeStudentData.physical.length > 0 ? completeStudentData.physical[0] : {},
        grades: completeStudentData.grades || [],
        attendance: completeStudentData.attendance || [],
        extracurriculars: completeStudentData.extracurriculars || [],
        p5: completeStudentData.p5 || [],
        finalStatus: completeStudentData.finalStatus || []
      };

      await AuditLogger.log(req, "EXPORT_STUDENT_PDF", "student", req.params.id);

      const htmlContent = generateBukuIndukTemplate(templateData);

      const launchOptions: any = { headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'] };
      if (process.env.PUPPETEER_EXECUTABLE_PATH) {
        launchOptions.executablePath = process.env.PUPPETEER_EXECUTABLE_PATH;
      }
      const browser = await puppeteer.launch(launchOptions);
      const page = await browser.newPage();
      await page.setContent(htmlContent, { waitUntil: 'domcontentloaded', timeout: 30000 });
      const pdfBuffer = await page.pdf({ format: 'A4', printBackground: true, margin: { top: '1.5cm', bottom: '1.5cm', left: '1.5cm', right: '1.5cm' } });
      await browser.close();

      // Puppeteer returns Uint8Array; convert to Node Buffer so Express sends raw binary
      const pdfNodeBuffer = Buffer.from(pdfBuffer);

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Length', pdfNodeBuffer.length.toString());
      res.setHeader('Content-Disposition', `attachment; filename="Buku_Induk_${completeStudentData.nis || completeStudentData.id}.pdf"`);
      res.end(pdfNodeBuffer);
    } catch (error: any) {
      console.error('[BukuInduk PDF Error]', error.message, error.stack);
      res.status(500).json({ error: "Failed to generate PDF Buku Induk", details: error.message });
    }
  }

  static async update(req: Request, res: Response) {
    try {
      const scope = await checkStudentScopeAccess(req, req.params.id);
      if (!scope.allowed) {
        return res.status(403).json({ error: scope.reason || "Akses ditolak." });
      }
      if (req.authUser?.role === "wali_kelas") {
        const waliScope = await resolveWaliHomeroomScope(req);
        const [existingStu] = await db
          .select({ classId: studentProfiles.classId, status: studentProfiles.status })
          .from(studentProfiles)
          .where(eq(studentProfiles.id, req.params.id))
          .limit(1);
        const incomingClassId = req.body?.student?.classId !== undefined ? req.body.student.classId : req.body?.classId;
        if (incomingClassId !== undefined && incomingClassId !== existingStu?.classId) {
          if (!incomingClassId || !waliScope.classIds.includes(incomingClassId)) {
            return res.status(403).json({ error: "Wali Kelas tidak berwenang memindahkan siswa ke kelas lain." });
          }
        }
        const incomingStatus = req.body?.student?.status !== undefined ? req.body.student.status : req.body?.status;
        if (
          incomingStatus !== undefined &&
          existingStu?.status &&
          String(incomingStatus).toLowerCase() !== String(existingStu.status).toLowerCase()
        ) {
          return res.status(403).json({ error: "Wali Kelas tidak berwenang mengubah status keaktifan/mutasi siswa." });
        }
      }
      if (req.body.student || req.body.parents || req.body.education || req.body.physical || req.body.grades || req.body.attendance || req.body.extracurriculars || req.body.p5) {
        // Complete Data Update
        const updated = await StudentService.saveStudentCompleteData(req.params.id, req.body, req.authUser?.id);
        
        await AuditLogger.log(req, "UPDATE_STUDENT", "student", req.params.id, { complete: true });
        
        res.json(updated);
      } else {
        // Legacy simple update
        const updated = await StudentService.updateStudent(req.params.id, req.body, req.authUser?.id);
        
        await AuditLogger.log(req, "UPDATE_STUDENT", "student", req.params.id, { partial: true });
        
        res.json(updated);
      }
    } catch (error: any) {
      console.error("Failed to update student:", error);
      const status = error instanceof ClassRombelValidationError ? error.statusCode : 500;
      res.status(status).json({ error: error.message || "Failed to update student" });
    }
  }

  static async delete(req: Request, res: Response) {
    try {
      const role = req.authUser?.role || "";
      if (!["admin", "kepala_madrasah", "wakil_kepala", "kepala_tu", "pegawai_tu", "operator"].includes(role)) {
        return res.status(403).json({ error: "Hanya Admin / TU / Operator / Pimpinan yang berwenang menghapus data siswa." });
      }
      const deleted = await StudentService.deleteStudent(req.params.id);
      if (!deleted) return res.status(404).json({ error: "Not found" });
      res.json({ message: "Student deleted successfully", data: deleted });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete student" });
    }
  }

  static async createRevision(req: Request, res: Response) {
    try {
      const revision = await StudentService.createRevisionRequest(req.body);
      res.status(201).json(revision);
    } catch (error) {
      res.status(500).json({ error: "Failed to create revision" });
    }
  }

  static async getRevisions(req: Request, res: Response) {
    try {
      const revisions = await StudentService.getRevisions();
      res.json(revisions);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch revisions" });
    }
  }

  static async updateRevision(req: Request, res: Response) {
    try {
      const updated = await StudentService.updateRevisionStatus(req.params.id, req.body.status);
      res.json(updated);
    } catch (error) {
      res.status(500).json({ error: "Failed to update revision status" });
    }
  }

  static async publicSearch(req: Request, res: Response) {
    try {
      const { fullName, birthPlace, birthDate, nisn, searchMode } = req.body;

      let student: any = null;

      if (searchMode === 'nisn') {
        // NISN-only search mode
        if (!nisn) {
          return res.status(400).json({ error: "Kolom NISN harus diisi." });
        }
        student = await StudentService.publicSearchByNisn(nisn);
        if (!student) {
          return res.status(404).json({ error: "Data siswa tidak ditemukan. Pastikan NISN yang dimasukkan sudah benar." });
        }
      } else {
        // Default: fullName + birthPlace + birthDate search mode
        if (!fullName || !birthPlace || !birthDate) {
          return res.status(400).json({ error: "Kolom Nama Lengkap, Tempat Lahir, dan Tanggal Lahir harus diisi." });
        }
        student = await StudentService.publicSearchStudent(fullName, birthPlace, birthDate);
        if (!student) {
          return res.status(404).json({ error: "Data siswa tidak ditemukan. Pastikan Nama, Tempat Lahir, dan Tanggal Lahir sudah benar." });
        }
      }

      res.json({
        id: student.id,
        fullName: student.fullName,
        nisn: student.nisn,
        nis: student.nis,
        className: student.className,
        birthPlace: student.birthPlace,
        birthDate: student.birthDate,
        gender: student.gender,
        address: student.address,
        photoUrl: student.photoUrl,
      });
    } catch (error) {
      res.status(500).json({ error: "Terjadi kesalahan pada server saat mencari data." });
    }
  }

  static async publicVerifyNisn(req: Request, res: Response) {
    try {
      const { nisn, birthDate } = req.body;
      if (!nisn || !birthDate) {
        return res.status(400).json({ error: "Kolom NISN dan Tanggal Lahir harus diisi." });
      }

      const { eq, and, sql } = require('drizzle-orm');
      const { db } = require('../../db');
      const { studentProfiles } = require('../../db/schema');
      
      const results = await db.select().from(studentProfiles).where(
        and(
          eq(studentProfiles.nisn, nisn.trim()),
          sql`DATE(${studentProfiles.birthDate}) = DATE(${birthDate})`
        )
      ).limit(1);
      
      const student = results[0];

      if (!student) {
        return res.status(404).json({ error: "Data siswa tidak ditemukan. Pastikan NISN dan Tanggal Lahir sudah benar." });
      }

      res.json({
        id: student.id,
        fullName: student.fullName,
        nisn: student.nisn,
        nis: student.nis,
        className: student.className,
        photoUrl: student.photoUrl,
        gradYear: student.graduationYear || student.gradYear || new Date().getFullYear().toString(),
        major: student.major || 'Umum',
        status: student.status
      });
    } catch (error) {
      res.status(500).json({ error: "Terjadi kesalahan pada server saat verifikasi data." });
    }
  }

  static async autocompleteSearch(req: Request, res: Response) {
    try {
      const q = req.query.q as string;
      if (!q || q.trim().length < 2) {
        return res.json([]);
      }
      const results = await StudentService.searchStudentsAutocomplete(q);
      res.json(results);
    } catch (error) {
      res.status(500).json({ error: "Failed to search students" });
    }
  }

  static async getPublicAlumni(req: Request, res: Response) {
    try {
      const alumni = await StudentService.getPublicAlumni();
      res.json(alumni);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch public alumni directory" });
    }
  }

  // --- Class Mapels (Buku Induk) ---
  static async getClassMapels(req: Request, res: Response) {
    try {
      const { classId } = req.params;
      const scope = await resolveWaliHomeroomScope(req);
      if (scope.isWaliRole && !scope.classIds.includes(classId)) {
        return res.status(403).json({ error: "Wali Kelas hanya boleh melihat daftar mapel kelas binaannya." });
      }
      const data = await StudentService.getClassMapels(classId);
      res.json(data || { classId, mapels: [] });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch class mapels" });
    }
  }

  static async updateClassMapels(req: Request, res: Response) {
    try {
      const { classId } = req.params;
      const scope = await resolveWaliHomeroomScope(req);
      if (scope.isWaliRole && !scope.classIds.includes(classId)) {
        return res.status(403).json({ error: "Wali Kelas hanya boleh mengatur mapel kelas binaannya." });
      }
      const { mapels } = req.body;
      if (!Array.isArray(mapels)) {
        return res.status(400).json({ error: "mapels must be an array" });
      }
      const data = await StudentService.updateClassMapels(classId, mapels);
      res.json({ message: "Berhasil menyimpan mapel kelas", data });
    } catch (error) {
      res.status(500).json({ error: "Failed to update class mapels" });
    }
  }

  static async copyClassMapels(req: Request, res: Response) {
    try {
      const { sourceClassId, targetClassId } = req.body;
      if (!sourceClassId || !targetClassId) {
        return res.status(400).json({ error: "sourceClassId and targetClassId required" });
      }
      const scope = await resolveWaliHomeroomScope(req);
      if (scope.isWaliRole && !scope.classIds.includes(targetClassId)) {
        return res.status(403).json({ error: "Wali Kelas hanya boleh menyalin mapel ke kelas binaannya." });
      }
      const data = await StudentService.copyClassMapels(sourceClassId, targetClassId);
      res.json({ message: "Berhasil menyalin mapel kelas", data });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to copy class mapels" });
    }
  }

  // ─── Self-Service Data Update (Public, no auth) ──────────────────────────────

  /**
   * Search students by name (for self-service update page).
   * Returns minimal data (id, name, nisn, nis, className, status) for the user to select.
   */
  static async selfUpdateSearch(req: Request, res: Response) {
    try {
      const { name } = req.body;
      if (!name || name.trim().length < 2) {
        return res.status(400).json({ error: "Masukkan minimal 2 karakter nama." });
      }
      const results = await StudentService.selfUpdateSearchByName(name.trim());
      res.json(results);
    } catch (error: any) {
      res.status(500).json({ error: "Gagal mencari data siswa." });
    }
  }

  /**
   * Get complete student data for self-update form.
   * Returns student profile + parents + education + physical data.
   */
  static async selfUpdateGetData(req: Request, res: Response) {
    try {
      const { studentId } = req.body;
      if (!studentId) {
        return res.status(400).json({ error: "studentId wajib diisi." });
      }
      const data = await StudentService.selfUpdateGetCompleteData(studentId);
      if (!data) return res.status(404).json({ error: "Data siswa tidak ditemukan." });
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: "Gagal mengambil data siswa." });
    }
  }

  /**
   * Save self-update data (Data Pribadi, Orang Tua, Pendidikan, Jasmani).
   * Only allowed fields can be updated; NISN, NIS, status, classId are protected.
   */
  static async selfUpdateSave(req: Request, res: Response) {
    try {
      const { studentId, student, parents, education, physical } = req.body;
      if (!studentId) {
        return res.status(400).json({ error: "studentId wajib diisi." });
      }
      await StudentService.selfUpdateSaveData(studentId, { student, parents, education, physical });
      res.json({ message: "Data berhasil disimpan." });
    } catch (error: any) {
      console.error("selfUpdateSave error:", error);
      res.status(500).json({ error: error.message || "Gagal menyimpan data." });
    }
  }

  /**
   * Upload student photo (3x4) — public endpoint.
   * Converts to WebP and saves to uploads/students/, updates photoUrl in student_profiles.
   */
  static async selfUpdateUploadPhoto(req: Request, res: Response) {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "Tidak ada file yang diupload." });
      }
      const { studentId } = req.body;
      if (!studentId) {
        return res.status(400).json({ error: "studentId wajib diisi." });
      }

      const student = await StudentService.getStudentById(studentId);
      if (!student) return res.status(404).json({ error: "Siswa tidak ditemukan." });

      const path = require("path");
      const fs = require("fs");
      let sharp: any;
      try { sharp = require("sharp"); } catch { sharp = null; }

      const uploadDir = path.resolve(process.cwd(), "uploads/students");
      if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

      const baseName = `student_${studentId}_${Date.now()}`;
      let finalFilename = `${baseName}.webp`;
      const finalPath = path.join(uploadDir, finalFilename);

      if (sharp) {
        await sharp(req.file.path).resize(300, 400, { fit: "cover" }).webp({ quality: 85 }).toFile(finalPath);
        fs.unlink(req.file.path, () => {});
      } else {
        // Fallback: just rename the original file
        fs.renameSync(req.file.path, finalPath);
        finalFilename = `${baseName}${path.extname(req.file.originalname)}`;
      }

      const photoUrl = `/uploads/students/${finalFilename}`;

      // Update student photoUrl
      await StudentService.updateStudent(studentId, { photoUrl });

      res.json({ message: "Foto berhasil diupload.", photoUrl });
    } catch (error: any) {
      console.error("selfUpdateUploadPhoto error:", error);
      res.status(500).json({ error: error.message || "Gagal mengupload foto." });
    }
  }
}
