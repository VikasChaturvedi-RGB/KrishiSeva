package `in`.gov.krishisahayak.guide.bridge

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.speech.tts.TextToSpeech
import android.util.Base64
import android.webkit.JavascriptInterface
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.FileProvider
import com.google.firebase.FirebaseApp
import com.google.firebase.analytics.FirebaseAnalytics
import `in`.gov.krishisahayak.guide.alerts.CropAlerts
import `in`.gov.krishisahayak.guide.mlkit.OnDeviceTranslatorManager
import org.json.JSONObject
import java.io.File
import java.util.Locale

/**
 * Native Android <-> PWA Bridge (`window.AndroidBridge`)
 * Upgrades the B2C web layer with zero-cost hardware capabilities:
 *  - Google ML Kit On-Device Offline Translation
 *  - Android Native Offline Indian Regional Text-to-Speech
 *  - WhatsApp / System Share Sheet for farmer-to-farmer viral sharing
 *  - Direct Toll-Free Kisan Call Centre (1800-180-1551) dialer
 */
class KrishiJsBridge(
    private val context: Context,
    private val translatorManager: OnDeviceTranslatorManager,
    private val askNotificationPermission: () -> Unit = {}
) {
    private var tts: TextToSpeech? = null
    private var ttsReady = false

    init {
        tts = TextToSpeech(context.applicationContext) { status ->
            ttsReady = (status == TextToSpeech.SUCCESS)
        }
    }

    @JavascriptInterface
    fun translateOnDevice(text: String, sourceIso: String, targetIso: String): String {
        return translatorManager.translateBlocking(text, sourceIso, targetIso)
    }

    @JavascriptInterface
    fun speak(text: String, bcp47Tag: String) {
        if (!ttsReady || text.isBlank()) return
        val locale = Locale.forLanguageTag(bcp47Tag.ifBlank { "hi-IN" })
        tts?.language = locale
        tts?.setSpeechRate(0.92f)
        tts?.speak(text, TextToSpeech.QUEUE_FLUSH, null, "krishi-utterance")
    }

    @JavascriptInterface
    fun stopSpeaking() {
        tts?.stop()
    }

    @JavascriptInterface
    fun shareText(message: String) {
        val sendIntent = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_TEXT, message)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        val chooser = Intent.createChooser(sendIntent, "किसान मित्र को साझा करें / Share").apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(chooser)
    }

    /** Opens the phone's share / save sheet for a PDF or data file made in the app. True when it opened. */
    @JavascriptInterface
    fun saveFile(name: String, mime: String, base64: String): Boolean {
        return try {
            if (base64.length > 12_000_000) return false
            val dir = File(context.cacheDir, "shared").apply { mkdirs() }
            dir.listFiles()?.forEach { it.delete() } // only the latest file is kept
            val safeName = name.replace(Regex("[^A-Za-z0-9._-]"), "_").trim('.').take(80).ifBlank { "mridak" }
            val file = File(dir, safeName)
            file.writeBytes(Base64.decode(base64, Base64.DEFAULT))
            val uri = FileProvider.getUriForFile(context, context.packageName + ".files", file)
            val type = if (mime == "application/pdf" || mime == "application/json") mime else "application/octet-stream"
            val send = Intent(Intent.ACTION_SEND).apply {
                setDataAndType(uri, type)
                putExtra(Intent.EXTRA_STREAM, uri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            context.startActivity(Intent.createChooser(send, safeName).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION)
            })
            true
        } catch (_: Exception) {
            false
        }
    }

    @JavascriptInterface
    fun dialFreeHelpline(phoneNumber: String) {
        val clean = phoneNumber.replace(Regex("[^0-9+]"), "")
        val dialIntent = Intent(Intent.ACTION_DIAL, Uri.parse("tel:$clean")).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(dialIntent)
    }

    @JavascriptInterface
    fun logAnalyticsEvent(eventName: String, paramsJson: String) {
        try {
            if (FirebaseApp.getApps(context).isEmpty()) return
            val bundle = Bundle()
            val obj = JSONObject(paramsJson)
            val keys = obj.keys()
            while (keys.hasNext()) {
                val k = keys.next()
                bundle.putString(k, obj.optString(k, ""))
            }
            FirebaseAnalytics.getInstance(context.applicationContext)
                .logEvent(eventName.take(40), bundle)
        } catch (_: Exception) {
            // Safe no-op offline or before google-services.json is attached
        }
    }

    // ---- Crop alerts on the phone (see alerts/CropAlerts.kt) ----

    /** True when this phone listens to its district's channel */
    @JavascriptInterface
    fun liveAlertsOn(): Boolean = CropAlerts.isLive(context)

    /** Farm, crops and words for the background check; kept on this phone only */
    @JavascriptInterface
    fun saveAlertContext(json: String) {
        try { CropAlerts.save(context.applicationContext, json) } catch (_: Exception) {}
    }

    /** "granted", "default" (can still be asked) or "denied" (only the phone's settings help) */
    @JavascriptInterface
    fun alertPermission(): String = when {
        NotificationManagerCompat.from(context).areNotificationsEnabled() -> "granted"
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !CropAlerts.permissionAsked(context) -> "default"
        else -> "denied"
    }

    @JavascriptInterface
    fun requestAlertPermission() = askNotificationPermission()

    @JavascriptInterface
    fun openAlertSettings() {
        context.startActivity(
            Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                .putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        )
    }

    fun shutdown() {
        tts?.stop()
        tts?.shutdown()
        translatorManager.closeAll()
    }
}
