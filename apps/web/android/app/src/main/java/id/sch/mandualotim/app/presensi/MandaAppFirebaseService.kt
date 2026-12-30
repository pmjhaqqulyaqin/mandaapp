package id.sch.mandualotim.app.presensi

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import id.sch.mandualotim.app.MainActivity
import id.sch.mandualotim.app.R

/**
 * Penerima Push Notification Firebase Cloud Messaging (FCM) untuk Admin, Kepala Madrasah,
 * dan Wakil Kepala Madrasah ketika pegawai berhasil presensi kegiatan eksternal.
 */
class MandaAppFirebaseService : FirebaseMessagingService() {

    companion object {
        const val CHANNEL_ID = "mandaapp_presensi_eksternal"
        const val CHANNEL_NAME = "Presensi Kegiatan Eksternal"
        const val PREFS_FCM = "mandalotim_fcm_prefs"
        const val KEY_FCM_TOKEN = "last_fcm_token"
    }

    override fun onNewToken(token: String) {
        super.onNewToken(token)
        getSharedPreferences(PREFS_FCM, MODE_PRIVATE)
            .edit()
            .putString(KEY_FCM_TOKEN, token)
            .apply()
    }

    override fun onMessageReceived(remoteMessage: RemoteMessage) {
        super.onMessageReceived(remoteMessage)

        val title = remoteMessage.notification?.title
            ?: remoteMessage.data["title"]
            ?: "Presensi Kegiatan Eksternal"
        val body = remoteMessage.notification?.body
            ?: remoteMessage.data["body"]
            ?: "Terdapat aktivitas presensi baru pada MandaApp."
        val targetRoute = remoteMessage.data["route"] ?: "/dashboard/presensi-kegiatan"
        val eventId = remoteMessage.data["eventId"]

        showSystemNotification(title, body, targetRoute, eventId)
    }

    private fun showSystemNotification(
        title: String,
        body: String,
        targetRoute: String,
        eventId: String?
    ) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) return
        }

        val manager = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                CHANNEL_NAME,
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Notifikasi real-time presensi kegiatan eksternal guru & pegawai"
            }
            manager.createNotificationChannel(channel)
        }

        val launchIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra("mandaapp_route", targetRoute)
            if (!eventId.isNullOrBlank()) {
                putExtra("mandaapp_event_id", eventId)
            }
        }

        val pendingFlags = PendingIntent.FLAG_UPDATE_CURRENT or
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0
        val pendingIntent = PendingIntent.getActivity(
            this,
            (System.currentTimeMillis() and 0xFFFFFF).toInt(),
            launchIntent,
            pendingFlags
        )

        val builder = NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)

        manager.notify((System.currentTimeMillis() and 0x7FFFFFFF).toInt(), builder.build())
    }
}
