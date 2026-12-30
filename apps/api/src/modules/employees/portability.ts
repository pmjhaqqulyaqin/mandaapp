import { and, desc, eq, isNull, ne, or } from "drizzle-orm";
import { db } from "../../db";
import {
  employees,
  kbkPetugasAkses,
  komitePetugasAkses,
  lkhAdditionalTasks,
  lkhAgendas,
  lkhEntries,
  lkhNotes,
  lkhTemplates,
  lkhUserPreferences,
  lkhWorkSchedules,
  ppdbTesConfig,
} from "../../db/schema";

export type DbExecutor = Pick<typeof db, "select" | "update" | "insert" | "delete">;

export interface EmployeeAdoptionSummary {
  entries: number;
  agendas: number;
  tasks: number;
  workSchedules: number;
  notes: number;
  templates: number;
  preferencesMigrated: boolean;
  komiteRoles: number;
  kbkRoles: number;
  ppdbTests: number;
}

/**
 * Stamps employee_id on all employee-owned records created while under `userId`
 * (including rows created before NIP linking or missing employeeId).
 */
export async function backfillEmployeeOwnershipForUser(
  exec: DbExecutor,
  userId: string,
  employeeId: string
): Promise<void> {
  const now = new Date();
  await Promise.all([
    exec
      .update(lkhEntries)
      .set({ employeeId, updatedAt: now })
      .where(and(eq(lkhEntries.userId, userId), isNull(lkhEntries.employeeId))),
    exec
      .update(lkhAgendas)
      .set({ employeeId, updatedAt: now })
      .where(and(eq(lkhAgendas.userId, userId), isNull(lkhAgendas.employeeId))),
    exec
      .update(lkhAdditionalTasks)
      .set({ employeeId, updatedAt: now })
      .where(and(eq(lkhAdditionalTasks.userId, userId), isNull(lkhAdditionalTasks.employeeId))),
    exec
      .update(lkhWorkSchedules)
      .set({ employeeId, updatedAt: now })
      .where(and(eq(lkhWorkSchedules.userId, userId), isNull(lkhWorkSchedules.employeeId))),
    exec
      .update(lkhNotes)
      .set({ employeeId, updatedAt: now })
      .where(and(eq(lkhNotes.userId, userId), isNull(lkhNotes.employeeId))),
    exec
      .update(lkhTemplates)
      .set({ employeeId, updatedAt: now })
      .where(
        and(
          eq(lkhTemplates.userId, userId),
          eq(lkhTemplates.isGlobal, false),
          isNull(lkhTemplates.employeeId)
        )
      ),
    exec
      .update(lkhUserPreferences)
      .set({ employeeId, updatedAt: now })
      .where(and(eq(lkhUserPreferences.userId, userId), isNull(lkhUserPreferences.employeeId))),
    exec
      .update(komitePetugasAkses)
      .set({ employeeId, updatedAt: now })
      .where(and(eq(komitePetugasAkses.userId, userId), isNull(komitePetugasAkses.employeeId))),
    exec
      .update(kbkPetugasAkses)
      .set({ employeeId, updatedAt: now })
      .where(and(eq(kbkPetugasAkses.userId, userId), isNull(kbkPetugasAkses.employeeId))),
    exec
      .update(ppdbTesConfig)
      .set({ pengujiEmployeeId: employeeId, updatedAt: now })
      .where(and(eq(ppdbTesConfig.pengujiId, userId), isNull(ppdbTesConfig.pengujiEmployeeId))),
  ]);

  // Preserve fallback signatureUrl into canonical employees.signatureUrl if employee doesn't have one yet
  const [emp] = await exec
    .select({ id: employees.id, signatureUrl: employees.signatureUrl })
    .from(employees)
    .where(eq(employees.id, employeeId))
    .limit(1);
  if (emp && !emp.signatureUrl) {
    const [pref] = await exec
      .select({ signatureUrl: lkhUserPreferences.signatureUrl })
      .from(lkhUserPreferences)
      .where(or(eq(lkhUserPreferences.employeeId, employeeId), eq(lkhUserPreferences.userId, userId)))
      .limit(1);
    if (pref?.signatureUrl) {
      await exec
        .update(employees)
        .set({ signatureUrl: pref.signatureUrl, updatedAt: now })
        .where(eq(employees.id, employeeId));
    }
  }
}

/**
 * Safely detaches employee-owned rows from `targetUserId` before deleting the user account
 * so `employees` data is never destroyed even if legacy FKs cascade.
 */
export async function detachEmployeeOwnershipBeforeUserDelete(
  exec: DbExecutor,
  targetUserId: string
): Promise<void> {
  const [linkedEmp] = await exec
    .select({ id: employees.id })
    .from(employees)
    .where(eq(employees.userId, targetUserId))
    .limit(1);

  if (linkedEmp) {
    await backfillEmployeeOwnershipForUser(exec, targetUserId, linkedEmp.id);
    await exec
      .update(employees)
      .set({ userId: null, updatedAt: new Date() })
      .where(eq(employees.id, linkedEmp.id));
  }

  // Reassign or clear userId on any row owned by an employee record before user deletion
  const tablesWithEmpAndUser: Array<any> = [
    lkhEntries,
    lkhAgendas,
    lkhAdditionalTasks,
    lkhWorkSchedules,
    lkhNotes,
    lkhTemplates,
    lkhUserPreferences,
    komitePetugasAkses,
    kbkPetugasAkses,
  ];

  for (const tbl of tablesWithEmpAndUser) {
    const rows = await exec
      .select({ id: tbl.id, employeeId: tbl.employeeId })
      .from(tbl)
      .where(eq(tbl.userId, targetUserId));

    for (const row of rows) {
      if (row.employeeId) {
        await exec.update(tbl).set({ userId: null }).where(eq(tbl.id, row.id));
      }
    }
  }

  await exec
    .update(ppdbTesConfig)
    .set({ pengujiId: null, updatedAt: new Date() })
    .where(eq(ppdbTesConfig.pengujiId, targetUserId));
}

export interface PreferenceCandidate {
  id: string;
  userId: string | null;
  employeeId: string | null;
  workingDaysMode: string;
  defaultReportPlace: string | null;
  supervisorName: string | null;
  supervisorNip: string | null;
  unitKerja: string | null;
  signatureUrl: string | null;
  customCategories: unknown;
  agendaStatuses: unknown;
  updatedAt?: Date | null;
}

/** Resolve a conflict-free clientUid when adopting an employee row into `newUserId` */
export function resolveAdoptedClientUid(
  rowId: string,
  originalClientUid: string,
  takenClientUids: Set<string>
): string {
  const base = String(originalClientUid);
  const next = takenClientUids.has(base) ? `${base}-emp-${String(rowId).slice(0, 8)}` : base;
  takenClientUids.add(next);
  return next;
}

/** Merge preference records belonging to an employee & new user into one canonical payload */
export function mergePreferenceCandidates(
  prefCandidates: PreferenceCandidate[],
  employeeId: string,
  newUserId: string
) {
  const primaryPref =
    prefCandidates.find((p) => p.employeeId === employeeId && (p.signatureUrl || p.supervisorName || p.defaultReportPlace)) ||
    prefCandidates.find((p) => p.employeeId === employeeId) ||
    prefCandidates[0];

  const mergedCustomCats = Array.from(
    new Set(
      prefCandidates.flatMap((p) => (Array.isArray(p.customCategories) ? (p.customCategories as string[]) : []))
    )
  );
  const mergedAgendaStatuses = Array.from(
    new Set(
      prefCandidates.flatMap((p) => (Array.isArray(p.agendaStatuses) ? (p.agendaStatuses as string[]) : []))
    )
  );

  return {
    primaryPref,
    redundantIds: prefCandidates.filter((p) => p.id !== primaryPref.id).map((p) => p.id),
    merged: {
      userId: newUserId,
      employeeId,
      workingDaysMode: primaryPref.workingDaysMode || "mon_sat",
      defaultReportPlace: prefCandidates.find((p) => p.defaultReportPlace)?.defaultReportPlace || null,
      supervisorName: prefCandidates.find((p) => p.supervisorName)?.supervisorName || null,
      supervisorNip: prefCandidates.find((p) => p.supervisorNip)?.supervisorNip || null,
      unitKerja: prefCandidates.find((p) => p.unitKerja)?.unitKerja || null,
      signatureUrl: prefCandidates.find((p) => p.signatureUrl)?.signatureUrl || null,
      customCategories: mergedCustomCats,
      agendaStatuses: mergedAgendaStatuses,
    },
    changed:
      primaryPref.userId !== newUserId || primaryPref.employeeId !== employeeId || prefCandidates.length > 1,
  };
}

/**
 * Re-associates all employee-owned records (LKH entries/agendas/tasks/schedules/notes/templates/preferences,
 * Komite officer roles, KBK officer roles, PPDB examiner config) to `newUserId` without violating unique indexes.
 */
export async function adoptEmployeeOwnershipForUser(
  exec: DbExecutor,
  employeeId: string,
  newUserId: string
): Promise<EmployeeAdoptionSummary> {
  const summary: EmployeeAdoptionSummary = {
    entries: 0,
    agendas: 0,
    tasks: 0,
    workSchedules: 0,
    notes: 0,
    templates: 0,
    preferencesMigrated: false,
    komiteRoles: 0,
    kbkRoles: 0,
    ppdbTests: 0,
  };

  // First ensure any rows created on the new account right before linking get stamped with employeeId
  await backfillEmployeeOwnershipForUser(exec, newUserId, employeeId);

  const now = new Date();

  const adoptClientUidTable = async (
    tbl: any,
    extraWhere?: any
  ): Promise<number> => {
    const conds = [
      eq(tbl.employeeId, employeeId),
      or(isNull(tbl.userId), ne(tbl.userId, newUserId)),
    ];
    if (extraWhere) conds.push(extraWhere);

    const rowsToAdopt = await exec
      .select({ id: tbl.id, clientUid: tbl.clientUid })
      .from(tbl)
      .where(and(...conds));

    if (rowsToAdopt.length === 0) return 0;

    const existingNewUserRows = await exec
      .select({ clientUid: tbl.clientUid })
      .from(tbl)
      .where(eq(tbl.userId, newUserId));
    const takenClientUids = new Set(existingNewUserRows.map((r: any) => String(r.clientUid)));

    for (const row of rowsToAdopt) {
      const nextClientUid = resolveAdoptedClientUid(String(row.id), String(row.clientUid), takenClientUids);

      await exec
        .update(tbl)
        .set({
          userId: newUserId,
          clientUid: nextClientUid,
          updatedAt: now,
        })
        .where(eq(tbl.id, row.id));
    }

    return rowsToAdopt.length;
  };

  summary.entries = await adoptClientUidTable(lkhEntries);
  summary.agendas = await adoptClientUidTable(lkhAgendas);
  summary.tasks = await adoptClientUidTable(lkhAdditionalTasks);
  summary.workSchedules = await adoptClientUidTable(lkhWorkSchedules);
  summary.notes = await adoptClientUidTable(lkhNotes);
  summary.templates = await adoptClientUidTable(lkhTemplates, eq(lkhTemplates.isGlobal, false));

  // Merge LKH preferences safely (unique on userId)
  const prefCandidates = await exec
    .select()
    .from(lkhUserPreferences)
    .where(or(eq(lkhUserPreferences.employeeId, employeeId), eq(lkhUserPreferences.userId, newUserId)))
    .orderBy(desc(lkhUserPreferences.updatedAt));

  if (prefCandidates.length > 0) {
    const plan = mergePreferenceCandidates(prefCandidates, employeeId, newUserId);

    // Remove all other candidate rows first so updating primaryPref to newUserId cannot violate UNIQUE(user_id)
    for (const extraId of plan.redundantIds) {
      await exec.delete(lkhUserPreferences).where(eq(lkhUserPreferences.id, extraId));
    }

    await exec
      .update(lkhUserPreferences)
      .set({
        ...plan.merged,
        updatedAt: now,
      })
      .where(eq(lkhUserPreferences.id, plan.primaryPref.id));

    if (plan.merged.signatureUrl) {
      const [emp] = await exec
        .select({ signatureUrl: employees.signatureUrl })
        .from(employees)
        .where(eq(employees.id, employeeId))
        .limit(1);
      if (emp && !emp.signatureUrl) {
        await exec
          .update(employees)
          .set({ signatureUrl: plan.merged.signatureUrl, updatedAt: now })
          .where(eq(employees.id, employeeId));
      }
    }

    summary.preferencesMigrated = plan.changed;
  }

  // Re-attach Komite officer role (unique on userId)
  const komiteCandidates = await exec
    .select()
    .from(komitePetugasAkses)
    .where(or(eq(komitePetugasAkses.employeeId, employeeId), eq(komitePetugasAkses.userId, newUserId)))
    .orderBy(desc(komitePetugasAkses.isActive), desc(komitePetugasAkses.updatedAt));

  if (komiteCandidates.length > 0) {
    const primaryKomite =
      komiteCandidates.find((k) => k.employeeId === employeeId && k.isActive) ||
      komiteCandidates.find((k) => k.employeeId === employeeId) ||
      komiteCandidates[0];

    for (const extra of komiteCandidates) {
      if (extra.id !== primaryKomite.id) {
        await exec.delete(komitePetugasAkses).where(eq(komitePetugasAkses.id, extra.id));
      }
    }

    if (primaryKomite.userId !== newUserId || primaryKomite.employeeId !== employeeId) {
      await exec
        .update(komitePetugasAkses)
        .set({ userId: newUserId, employeeId, updatedAt: now })
        .where(eq(komitePetugasAkses.id, primaryKomite.id));
      summary.komiteRoles = 1;
    }
  }

  // Re-attach KBK (Kesiswaan & BK) officer roles without duplicating (userId, peranKesiswaan)
  const kbkEmpRows = await exec
    .select()
    .from(kbkPetugasAkses)
    .where(eq(kbkPetugasAkses.employeeId, employeeId));

  if (kbkEmpRows.length > 0) {
    const existingNewKbk = await exec
      .select()
      .from(kbkPetugasAkses)
      .where(eq(kbkPetugasAkses.userId, newUserId));
    const existingRoleMap = new Map(existingNewKbk.map((r) => [r.peranKesiswaan, r]));

    for (const row of kbkEmpRows) {
      if (row.userId === newUserId) continue;
      const collision = existingRoleMap.get(row.peranKesiswaan);
      if (collision && collision.id !== row.id) {
        await exec
          .update(kbkPetugasAkses)
          .set({
            employeeId,
            isActive: collision.isActive || row.isActive,
            updatedAt: now,
          })
          .where(eq(kbkPetugasAkses.id, collision.id));
        await exec.delete(kbkPetugasAkses).where(eq(kbkPetugasAkses.id, row.id));
      } else {
        await exec
          .update(kbkPetugasAkses)
          .set({ userId: newUserId, employeeId, updatedAt: now })
          .where(eq(kbkPetugasAkses.id, row.id));
      }
      summary.kbkRoles += 1;
    }
  }

  // Re-attach PPDB examiner assignments
  const ppdbRows = await exec
    .select({ id: ppdbTesConfig.id, pengujiId: ppdbTesConfig.pengujiId })
    .from(ppdbTesConfig)
    .where(eq(ppdbTesConfig.pengujiEmployeeId, employeeId));

  for (const t of ppdbRows) {
    if (t.pengujiId !== newUserId) {
      await exec
        .update(ppdbTesConfig)
        .set({ pengujiId: newUserId, updatedAt: now })
        .where(eq(ppdbTesConfig.id, t.id));
      summary.ppdbTests += 1;
    }
  }

  return summary;
}
