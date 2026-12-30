import assert from "node:assert/strict";
import {
  mergePreferenceCandidates,
  resolveAdoptedClientUid,
  type PreferenceCandidate,
} from "./portability";

function runPortabilityUnitTests() {
  // 1. Unique clientUid collision resolution during relink adoption
  const taken = new Set<string>(["lkh-abc-123", "tpl-custom-1"]);
  const nonColliding = resolveAdoptedClientUid("99999999-aaaa-bbbb-cccc-111111111111", "lkh-new-456", taken);
  assert.equal(nonColliding, "lkh-new-456");
  assert.ok(taken.has("lkh-new-456"));

  const colliding = resolveAdoptedClientUid("12345678-aaaa-bbbb-cccc-222222222222", "lkh-abc-123", taken);
  assert.equal(colliding, "lkh-abc-123-emp-12345678");
  assert.ok(taken.has(colliding));

  // 2. Merging LKH user preferences across old & new accounts without losing signature/categories
  const empId = "emp-001";
  const newUserId = "user-new-2";
  const oldUserId = "user-old-1";

  const oldEmpPref: PreferenceCandidate = {
    id: "pref-old",
    userId: oldUserId,
    employeeId: empId,
    workingDaysMode: "mon_fri",
    defaultReportPlace: "Selong",
    supervisorName: "Kepala MAN 2",
    supervisorNip: "197001012000011001",
    unitKerja: "Kurikulum",
    signatureUrl: "/uploads/signatures/sig_old.png",
    customCategories: ["Koordinasi", "Pelayanan"],
    agendaStatuses: ["Dinas Luar", "Rapat"],
    updatedAt: new Date("2026-12-20T01:00:00Z"),
  };

  const newEmptyPref: PreferenceCandidate = {
    id: "pref-new",
    userId: newUserId,
    employeeId: null,
    workingDaysMode: "mon_sat",
    defaultReportPlace: null,
    supervisorName: null,
    supervisorNip: null,
    unitKerja: null,
    signatureUrl: null,
    customCategories: ["Rapat Internal", "Koordinasi"],
    agendaStatuses: ["Workshop"],
    updatedAt: new Date("2026-12-30T01:00:00Z"),
  };

  const plan = mergePreferenceCandidates([newEmptyPref, oldEmpPref], empId, newUserId);
  assert.equal(plan.primaryPref.id, "pref-old");
  assert.deepEqual(plan.redundantIds, ["pref-new"]);
  assert.equal(plan.merged.userId, newUserId);
  assert.equal(plan.merged.employeeId, empId);
  assert.equal(plan.merged.workingDaysMode, "mon_fri");
  assert.equal(plan.merged.defaultReportPlace, "Selong");
  assert.equal(plan.merged.signatureUrl, "/uploads/signatures/sig_old.png");
  assert.deepEqual(plan.merged.customCategories, ["Rapat Internal", "Koordinasi", "Pelayanan"]);
  assert.deepEqual(plan.merged.agendaStatuses, ["Workshop", "Dinas Luar", "Rapat"]);
  assert.equal(plan.changed, true);

  // 3. Single already-aligned preference produces changed=false
  const alreadyAligned: PreferenceCandidate = {
    ...oldEmpPref,
    id: "pref-same",
    userId: newUserId,
    employeeId: empId,
  };
  const noopPlan = mergePreferenceCandidates([alreadyAligned], empId, newUserId);
  assert.equal(noopPlan.changed, false);
  assert.deepEqual(noopPlan.redundantIds, []);

  console.log("ALL PORTABILITY UNIT TESTS PASSED (3 scenarios).");
}

runPortabilityUnitTests();
