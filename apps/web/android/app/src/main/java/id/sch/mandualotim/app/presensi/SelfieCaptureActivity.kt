package id.sch.mandualotim.app.presensi

import android.app.Activity
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import android.graphics.RectF
import android.graphics.Typeface
import android.os.Bundle
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.Button
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileOutputStream
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import kotlin.math.max
import kotlin.math.roundToInt

/**
 * Kamera selfie langsung berbasis CameraX (CameraSelector.DEFAULT_FRONT_CAMERA saja).
 * Tidak menyediakan tombol upload galeri atau pemilihan berkas penyimpanan.
 */
class SelfieCaptureActivity : AppCompatActivity() {

    companion object {
        const val EXTRA_EVENT_TITLE = "extra_event_title"
        const val EXTRA_PHOTO_PATH = "extra_photo_path"
        const val MAX_IMAGE_DIM = 640
        const val WEBP_QUALITY = 68
    }

    private lateinit var previewView: PreviewView
    private lateinit var previewImageView: ImageView
    private lateinit var guideOverlay: View
    private lateinit var captureBtn: Button
    private lateinit var previewActionsRow: LinearLayout
    private lateinit var retakeBtn: Button
    private lateinit var confirmBtn: Button
    private lateinit var statusHintText: TextView

    private var imageCapture: ImageCapture? = null
    private lateinit var cameraExecutor: ExecutorService
    private var capturedTempFile: File? = null
    private var isCapturing = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        cameraExecutor = Executors.newSingleThreadExecutor()

        val eventTitle = intent.getStringExtra(EXTRA_EVENT_TITLE) ?: "Presensi Kegiatan Eksternal"
        buildUi(eventTitle)
        startFrontCamera()
    }

    override fun onDestroy() {
        cameraExecutor.shutdown()
        super.onDestroy()
    }

    private fun dp(value: Int): Int =
        TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value.toFloat(),
            resources.displayMetrics
        ).roundToInt()

    private fun buildUi(eventTitle: String) {
        val root = FrameLayout(this).apply {
            setBackgroundColor(Color.BLACK)
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }

        previewView = PreviewView(this).apply {
            implementationMode = PreviewView.ImplementationMode.COMPATIBLE
            scaleType = PreviewView.ScaleType.FILL_CENTER
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }
        root.addView(previewView)

        previewImageView = ImageView(this).apply {
            visibility = View.GONE
            scaleType = ImageView.ScaleType.CENTER_CROP
            setBackgroundColor(Color.BLACK)
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }
        root.addView(previewImageView)

        guideOverlay = OvalGuideOverlay(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }
        root.addView(guideOverlay)

        // Top Bar
        val topBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(16), dp(40), dp(16), dp(14))
            setBackgroundColor(Color.argb(150, 10, 36, 29))
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                Gravity.TOP
            )
        }

        val closeBtn = Button(this).apply {
            text = "Batal"
            setTextColor(Color.WHITE)
            textSize = 13f
            setBackgroundColor(Color.argb(180, 30, 41, 59))
            setPadding(dp(14), dp(8), dp(14), dp(8))
            setOnClickListener {
                deleteTempFile()
                setResult(Activity.RESULT_CANCELED)
                finish()
            }
        }
        topBar.addView(closeBtn)

        val titleCol = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(12), 0, 0, 0)
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        }
        val titleTv = TextView(this).apply {
            text = eventTitle
            setTextColor(Color.WHITE)
            textSize = 14f
            setTypeface(null, Typeface.BOLD)
            maxLines = 1
        }
        val subtitleTv = TextView(this).apply {
            text = "Kamera Depan Langsung (Anti Galeri)"
            setTextColor(Color.parseColor("#A7F3D0"))
            textSize = 11f
        }
        titleCol.addView(titleTv)
        titleCol.addView(subtitleTv)
        topBar.addView(titleCol)
        root.addView(topBar)

        // Bottom Controls
        val bottomPanel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(dp(20), dp(16), dp(20), dp(36))
            setBackgroundColor(Color.argb(190, 10, 36, 29))
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                Gravity.BOTTOM
            )
        }

        statusHintText = TextView(this).apply {
            text = "Posisikan wajah di dalam bingkai oval dan pastikan cahaya cukup."
            setTextColor(Color.parseColor("#ECFDF5"))
            textSize = 12f
            gravity = Gravity.CENTER
            setPadding(0, 0, 0, dp(14))
        }
        bottomPanel.addView(statusHintText)

        captureBtn = Button(this).apply {
            text = "Ambil Foto Selfie"
            setTextColor(Color.WHITE)
            textSize = 15f
            setTypeface(null, Typeface.BOLD)
            setBackgroundColor(Color.parseColor("#059669"))
            setPadding(dp(28), dp(14), dp(28), dp(14))
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            )
            setOnClickListener { takeSelfie() }
        }
        bottomPanel.addView(captureBtn)

        previewActionsRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            visibility = View.GONE
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            )
        }

        retakeBtn = Button(this).apply {
            text = "Foto Ulang"
            setTextColor(Color.WHITE)
            textSize = 14f
            setTypeface(null, Typeface.BOLD)
            setBackgroundColor(Color.parseColor("#475569"))
            setPadding(dp(12), dp(14), dp(12), dp(14))
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                marginEnd = dp(10)
            }
            setOnClickListener { switchToCaptureMode() }
        }
        confirmBtn = Button(this).apply {
            text = "Gunakan Foto"
            setTextColor(Color.WHITE)
            textSize = 14f
            setTypeface(null, Typeface.BOLD)
            setBackgroundColor(Color.parseColor("#059669"))
            setPadding(dp(12), dp(14), dp(12), dp(14))
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            setOnClickListener {
                val path = capturedTempFile?.absolutePath
                if (path == null || !File(path).exists()) {
                    Toast.makeText(this@SelfieCaptureActivity, "Foto belum siap, silakan ulangi.", Toast.LENGTH_SHORT).show()
                    switchToCaptureMode()
                    return@setOnClickListener
                }
                val result = Intent().apply {
                    putExtra(EXTRA_PHOTO_PATH, path)
                }
                setResult(Activity.RESULT_OK, result)
                finish()
            }
        }
        previewActionsRow.addView(retakeBtn)
        previewActionsRow.addView(confirmBtn)
        bottomPanel.addView(previewActionsRow)

        root.addView(bottomPanel)
        setContentView(root)
    }

    private fun startFrontCamera() {
        val providerFuture = ProcessCameraProvider.getInstance(this)
        providerFuture.addListener({
            try {
                val cameraProvider = providerFuture.get()
                val preview = Preview.Builder().build().also {
                    it.surfaceProvider = previewView.surfaceProvider
                }
                val resolutionSelector = androidx.camera.core.resolutionselector.ResolutionSelector.Builder()
                    .setResolutionStrategy(
                        androidx.camera.core.resolutionselector.ResolutionStrategy(
                            android.util.Size(720, 960),
                            androidx.camera.core.resolutionselector.ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER
                        )
                    )
                    .build()
                imageCapture = ImageCapture.Builder()
                    .setCaptureMode(ImageCapture.CAPTURE_MODE_MINIMIZE_LATENCY)
                    .setResolutionSelector(resolutionSelector)
                    .build()

                val selector = CameraSelector.DEFAULT_FRONT_CAMERA
                if (!cameraProvider.hasCamera(selector)) {
                    Toast.makeText(this, "Kamera depan tidak ditemukan pada perangkat ini.", Toast.LENGTH_LONG).show()
                    setResult(Activity.RESULT_CANCELED)
                    finish()
                    return@addListener
                }

                cameraProvider.unbindAll()
                cameraProvider.bindToLifecycle(this, selector, preview, imageCapture)
            } catch (e: Exception) {
                Toast.makeText(this, "Gagal membuka kamera depan: ${e.message}", Toast.LENGTH_LONG).show()
                setResult(Activity.RESULT_CANCELED)
                finish()
            }
        }, ContextCompat.getMainExecutor(this))
    }

    private fun takeSelfie() {
        if (isCapturing) return
        val capture = imageCapture ?: return
        isCapturing = true
        captureBtn.isEnabled = false
        captureBtn.text = "Memproses Foto..."

        capture.takePicture(cameraExecutor, object : ImageCapture.OnImageCapturedCallback() {
            override fun onCaptureSuccess(image: ImageProxy) {
                try {
                    val savedFile = processAndSaveBitmap(image)
                    runOnUiThread {
                        isCapturing = false
                        captureBtn.isEnabled = true
                        captureBtn.text = "Ambil Foto Selfie"
                        if (savedFile != null) {
                            deleteTempFile()
                            capturedTempFile = savedFile
                            val previewBmp = BitmapFactory.decodeFile(savedFile.absolutePath)
                            previewImageView.setImageBitmap(previewBmp)
                            switchToPreviewMode()
                        } else {
                            Toast.makeText(this@SelfieCaptureActivity, "Gagal memproses foto kamera.", Toast.LENGTH_SHORT).show()
                        }
                    }
                } finally {
                    image.close()
                }
            }

            override fun onError(exception: ImageCaptureException) {
                runOnUiThread {
                    isCapturing = false
                    captureBtn.isEnabled = true
                    captureBtn.text = "Ambil Foto Selfie"
                    Toast.makeText(
                        this@SelfieCaptureActivity,
                        "Gagal mengambil foto: ${exception.message}",
                        Toast.LENGTH_SHORT
                    ).show()
                }
            }
        })
    }

    private fun processAndSaveBitmap(image: ImageProxy): File? {
        return try {
            val buffer = image.planes[0].buffer
            val bytes = ByteArray(buffer.remaining())
            buffer.get(bytes)

            var bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.size) ?: return null
            val rotation = image.imageInfo.rotationDegrees

            val matrix = Matrix()
            if (rotation != 0) {
                matrix.postRotate(rotation.toFloat())
            }
            // Mirror front camera horizontally so preview matches natural mirror view
            matrix.postScale(-1f, 1f, bitmap.width / 2f, bitmap.height / 2f)

            val transformed = Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, matrix, true)
            if (transformed !== bitmap) bitmap.recycle()
            bitmap = transformed

            val maxSide = max(bitmap.width, bitmap.height)
            if (maxSide > MAX_IMAGE_DIM) {
                val ratio = MAX_IMAGE_DIM.toFloat() / maxSide.toFloat()
                val targetW = (bitmap.width * ratio).roundToInt()
                val targetH = (bitmap.height * ratio).roundToInt()
                val scaled = Bitmap.createScaledBitmap(bitmap, targetW, targetH, true)
                if (scaled !== bitmap) bitmap.recycle()
                bitmap = scaled
            }

            val outStream = ByteArrayOutputStream()
            val compressFormat = if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.R) {
                Bitmap.CompressFormat.WEBP_LOSSY
            } else {
                @Suppress("DEPRECATION")
                Bitmap.CompressFormat.WEBP
            }
            bitmap.compress(compressFormat, WEBP_QUALITY, outStream)
            bitmap.recycle()

            val file = File(cacheDir, "selfie_presensi_${System.currentTimeMillis()}.webp")
            FileOutputStream(file).use { fos ->
                fos.write(outStream.toByteArray())
            }
            file
        } catch (_: Exception) {
            null
        }
    }

    private fun switchToPreviewMode() {
        previewView.visibility = View.GONE
        guideOverlay.visibility = View.GONE
        previewImageView.visibility = View.VISIBLE
        captureBtn.visibility = View.GONE
        previewActionsRow.visibility = View.VISIBLE
        statusHintText.text = "Periksa hasil foto selfie sebelum mengirim presensi."
    }

    private fun switchToCaptureMode() {
        deleteTempFile()
        previewImageView.setImageDrawable(null)
        previewImageView.visibility = View.GONE
        previewView.visibility = View.VISIBLE
        guideOverlay.visibility = View.VISIBLE
        previewActionsRow.visibility = View.GONE
        captureBtn.visibility = View.VISIBLE
        statusHintText.text = "Posisikan wajah di dalam bingkai oval dan pastikan cahaya cukup."
    }

    private fun deleteTempFile() {
        capturedTempFile?.let {
            if (it.exists()) {
                it.delete()
            }
        }
        capturedTempFile = null
    }

    private class OvalGuideOverlay(context: android.content.Context) : View(context) {
        private val dimPaint = Paint().apply {
            color = Color.argb(115, 0, 0, 0)
            style = Paint.Style.FILL
        }
        private val clearPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            xfermode = PorterDuffXfermode(PorterDuff.Mode.CLEAR)
        }
        private val borderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#34D399")
            style = Paint.Style.STROKE
            strokeWidth = 6f
        }

        init {
            setLayerType(LAYER_TYPE_HARDWARE, null)
        }

        override fun onDraw(canvas: Canvas) {
            super.onDraw(canvas)
            canvas.drawRect(0f, 0f, width.toFloat(), height.toFloat(), dimPaint)
            val ovalW = width * 0.68f
            val ovalH = ovalW * 1.28f
            val cx = width / 2f
            val cy = height * 0.44f
            val rect = RectF(cx - ovalW / 2f, cy - ovalH / 2f, cx + ovalW / 2f, cy + ovalH / 2f)
            canvas.drawOval(rect, clearPaint)
            canvas.drawOval(rect, borderPaint)
        }
    }
}
