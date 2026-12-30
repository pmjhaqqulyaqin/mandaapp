import assert from "node:assert/strict";
import crypto from "crypto";
import {
  calculateHaversineDistanceMeters,
  computeEventWindowStatus,
  evaluateAttendanceSecurityAndLocation,
  evaluateImpossibleTravelKmh,
  evaluateParticipantReminderPhase,
} from "./geofence";
import {
  canonicalAttendanceSubmitPayload,
  canonicalDeviceRegisterPayload,
  computeDeviceKeyId,
  maskDeviceKeyId,
  verifyEcdsaSha256Signature,
} from "./cryptoVerifier";

function runUnitTests() {
  // 1. Haversine accuracy check (approx 111m per 0.001 deg lat)
  const distZero = calculateHaversineDistanceMeters(-8.651234, 116.531234, -8.651234, 116.531234);
  assert.equal(distZero, 0);

  const distApprox = calculateHaversineDistanceMeters(-8.651234, 116.531234, -8.652134, 116.531234);
  assert.ok(distApprox > 95 && distApprox < 105, `Expected ~100m, got ${distApprox}`);

  // 2. Server time window status evaluation
  const now = new Date("2027-01-03T00:15:00Z"); // 08:15 WITA
  assert.equal(
    computeEventWindowStatus(new Date("2027-01-03T00:00:00Z"), new Date("2027-01-03T01:00:00Z"), "active", now),
    "SEDANG_BERLANGSUNG"
  );
  assert.equal(
    computeEventWindowStatus(new Date("2027-01-03T01:00:00Z"), new Date("2027-01-03T02:00:00Z"), "active", now),
    "SEGERA_DIBUKA"
  );
  assert.equal(
    computeEventWindowStatus(new Date("2027-01-02T23:00:00Z"), new Date("2027-01-03T00:00:00Z"), "active", now),
    "DITUTUP"
  );

  // 3. Layered GPS + Anti-Fake GPS + Integrity decision matrix
  const baseEvalInput = {
    targetLat: -8.651234,
    targetLng: 116.531234,
    radiusMeters: 100,
    maxAccuracyMeters: 50,
    maxLocationAgeSeconds: 30,
    submittedLat: -8.651334,
    submittedLng: 116.531234,
    accuracyMeters: 12,
    locationCapturedAtMs: now.getTime() - 5_000,
    serverNowMs: now.getTime(),
    isMockReported: false,
    mockPolicy: "reject",
    integrityResult: {
      status: "verified" as const,
      verdictLabel: "MEETS_DEVICE_INTEGRITY",
      packageMatches: true,
      requestHashMatches: true,
      deviceIntegrity: ["MEETS_DEVICE_INTEGRITY"],
    },
    playIntegrityPolicy: "require_device",
  };

  // Valid GPS inside radius
  const validRes = evaluateAttendanceSecurityAndLocation(baseEvalInput);
  assert.equal(validRes.accepted, true);
  assert.equal(validRes.outcome, "DITERIMA");

  // Fake GPS / Mock Location detected -> strictly DITOLAK
  const mockRes = evaluateAttendanceSecurityAndLocation({ ...baseEvalInput, isMockReported: true });
  assert.equal(mockRes.accepted, false);
  assert.equal(mockRes.outcome, "DITOLAK");
  assert.equal(mockRes.eventCode, "MOCK_LOCATION_DETECTED");

  // Play Integrity technical outage -> honest TIDAK_DAPAT_DIVERIFIKASI (NOT false fraud accusation!)
  const techFailRes = evaluateAttendanceSecurityAndLocation({
    ...baseEvalInput,
    integrityResult: {
      status: "unavailable_technical",
      verdictLabel: "PLAY_INTEGRITY_FETCH_ERROR",
      packageMatches: false,
      requestHashMatches: false,
      deviceIntegrity: [],
    },
  });
  assert.equal(techFailRes.accepted, false);
  assert.equal(techFailRes.outcome, "TIDAK_DAPAT_DIVERIFIKASI");

  // Poor GPS accuracy -> DITOLAK (POOR_ACCURACY)
  const poorAccRes = evaluateAttendanceSecurityAndLocation({ ...baseEvalInput, accuracyMeters: 92 });
  assert.equal(poorAccRes.accepted, false);
  assert.equal(poorAccRes.eventCode, "POOR_ACCURACY");

  // Stale timestamp -> DITOLAK (STALE_LOCATION)
  const staleRes = evaluateAttendanceSecurityAndLocation({
    ...baseEvalInput,
    locationCapturedAtMs: now.getTime() - 90_000,
  });
  assert.equal(staleRes.accepted, false);
  assert.equal(staleRes.eventCode, "STALE_LOCATION");

  // Out of radius -> DITOLAK (OUT_OF_RADIUS)
  const outsideRes = evaluateAttendanceSecurityAndLocation({
    ...baseEvalInput,
    submittedLat: -8.655,
  });
  assert.equal(outsideRes.accepted, false);
  assert.equal(outsideRes.eventCode, "OUT_OF_RADIUS");

  // Impossible travel check (> 220 km/h across 5 minutes -> PERLU_PEMERIKSAAN)
  const speed = evaluateImpossibleTravelKmh(
    -8.651234,
    116.531234,
    now.getTime() - 5 * 60_000,
    -8.5833,
    116.1167,
    now.getTime()
  );
  assert.ok(speed !== null && speed > 400, `Expected high speed km/h, got ${speed}`);
  const travelRes = evaluateAttendanceSecurityAndLocation({
    ...baseEvalInput,
    previousValidRecord: {
      lat: -8.5833,
      lng: 116.1167,
      checkedInAtMs: now.getTime() - 5 * 60_000,
    },
  });
  assert.equal(travelRes.accepted, false);
  assert.equal(travelRes.outcome, "PERLU_PEMERIKSAAN");
  assert.equal(travelRes.eventCode, "IMPOSSIBLE_TRAVEL_ANOMALY");

  // 4. ECDSA P-256 Keystore Signature & Anti-Tamper Verification
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const pemPub = publicKey.export({ type: "spki", format: "pem" }).toString();
  const deviceKeyId = computeDeviceKeyId(pemPub);
  assert.equal(deviceKeyId.length, 64);
  assert.ok(maskDeviceKeyId(deviceKeyId).startsWith("DEV-"));

  const regMsg = canonicalDeviceRegisterPayload({
    userId: "user-1",
    challengeId: "chal-1",
    nonce: "nonce-abc",
    deviceKeyId,
  });
  const regSig = crypto.sign("sha256", Buffer.from(regMsg, "utf8"), privateKey).toString("base64");
  assert.equal(verifyEcdsaSha256Signature(pemPub, regMsg, regSig), true);
  assert.equal(verifyEcdsaSha256Signature(pemPub, regMsg + "|tampered", regSig), false);

  const subMsg = canonicalAttendanceSubmitPayload({
    userId: "user-1",
    eventId: "ev-1",
    challengeId: "chal-2",
    nonce: "nonce-xyz",
    idempotencyKey: "idem-1234567890",
    deviceKeyId,
    lat: -8.651234,
    lng: 116.531234,
    accuracy: 12.5,
    locationCapturedAtMs: now.getTime(),
    isMock: false,
    photoHash: "abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890",
  });
  const subSig = crypto.sign("sha256", Buffer.from(subMsg, "utf8"), privateKey).toString("base64");
  assert.equal(verifyEcdsaSha256Signature(pemPub, subMsg, subSig), true);

  // 5. Reminder phase evaluator (opening vs closing_soon, attendance exclusion, inactive exclusion)
  const evOpenAt = new Date("2027-01-03T00:00:00Z"); // 08:00 WITA
  const evCloseAt = new Date("2027-01-03T01:00:00Z"); // 09:00 WITA
  const baseRem = {
    eventStatus: "active",
    checkinOpenAt: evOpenAt,
    checkinCloseAt: evCloseAt,
    enableOpeningReminder: true,
    enableClosingReminder: true,
    closingReminderMinutes: 15,
    hasConfirmedAttendance: false,
    hasPendingManualRequest: false,
  };
  assert.equal(
    evaluateParticipantReminderPhase({ ...baseRem, now: new Date("2027-01-02T23:55:00Z") }),
    null
  );
  assert.equal(
    evaluateParticipantReminderPhase({ ...baseRem, now: new Date("2027-01-03T00:05:00Z") }),
    "opening"
  );
  assert.equal(
    evaluateParticipantReminderPhase({ ...baseRem, now: new Date("2027-01-03T00:44:00Z") }),
    "opening"
  );
  assert.equal(
    evaluateParticipantReminderPhase({ ...baseRem, now: new Date("2027-01-03T00:45:00Z") }),
    "closing_soon"
  );
  assert.equal(
    evaluateParticipantReminderPhase({ ...baseRem, now: new Date("2027-01-03T00:59:59Z") }),
    "closing_soon"
  );
  assert.equal(
    evaluateParticipantReminderPhase({ ...baseRem, now: new Date("2027-01-03T01:00:00Z") }),
    null
  );
  assert.equal(
    evaluateParticipantReminderPhase({
      ...baseRem,
      now: new Date("2027-01-03T00:50:00Z"),
      hasConfirmedAttendance: true,
    }),
    null
  );
  assert.equal(
    evaluateParticipantReminderPhase({
      ...baseRem,
      now: new Date("2027-01-03T00:50:00Z"),
      hasPendingManualRequest: true,
    }),
    null
  );
  assert.equal(
    evaluateParticipantReminderPhase({
      ...baseRem,
      eventStatus: "draft",
      now: new Date("2027-01-03T00:10:00Z"),
    }),
    null
  );
  assert.equal(
    evaluateParticipantReminderPhase({
      ...baseRem,
      eventStatus: "closed",
      now: new Date("2027-01-03T00:10:00Z"),
    }),
    null
  );

  console.log("ALL_EXTERNAL_ATTENDANCE_UNIT_TESTS_PASSED");
}

runUnitTests();
