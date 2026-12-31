package id.sch.mandualotim.app.presensi

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationManager
import android.os.Build
import android.provider.Settings
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyInfo
import android.security.keystore.KeyProperties
import android.util.Base64
import androidx.activity.result.ActivityResult
import androidx.core.content.ContextCompat
import androidx.core.location.LocationCompat
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import com.google.android.gms.location.CurrentLocationRequest
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import com.google.android.gms.tasks.CancellationTokenSource
import com.google.android.play.core.integrity.IntegrityManagerFactory
import com.google.android.play.core.integrity.IntegrityTokenRequest
import com.google.android.play.core.integrity.StandardIntegrityManager
import com.google.firebase.FirebaseApp
import com.google.firebase.messaging.FirebaseMessaging
import id.sch.mandualotim.app.R
import java.io.File
import java.security.KeyFactory
import java.security.KeyPairGenerator
import java.security.KeyStore
import java.security.MessageDigest
import java.security.PrivateKey
import java.security.Signature
import java.security.spec.ECGenParameterSpec
import java.util.Locale
import java.util.concurrent.Executors

/**
 * Plugin Keamanan Native MandaApp untuk Modul Presensi Kegiatan Eksternal.
 * Menangani:
 * 1. AndroidKeyStore ECDSA P-256 single physical device keypair (mandaapp_physical_device_key)
 * 2. FusedLocationProvider High Accuracy + LocationCompat.isMock + heuristic checks
 * 3. Play Integrity API token acquisition bound to canonical SHA-256 requestHash
 * 4. Launching CameraX-only SelfieCaptureActivity (zero gallery/file picker)
 * 5. FCM Token access when Firebase is configured
 */
@CapacitorPlugin(
    name = "PresensiSecurity",
    permissions = [
        Permission(
            strings = [Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION],
            alias = "location"
        ),
        Permission(
            strings = [Manifest.permission.CAMERA],
            alias = "camera"
        )
    ]
)
class PresensiSecurityPlugin : Plugin() {

    companion object {
        private const val ANDROID_KEYSTORE = "AndroidKeyStore"
        private const val KEY_ALIAS = "mandaapp_physical_device_key"
        private const val MAX_LOCATION_UPDATE_AGE_MS = 3000L
        private const val LOCATION_TIMEOUT_MS = 10000L
    }

    private val bgExecutor = Executors.newCachedThreadPool()
    private val fusedLocationClient by lazy {
        LocationServices.getFusedLocationProviderClient(context)
    }

    @Volatile
    private var preparedStandardTokenProvider: StandardIntegrityManager.StandardIntegrityTokenProvider? = null

    @PluginMethod
    fun getDeviceKeyInfo(call: PluginCall) {
        bgExecutor.execute {
            try {
                val ks = KeyStore.getInstance(ANDROID_KEYSTORE).apply { load(null) }
                val hasKey = ks.containsAlias(KEY_ALIAS)
                val out = JSObject().apply {
                    put("hasKey", hasKey)
                    put("deviceMeta", buildDeviceMetaJson())
                }
                if (hasKey) {
                    val cert = ks.getCertificate(KEY_ALIAS)
                    val pubEncoded = cert?.publicKey?.encoded
                    if (pubEncoded != null) {
                        val keyId = sha256HexLower(pubEncoded)
                        out.put("deviceKeyId", keyId)
                        out.put("publicKeyPem", toPemPublicKey(pubEncoded))
                        out.put("keySecurityLevel", inspectKeySecurityLevel(ks))
                    } else {
                        out.put("hasKey", false)
                    }
                }
                call.resolve(out)
            } catch (e: Exception) {
                call.reject("Gagal memeriksa Keystore perangkat: ${e.message}")
            }
        }
    }

    @PluginMethod
    fun prepareDeviceRegistration(call: PluginCall) {
        val userId = call.getString("userId")?.trim()
        val challengeId = call.getString("challengeId")?.trim()
        val nonce = call.getString("nonce")?.trim()

        if (userId.isNullOrEmpty() || challengeId.isNullOrEmpty() || nonce.isNullOrEmpty()) {
            call.reject("Parameter pendaftaran perangkat (userId, challengeId, nonce) wajib diisi.")
            return
        }

        bgExecutor.execute {
            try {
                val keyData = ensurePhysicalDeviceKeyPair(nonce)
                val canonical = "REGISTER|$userId|$challengeId|$nonce|${keyData.deviceKeyId}"
                val signatureB64 = signWithDeviceKey(keyData.privateKey, canonical)
                val reqHash = sha256Base64Url(canonical.toByteArray(Charsets.UTF_8))

                requestPlayIntegrityTokenAsync(reqHash) { integrityToken, integrityErr ->
                    val out = JSObject().apply {
                        put("deviceKeyId", keyData.deviceKeyId)
                        put("publicKeyPem", keyData.publicKeyPem)
                        put("signature", signatureB64)
                        put("attestationChain", keyData.attestationChainJson)
                        put("keySecurityLevel", keyData.securityLevel)
                        put("integrityToken", integrityToken)
                        put("integrityError", integrityErr)
                        put("deviceMeta", buildDeviceMetaJson())
                    }
                    call.resolve(out)
                }
            } catch (e: Exception) {
                call.reject("Gagal membuat kunci kriptografi perangkat: ${e.message}")
            }
        }
    }

    @PluginMethod
    fun collectLocationAndSign(call: PluginCall) {
        if (!hasFineLocationPermission()) {
            requestPermissionForAlias("location", call, "handleLocationPermsForCheck")
            return
        }
        performLocationCheckInternal(call)
    }

    @PermissionCallback
    private fun handleLocationPermsForCheck(call: PluginCall) {
        if (!hasFineLocationPermission()) {
            call.resolve(
                JSObject().apply {
                    put("gpsEnabled", false)
                    put("code", "FINE_LOCATION_REQUIRED")
                    put(
                        "message",
                        "Izin Lokasi Presisi (Tepat) ditolak. Aktifkan izin lokasi tepat pada pengaturan aplikasi Android."
                    )
                }
            )
            return
        }
        performLocationCheckInternal(call)
    }

    @SuppressLint("MissingPermission")
    private fun performLocationCheckInternal(call: PluginCall) {
        val userId = call.getString("userId")?.trim()
        val eventId = call.getString("eventId")?.trim()
        val challengeId = call.getString("challengeId")?.trim()
        val nonce = call.getString("nonce")?.trim()

        if (userId.isNullOrEmpty() || eventId.isNullOrEmpty() || challengeId.isNullOrEmpty() || nonce.isNullOrEmpty()) {
            call.reject("Parameter verifikasi lokasi tidak lengkap.")
            return
        }

        if (!isDeviceLocationEnabled()) {
            call.resolve(
                JSObject().apply {
                    put("gpsEnabled", false)
                    put("code", "GPS_DISABLED")
                    put("message", "Layanan GPS pada HP masih mati. Aktifkan Lokasi / GPS terlebih dahulu.")
                }
            )
            return
        }

        val cts = CancellationTokenSource()
        val req = CurrentLocationRequest.Builder()
            .setPriority(Priority.PRIORITY_HIGH_ACCURACY)
            .setMaxUpdateAgeMillis(MAX_LOCATION_UPDATE_AGE_MS)
            .setDurationMillis(LOCATION_TIMEOUT_MS)
            .build()

        fusedLocationClient.getCurrentLocation(req, cts.token)
            .addOnSuccessListener { location: Location? ->
                if (location == null) {
                    call.resolve(
                        JSObject().apply {
                            put("gpsEnabled", false)
                            put("code", "GPS_FIX_FAILED")
                            put("message", "Gagal mendapatkan titik koordinat GPS. Pastikan berada di area terbuka dan coba lagi.")
                        }
                    )
                    return@addOnSuccessListener
                }

                bgExecutor.execute {
                    try {
                        val keyData = getExistingPhysicalKeyPairOrNull()
                        if (keyData == null) {
                            call.reject("Perangkat belum memiliki kunci registrasi Keystore. Lakukan pendaftaran perangkat terlebih dahulu.")
                            return@execute
                        }

                        val latStr = String.format(Locale.US, "%.7f", location.latitude)
                        val lngStr = String.format(Locale.US, "%.7f", location.longitude)
                        val accStr = String.format(Locale.US, "%.2f", location.accuracy)
                        val lat = latStr.toDouble()
                        val lng = lngStr.toDouble()
                        val accuracy = accStr.toDouble()
                        val capturedAtMs = location.time
                        val isMock = LocationCompat.isMock(location)
                        val emu = detectEmulatorSuspected()
                        val rooted = detectRootSuspected()
                        val devMockSetting = isDevMockSettingEnabled()

                        val canonical = listOf(
                            "LOCCHECK",
                            userId,
                            eventId,
                            challengeId,
                            nonce,
                            keyData.deviceKeyId,
                            latStr,
                            lngStr,
                            accStr,
                            capturedAtMs.toString(),
                            if (isMock) "1" else "0"
                        ).joinToString("|")

                        val signatureB64 = signWithDeviceKey(keyData.privateKey, canonical)
                        val reqHash = sha256Base64Url(canonical.toByteArray(Charsets.UTF_8))

                        requestPlayIntegrityTokenAsync(reqHash) { integrityToken, integrityErr ->
                            val out = JSObject().apply {
                                put("gpsEnabled", true)
                                put("lat", lat)
                                put("lng", lng)
                                put("accuracy", accuracy)
                                put("locationCapturedAtMs", capturedAtMs)
                                put("isMock", isMock)
                                put("emulatorSuspected", emu)
                                put("rootSuspected", rooted)
                                put("devMockSettingEnabled", devMockSetting)
                                put("deviceKeyId", keyData.deviceKeyId)
                                put("signature", signatureB64)
                                put("integrityToken", integrityToken)
                                put("integrityError", integrityErr)
                            }
                            call.resolve(out)
                        }
                    } catch (e: Exception) {
                        call.reject("Gagal menandatangani data lokasi: ${e.message}")
                    }
                }
            }
            .addOnFailureListener { e ->
                call.resolve(
                    JSObject().apply {
                        put("gpsEnabled", false)
                        put("code", "GPS_PROVIDER_ERROR")
                        put("message", "Gangguan layanan lokasi perangkat: ${e.localizedMessage ?: "Unknown"}")
                    }
                )
            }
    }

    @PluginMethod
    fun captureSelfie(call: PluginCall) {
        if (getPermissionState("camera") != PermissionState.GRANTED) {
            requestPermissionForAlias("camera", call, "handleCameraPermissionForSelfie")
            return
        }
        launchSelfieActivity(call)
    }

    @PermissionCallback
    private fun handleCameraPermissionForSelfie(call: PluginCall) {
        if (getPermissionState("camera") != PermissionState.GRANTED) {
            call.reject("Izin kamera ditolak. Kamera depan wajib diaktifkan untuk mengambil selfie presensi.")
            return
        }
        launchSelfieActivity(call)
    }

    private fun launchSelfieActivity(call: PluginCall) {
        val intent = Intent(context, SelfieCaptureActivity::class.java).apply {
            val title = call.getString("eventTitle") ?: "Presensi Kegiatan Eksternal"
            putExtra(SelfieCaptureActivity.EXTRA_EVENT_TITLE, title)
        }
        startActivityForResult(call, intent, "handleSelfieCaptureResult")
    }

    @ActivityCallback
    private fun handleSelfieCaptureResult(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        if (result.resultCode != Activity.RESULT_OK) {
            call.reject("Pengambilan selfie dibatalkan oleh pengguna.")
            return
        }
        val path = result.data?.getStringExtra(SelfieCaptureActivity.EXTRA_PHOTO_PATH)
        if (path.isNullOrBlank()) {
            call.reject("Berkas foto selfie tidak ditemukan.")
            return
        }

        bgExecutor.execute {
            try {
                val file = File(path)
                if (!file.exists()) {
                    call.reject("Berkas sementara foto selfie sudah terhapus.")
                    return@execute
                }
                val bytes = file.readBytes()
                val hashHex = sha256HexLower(bytes)
                val b64 = Base64.encodeToString(bytes, Base64.NO_WRAP)
                val resolvedMime = if (file.name.lowercase().endsWith(".webp")) "image/webp" else "image/jpeg"
                file.delete()

                call.resolve(
                    JSObject().apply {
                        put("photoHash", hashHex)
                        put("photoBase64", b64)
                        put("mimeType", resolvedMime)
                        put("sizeBytes", bytes.size)
                        put("capturedAtMs", System.currentTimeMillis())
                    }
                )
            } catch (e: Exception) {
                call.reject("Gagal membaca foto selfie: ${e.message}")
            }
        }
    }

    @PluginMethod
    fun signAttendanceSubmission(call: PluginCall) {
        if (!hasFineLocationPermission()) {
            call.reject("Izin lokasi presisi dibutuhkan untuk mengirim presensi.")
            return
        }
        performSubmissionSigningInternal(call)
    }

    @SuppressLint("MissingPermission")
    private fun performSubmissionSigningInternal(call: PluginCall) {
        val userId = call.getString("userId")?.trim()
        val eventId = call.getString("eventId")?.trim()
        val challengeId = call.getString("challengeId")?.trim()
        val nonce = call.getString("nonce")?.trim()
        val idempotencyKey = call.getString("idempotencyKey")?.trim()
        val photoHash = call.getString("photoHash")?.trim()?.lowercase(Locale.ROOT)

        if (
            userId.isNullOrEmpty() ||
            eventId.isNullOrEmpty() ||
            challengeId.isNullOrEmpty() ||
            nonce.isNullOrEmpty() ||
            idempotencyKey.isNullOrEmpty() ||
            photoHash.isNullOrEmpty()
        ) {
            call.reject("Parameter pengiriman presensi tidak lengkap.")
            return
        }

        if (!isDeviceLocationEnabled()) {
            call.reject("GPS dalam kondisi nonaktif saat akan mengirim presensi.")
            return
        }

        val cts = CancellationTokenSource()
        val req = CurrentLocationRequest.Builder()
            .setPriority(Priority.PRIORITY_HIGH_ACCURACY)
            .setMaxUpdateAgeMillis(MAX_LOCATION_UPDATE_AGE_MS)
            .setDurationMillis(LOCATION_TIMEOUT_MS)
            .build()

        fusedLocationClient.getCurrentLocation(req, cts.token)
            .addOnSuccessListener { location: Location? ->
                if (location == null) {
                    call.reject("Gagal memperoleh lokasi GPS terkini saat mengirim presensi.")
                    return@addOnSuccessListener
                }

                bgExecutor.execute {
                    try {
                        val keyData = getExistingPhysicalKeyPairOrNull()
                        if (keyData == null) {
                            call.reject("Kunci Keystore perangkat tidak ditemukan.")
                            return@execute
                        }

                        val latStr = String.format(Locale.US, "%.7f", location.latitude)
                        val lngStr = String.format(Locale.US, "%.7f", location.longitude)
                        val accStr = String.format(Locale.US, "%.2f", location.accuracy)
                        val capturedAtMs = location.time
                        val isMock = LocationCompat.isMock(location)
                        val emu = detectEmulatorSuspected()
                        val rooted = detectRootSuspected()
                        val devMockSetting = isDevMockSettingEnabled()

                        val canonical = listOf(
                            "SUBMIT",
                            userId,
                            eventId,
                            challengeId,
                            nonce,
                            idempotencyKey,
                            keyData.deviceKeyId,
                            latStr,
                            lngStr,
                            accStr,
                            capturedAtMs.toString(),
                            if (isMock) "1" else "0",
                            photoHash
                        ).joinToString("|")

                        val signatureB64 = signWithDeviceKey(keyData.privateKey, canonical)
                        val reqHash = sha256Base64Url(canonical.toByteArray(Charsets.UTF_8))

                        requestPlayIntegrityTokenAsync(reqHash) { integrityToken, integrityErr ->
                            val out = JSObject().apply {
                                put("lat", latStr.toDouble())
                                put("lng", lngStr.toDouble())
                                put("accuracy", accStr.toDouble())
                                put("locationCapturedAtMs", capturedAtMs)
                                put("isMock", isMock)
                                put("emulatorSuspected", emu)
                                put("rootSuspected", rooted)
                                put("devMockSettingEnabled", devMockSetting)
                                put("deviceKeyId", keyData.deviceKeyId)
                                put("signature", signatureB64)
                                put("integrityToken", integrityToken)
                                put("integrityError", integrityErr)
                            }
                            call.resolve(out)
                        }
                    } catch (e: Exception) {
                        call.reject("Gagal menandatangani paket presensi: ${e.message}")
                    }
                }
            }
            .addOnFailureListener { e ->
                call.reject("Gagal membaca GPS akhir sebelum kirim: ${e.localizedMessage ?: "Unknown"}")
            }
    }

    @PluginMethod
    fun getFcmToken(call: PluginCall) {
        try {
            if (FirebaseApp.getApps(context).isEmpty()) {
                val cached = context.getSharedPreferences(MandaAppFirebaseService.PREFS_FCM, Context.MODE_PRIVATE)
                    .getString(MandaAppFirebaseService.KEY_FCM_TOKEN, null)
                call.resolve(
                    JSObject().apply {
                        put("available", !cached.isNullOrBlank())
                        put("token", cached)
                        put("reason", if (cached.isNullOrBlank()) "FCM_NOT_CONFIGURED" else null)
                    }
                )
                return
            }

            FirebaseMessaging.getInstance().token
                .addOnSuccessListener { token ->
                    call.resolve(
                        JSObject().apply {
                            put("available", true)
                            put("token", token)
                        }
                    )
                }
                .addOnFailureListener { err ->
                    call.resolve(
                        JSObject().apply {
                            put("available", false)
                            put("token", null)
                            put("reason", err.localizedMessage ?: "FCM_TOKEN_UNAVAILABLE")
                        }
                    )
                }
        } catch (e: Exception) {
            call.resolve(
                JSObject().apply {
                    put("available", false)
                    put("token", null)
                    put("reason", e.localizedMessage ?: "FCM_ERROR")
                }
            )
        }
    }

    // ─── Internal Cryptographic & Hardware Helpers ───

    private data class DeviceKeyData(
        val deviceKeyId: String,
        val publicKeyPem: String,
        val privateKey: PrivateKey,
        val attestationChainJson: JSArray,
        val securityLevel: String
    )

    private fun ensurePhysicalDeviceKeyPair(challengeNonce: String): DeviceKeyData {
        val ks = KeyStore.getInstance(ANDROID_KEYSTORE).apply { load(null) }
        if (!ks.containsAlias(KEY_ALIAS)) {
            generatePhysicalDeviceKeyPair(challengeNonce)
        }
        return getExistingPhysicalKeyPairOrNull()
            ?: throw IllegalStateException("Kunci Keystore tidak tersedia setelah pembuatan.")
    }

    private fun getExistingPhysicalKeyPairOrNull(): DeviceKeyData? {
        val ks = KeyStore.getInstance(ANDROID_KEYSTORE).apply { load(null) }
        if (!ks.containsAlias(KEY_ALIAS)) return null
        val privateKey = ks.getKey(KEY_ALIAS, null) as? PrivateKey ?: return null
        val chain = ks.getCertificateChain(KEY_ALIAS) ?: return null
        if (chain.isEmpty()) return null

        val pubBytes = chain[0].publicKey.encoded
        val keyId = sha256HexLower(pubBytes)
        val pem = toPemPublicKey(pubBytes)
        val chainJson = JSArray()
        for (cert in chain) {
            chainJson.put(Base64.encodeToString(cert.encoded, Base64.NO_WRAP))
        }
        val secLevel = inspectKeySecurityLevel(ks)
        return DeviceKeyData(keyId, pem, privateKey, chainJson, secLevel)
    }

    private fun generatePhysicalDeviceKeyPair(challengeNonce: String) {
        val specBuilder = { useStrongBox: Boolean, withAttestation: Boolean ->
            val builder = KeyGenParameterSpec.Builder(
                KEY_ALIAS,
                KeyProperties.PURPOSE_SIGN or KeyProperties.PURPOSE_VERIFY
            )
                .setAlgorithmParameterSpec(ECGenParameterSpec("secp256r1"))
                .setDigests(KeyProperties.DIGEST_SHA256)
            if (withAttestation && Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                builder.setAttestationChallenge(challengeNonce.toByteArray(Charsets.UTF_8))
            }
            if (useStrongBox && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                builder.setIsStrongBoxBacked(true)
            }
            builder.build()
        }

        val attempts = listOf(
            Pair(Build.VERSION.SDK_INT >= Build.VERSION_CODES.P, true),
            Pair(false, true),
            Pair(false, false)
        )

        var lastError: Exception? = null
        for ((strongBox, attestation) in attempts) {
            try {
                val kpg = KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_EC, ANDROID_KEYSTORE)
                kpg.initialize(specBuilder(strongBox, attestation))
                kpg.generateKeyPair()
                return
            } catch (e: Exception) {
                lastError = e
            }
        }
        throw (lastError ?: IllegalStateException("Gagal membuat pasangan kunci ECDSA P-256."))
    }

    private fun inspectKeySecurityLevel(ks: KeyStore): String {
        return try {
            val privKey = ks.getKey(KEY_ALIAS, null) as? PrivateKey ?: return "unknown"
            val factory = KeyFactory.getInstance(privKey.algorithm, ANDROID_KEYSTORE)
            val info = factory.getKeySpec(privKey, KeyInfo::class.java)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                when (info.securityLevel) {
                    KeyProperties.SECURITY_LEVEL_STRONGBOX -> "strongbox"
                    KeyProperties.SECURITY_LEVEL_TRUSTED_ENVIRONMENT -> "trusted_environment"
                    KeyProperties.SECURITY_LEVEL_SOFTWARE -> "software"
                    else -> "unknown"
                }
            } else {
                @Suppress("DEPRECATION")
                if (info.isInsideSecureHardware) "trusted_environment" else "software"
            }
        } catch (_: Exception) {
            "unknown"
        }
    }

    private fun signWithDeviceKey(privateKey: PrivateKey, canonicalMessage: String): String {
        val signer = Signature.getInstance("SHA256withECDSA")
        signer.initSign(privateKey)
        signer.update(canonicalMessage.toByteArray(Charsets.UTF_8))
        val derSignature = signer.sign()
        return Base64.encodeToString(derSignature, Base64.NO_WRAP)
    }

    private fun requestPlayIntegrityTokenAsync(
        requestHash: String,
        callback: (token: String?, err: String?) -> Unit
    ) {
        val cloudProjectNum = context.getString(R.string.play_cloud_project_number)
            .trim()
            .toLongOrNull() ?: 0L

        if (cloudProjectNum > 0L) {
            try {
                val cachedProvider = preparedStandardTokenProvider
                if (cachedProvider != null) {
                    val tokenReq = StandardIntegrityManager.StandardIntegrityTokenRequest.builder()
                        .setRequestHash(requestHash)
                        .build()
                    cachedProvider.request(tokenReq)
                        .addOnSuccessListener { resp -> callback(resp.token(), null) }
                        .addOnFailureListener { err -> callback(null, err.localizedMessage ?: "INTEGRITY_STANDARD_FAIL") }
                    return
                }

                val stdManager = IntegrityManagerFactory.createStandard(context)
                val prepReq = StandardIntegrityManager.PrepareIntegrityTokenRequest.builder()
                    .setCloudProjectNumber(cloudProjectNum)
                    .build()
                stdManager.prepareIntegrityToken(prepReq)
                    .addOnSuccessListener { provider ->
                        preparedStandardTokenProvider = provider
                        val tokenReq = StandardIntegrityManager.StandardIntegrityTokenRequest.builder()
                            .setRequestHash(requestHash)
                            .build()
                        provider.request(tokenReq)
                            .addOnSuccessListener { resp -> callback(resp.token(), null) }
                            .addOnFailureListener { err -> callback(null, err.localizedMessage ?: "INTEGRITY_STANDARD_FAIL") }
                    }
                    .addOnFailureListener { err ->
                        callback(null, err.localizedMessage ?: "INTEGRITY_PREPARE_FAIL")
                    }
                return
            } catch (e: Exception) {
                callback(null, e.localizedMessage ?: "INTEGRITY_STANDARD_EXC")
                return
            }
        }

        // Fallback ke Classic IntegrityManager (mendukung aplikasi yang tertaut langsung ke Play Console)
        try {
            val manager = IntegrityManagerFactory.create(context)
            val req = IntegrityTokenRequest.builder()
                .setNonce(requestHash)
                .build()
            manager.requestIntegrityToken(req)
                .addOnSuccessListener { resp -> callback(resp.token(), null) }
                .addOnFailureListener { err -> callback(null, err.localizedMessage ?: "PLAY_INTEGRITY_UNAVAILABLE") }
        } catch (e: Exception) {
            callback(null, e.localizedMessage ?: "PLAY_INTEGRITY_UNAVAILABLE")
        }
    }

    private fun hasFineLocationPermission(): Boolean =
        ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) ==
            PackageManager.PERMISSION_GRANTED

    private fun isDeviceLocationEnabled(): Boolean {
        val lm = context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager ?: return false
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            lm.isLocationEnabled
        } else {
            @Suppress("DEPRECATION")
            lm.isProviderEnabled(LocationManager.GPS_PROVIDER) ||
                lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER)
        }
    }

    private fun isDevMockSettingEnabled(): Boolean {
        return try {
            @Suppress("DEPRECATION")
            Settings.Secure.getString(context.contentResolver, Settings.Secure.ALLOW_MOCK_LOCATION) == "1"
        } catch (_: Exception) {
            false
        }
    }

    private fun detectEmulatorSuspected(): Boolean {
        val fp = Build.FINGERPRINT.lowercase(Locale.ROOT)
        val model = Build.MODEL.lowercase(Locale.ROOT)
        val hw = Build.HARDWARE.lowercase(Locale.ROOT)
        val product = Build.PRODUCT.lowercase(Locale.ROOT)
        val manu = Build.MANUFACTURER.lowercase(Locale.ROOT)
        return fp.startsWith("generic") ||
            fp.startsWith("unknown") ||
            model.contains("google_sdk") ||
            model.contains("emulator") ||
            model.contains("android sdk built for") ||
            manu.contains("genymotion") ||
            hw.contains("goldfish") ||
            hw.contains("ranchu") ||
            product.contains("sdk_gphone") ||
            product.contains("vbox86p") ||
            product.contains("emulator") ||
            product.contains("simulator")
    }

    private fun detectRootSuspected(): Boolean {
        val tags = Build.TAGS
        if (tags != null && tags.contains("test-keys")) return true
        val suPaths = arrayOf(
            "/system/app/Superuser.apk",
            "/sbin/su",
            "/system/bin/su",
            "/system/xbin/su",
            "/data/local/xbin/su",
            "/data/local/bin/su",
            "/system/sd/xbin/su",
            "/system/bin/failsafe/su",
            "/data/local/su",
            "/su/bin/su"
        )
        return suPaths.any { path ->
            try {
                File(path).exists()
            } catch (_: Exception) {
                false
            }
        }
    }

    private fun buildDeviceMetaJson(): JSObject {
        val appVer = try {
            val pInfo = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                context.packageManager.getPackageInfo(
                    context.packageName,
                    PackageManager.PackageInfoFlags.of(0)
                )
            } else {
                @Suppress("DEPRECATION")
                context.packageManager.getPackageInfo(context.packageName, 0)
            }
            pInfo.versionName ?: "1.0.7"
        } catch (_: Exception) {
            "1.0.7"
        }
        return JSObject().apply {
            put("model", "${Build.MANUFACTURER} ${Build.MODEL}".trim())
            put("manufacturer", Build.MANUFACTURER)
            put("osVersion", "Android ${Build.VERSION.RELEASE}")
            put("sdkInt", Build.VERSION.SDK_INT)
            put("appVersion", appVer)
        }
    }

    private fun toPemPublicKey(spkiDer: ByteArray): String {
        val b64 = Base64.encodeToString(spkiDer, Base64.NO_WRAP)
        val wrapped = b64.chunked(64).joinToString("\n")
        return "-----BEGIN PUBLIC KEY-----\n$wrapped\n-----END PUBLIC KEY-----"
    }

    private fun sha256HexLower(bytes: ByteArray): String {
        val digest = MessageDigest.getInstance("SHA-256").digest(bytes)
        return digest.joinToString("") { "%02x".format(it) }
    }

    private fun sha256Base64Url(bytes: ByteArray): String {
        val digest = MessageDigest.getInstance("SHA-256").digest(bytes)
        return Base64.encodeToString(digest, Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)
    }
}
