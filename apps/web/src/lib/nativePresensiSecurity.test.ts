import assert from 'node:assert/strict';
import { base64ToSelfieFile, generateUuidV4 } from './nativePresensiSecurity';

function runNativeSelfieHelperTests() {
  const samplePayload = Buffer.from('fake-webp-binary').toString('base64');

  const webpFromJpgName = base64ToSelfieFile(samplePayload, 'selfie_abc.jpg', 'image/webp');
  assert.equal(webpFromJpgName.name, 'selfie_abc.webp');
  assert.equal(webpFromJpgName.type, 'image/webp');
  assert.equal(webpFromJpgName.size, Buffer.byteLength('fake-webp-binary'));

  const defaultWebp = base64ToSelfieFile(samplePayload, undefined, 'image/webp');
  assert.equal(defaultWebp.name, 'selfie_presensi.webp');
  assert.equal(defaultWebp.type, 'image/webp');

  const fallbackJpeg = base64ToSelfieFile(samplePayload, 'selfie_legacy.jpg');
  assert.equal(fallbackJpeg.name, 'selfie_legacy.jpg');
  assert.equal(fallbackJpeg.type, 'image/jpeg');

  const uuid = generateUuidV4();
  assert.match(uuid, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);

  console.log('ALL_NATIVE_PRESENSI_SECURITY_TESTS_PASSED');
}

runNativeSelfieHelperTests();
