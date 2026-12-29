import { and, eq } from "drizzle-orm";
import { db } from "../../db";
import { classes, raporConfig, raporNilai } from "../../db/schema";

/**
 * Pure helper (unit-testable): merges source class `nilaiTp` map & SAS score into destination class row.
 * Target non-null TP scores take precedence if teacher in destination already entered them;
 * source TP scores fill all missing entries seamlessly.
 */
export function mergeRaporGradePayloads(params: {
  sourceTp?: Record<string, any> | null;
  targetTp?: Record<string, any> | null;
  sourceSas?: number | null;
  targetSas?: number | null;
  sourceNote?: string | null;
  targetNote?: string | null;
  sourceClassName?: string | null;
  bobotTp?: number;
  bobotSas?: number;
  kktp?: number;
}): {
  nilaiTp: Record<string, number>;
  nilaiSas: number | null;
  rerataTp: string | null;
  nilaiAkhir: string | null;
  predikat: string | null;
  catatanFormatif: string | null;
} {
  const mergedTp: Record<string, number> = {};
  for (const [k, v] of Object.entries(params.sourceTp || {})) {
    if (v !== null && v !== undefined && v !== "" && Number.isFinite(Number(v))) {
      mergedTp[k] = Number(v);
    }
  }
  for (const [k, v] of Object.entries(params.targetTp || {})) {
    if (v !== null && v !== undefined && v !== "" && Number.isFinite(Number(v))) {
      mergedTp[k] = Number(v);
    }
  }

  const nilaiSas =
    params.targetSas !== null && params.targetSas !== undefined
      ? Number(params.targetSas)
      : params.sourceSas !== null && params.sourceSas !== undefined
        ? Number(params.sourceSas)
        : null;

  const tpVals = Object.values(mergedTp);
  const hasTp = tpVals.length > 0;
  const hasSas = nilaiSas !== null && Number.isFinite(nilaiSas);
  const rerataNum = hasTp ? tpVals.reduce((a, b) => a + b, 0) / tpVals.length : null;
  const bobotTp = params.bobotTp ?? 60;
  const bobotSas = params.bobotSas ?? 40;
  const kktp = params.kktp ?? 75;

  let naNum: number | null = null;
  let predikat: string | null = null;
  if (hasTp && hasSas && rerataNum !== null) {
    naNum = rerataNum * (bobotTp / 100) + nilaiSas! * (bobotSas / 100);
    if (naNum >= 90) predikat = "Sangat Baik";
    else if (naNum >= 80) predikat = "Baik";
    else if (naNum >= kktp) predikat = "Cukup";
    else predikat = "Perlu Bimbingan";
  } else if (hasTp || hasSas) {
    predikat = "Belum Lengkap";
  }

  const originTag = params.sourceClassName ? `[Pindahan dari ${params.sourceClassName}]` : "[Mutasi Rombel]";
  const noteParts = [params.targetNote, params.sourceNote].filter((s): s is string => Boolean(s && s.trim()));
  let mergedNote = noteParts.join(" | ").trim();
  if (!mergedNote.includes(originTag)) {
    mergedNote = mergedNote ? `${originTag} ${mergedNote}` : originTag;
  }

  return {
    nilaiTp: mergedTp,
    nilaiSas,
    rerataTp: rerataNum !== null ? rerataNum.toFixed(1) : null,
    nilaiAkhir: naNum !== null ? naNum.toFixed(1) : null,
    predikat,
    catatanFormatif: mergedNote,
  };
}

/**
 * Carries over / merges unlocked `rapor_nilai` rows from `fromClassId` into `targetClassId`
 * within the same `(academicYearId, semester)` when a student transfers mid-semester.
 */
export async function carryOverRaporGradesOnClassTransfer(params: {
  studentId: string;
  fromClassId?: string | null;
  targetClassId: string;
  academicYearId: string;
  semester: string;
  txDb?: any;
}): Promise<{ carriedCount: number; mergedCount: number }> {
  if (!params.fromClassId || params.fromClassId === params.targetClassId) {
    return { carriedCount: 0, mergedCount: 0 };
  }
  const executor = params.txDb || db;
  const semKey = params.semester.toLowerCase() === "genap" ? "genap" : "ganjil";

  const [srcClassRow] = await executor
    .select({ name: classes.name })
    .from(classes)
    .where(eq(classes.id, params.fromClassId))
    .limit(1);

  const srcGrades = await executor
    .select()
    .from(raporNilai)
    .where(
      and(
        eq(raporNilai.academicYearId, params.academicYearId),
        eq(raporNilai.semester, semKey),
        eq(raporNilai.classId, params.fromClassId),
        eq(raporNilai.studentId, params.studentId)
      )
    );

  if (srcGrades.length === 0) return { carriedCount: 0, mergedCount: 0 };

  const [globalCfg] = await executor
    .select({ bobotTp: raporConfig.bobotTp, bobotSas: raporConfig.bobotSas, kktp: raporConfig.kktp })
    .from(raporConfig)
    .where(and(eq(raporConfig.academicYearId, params.academicYearId), eq(raporConfig.semester, semKey)))
    .limit(1);

  let carriedCount = 0;
  let mergedCount = 0;

  for (const src of srcGrades) {
    const [existingTarget] = await executor
      .select()
      .from(raporNilai)
      .where(
        and(
          eq(raporNilai.academicYearId, params.academicYearId),
          eq(raporNilai.semester, semKey),
          eq(raporNilai.classId, params.targetClassId),
          eq(raporNilai.subjectId, src.subjectId),
          eq(raporNilai.studentId, params.studentId)
        )
      )
      .limit(1);

    if (existingTarget) {
      if (existingTarget.isLocked) continue;
      const merged = mergeRaporGradePayloads({
        sourceTp: src.nilaiTp as any,
        targetTp: existingTarget.nilaiTp as any,
        sourceSas: src.nilaiSas,
        targetSas: existingTarget.nilaiSas,
        sourceNote: src.catatanFormatif,
        targetNote: existingTarget.catatanFormatif,
        sourceClassName: srcClassRow?.name || null,
        bobotTp: globalCfg?.bobotTp ?? 60,
        bobotSas: globalCfg?.bobotSas ?? 40,
        kktp: globalCfg?.kktp ?? 75,
      });

      await executor
        .update(raporNilai)
        .set({
          nilaiTp: merged.nilaiTp,
          nilaiSas: merged.nilaiSas,
          rerataTp: merged.rerataTp,
          nilaiAkhir: merged.nilaiAkhir,
          predikat: merged.predikat,
          catatanFormatif: merged.catatanFormatif,
          deskripsiCapaian: existingTarget.deskripsiCapaian || src.deskripsiCapaian,
          updatedAt: new Date(),
        })
        .where(eq(raporNilai.id, existingTarget.id));

      if (!src.isLocked) {
        await executor.delete(raporNilai).where(eq(raporNilai.id, src.id));
      }
      mergedCount++;
    } else if (!src.isLocked) {
      const merged = mergeRaporGradePayloads({
        sourceTp: src.nilaiTp as any,
        sourceSas: src.nilaiSas,
        sourceNote: src.catatanFormatif,
        sourceClassName: srcClassRow?.name || null,
        bobotTp: globalCfg?.bobotTp ?? 60,
        bobotSas: globalCfg?.bobotSas ?? 40,
        kktp: globalCfg?.kktp ?? 75,
      });
      await executor
        .update(raporNilai)
        .set({
          classId: params.targetClassId,
          catatanFormatif: merged.catatanFormatif,
          updatedAt: new Date(),
        })
        .where(eq(raporNilai.id, src.id));
      carriedCount++;
    } else {
      // Source grade row is locked: preserve source row untouched and clone unlocked carry-over into target class
      const merged = mergeRaporGradePayloads({
        sourceTp: src.nilaiTp as any,
        sourceSas: src.nilaiSas,
        sourceNote: src.catatanFormatif,
        sourceClassName: srcClassRow?.name || null,
        bobotTp: globalCfg?.bobotTp ?? 60,
        bobotSas: globalCfg?.bobotSas ?? 40,
        kktp: globalCfg?.kktp ?? 75,
      });
      await executor.insert(raporNilai).values({
        academicYearId: src.academicYearId,
        semester: src.semester,
        classId: params.targetClassId,
        subjectId: src.subjectId,
        studentId: src.studentId,
        guruId: null,
        nilaiTp: merged.nilaiTp,
        nilaiSas: merged.nilaiSas,
        rerataTp: merged.rerataTp,
        nilaiAkhir: merged.nilaiAkhir,
        predikat: merged.predikat,
        catatanFormatif: merged.catatanFormatif,
        deskripsiCapaian: src.deskripsiCapaian,
        isLocked: false,
      });
      carriedCount++;
    }
  }

  return { carriedCount, mergedCount };
}
