package `in`.gov.krishisahayak.guide.alerts

import android.annotation.SuppressLint
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Handler
import android.os.Looper
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import androidx.work.workDataOf
import com.google.firebase.FirebaseApp
import com.google.firebase.messaging.FirebaseMessaging
import `in`.gov.krishisahayak.guide.MainActivity
import `in`.gov.krishisahayak.guide.R
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import org.json.JSONObject
import org.json.JSONTokener
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.TimeUnit
import kotlin.coroutines.resume

/**
 * Crop alerts with the app closed. The page hands over the farmer's place, crops and words
 * (saveAlertContext); they stay on this phone. Every few hours [CropAlertWorker] reads the
 * forecast and the official warnings and runs the same alerts-rules.js the page uses, so
 * the notification says exactly what the Alerts screen says. New official warnings do not wait for
 * that: the server sends them at once to the channel of the farmer's district (onLive).
 */
object CropAlerts {
    const val EXTRA_OPEN_ALERTS = "open_alerts"
    private const val PREFS = "crop_alerts"
    private const val CHANNEL = "krishi_farmer_alerts"
    private const val WORK = "crop-alerts"

    private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun save(context: Context, json: String) {
        val ctx = try { JSONObject(json) } catch (_: Exception) { return }
        prefs(context).edit().putString("ctx", json).apply()
        joinChannel(context, ctx.optString("topic"))
        val work = WorkManager.getInstance(context)
        if (!ctx.optBoolean("on")) {
            work.cancelUniqueWork(WORK)
            return
        }
        val request = PeriodicWorkRequestBuilder<CropAlertWorker>(6, TimeUnit.HOURS)
            .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .setInitialDelay(1, TimeUnit.HOURS) // the farmer is looking at the app right now
            .build()
        work.enqueueUniquePeriodicWork(WORK, ExistingPeriodicWorkPolicy.KEEP, request)
    }

    /** Listens to the channel of the farmer's district; "" leaves it. Tried again at every save until Google confirms */
    private fun joinChannel(context: Context, topic: String) {
        val joined = prefs(context).getString("topic", "") ?: ""
        if (topic == joined || FirebaseApp.getApps(context).isEmpty()) return
        try {
            val messaging = FirebaseMessaging.getInstance()
            if (joined.isNotEmpty()) messaging.unsubscribeFromTopic(joined)
            if (topic.isEmpty()) {
                prefs(context).edit().remove("topic").apply()
            } else {
                messaging.subscribeToTopic(topic).addOnSuccessListener { prefs(context).edit().putString("topic", topic).apply() }
            }
        } catch (_: Exception) {
            // phone without Google services: the 6-hourly check still works
        }
    }

    fun isLive(context: Context): Boolean {
        val joined = prefs(context).getString("topic", "") ?: ""
        val wanted = try { JSONObject(prefs(context).getString("ctx", null) ?: "{}").optString("topic") } catch (_: Exception) { "" }
        return joined.isNotEmpty() && joined == wanted
    }

    /** A live message: one after another, so two at once never tell the same danger twice */
    fun onLive(context: Context, message: String) {
        val request = OneTimeWorkRequestBuilder<CropAlertWorker>().setInputData(workDataOf(CropAlertWorker.LIVE to message)).build()
        WorkManager.getInstance(context).enqueueUniqueWork("$WORK-live", ExistingWorkPolicy.APPEND_OR_REPLACE, request)
    }

    /** The saved farm, with the dangers already told here and those read in the app */
    fun load(context: Context): JSONObject? {
        val ctx = try { JSONObject(prefs(context).getString("ctx", null) ?: return null) } catch (_: Exception) { return null }
        val told = ctx.optJSONObject("told") ?: JSONObject()
        val mine = try { JSONObject(prefs(context).getString("told", null) ?: "{}") } catch (_: Exception) { JSONObject() }
        for (key in mine.keys()) {
            if (mine.optLong(key) > told.optLong(key)) told.put(key, mine.optLong(key))
        }
        return ctx.put("told", told)
    }

    fun saveTold(context: Context, told: JSONObject) {
        prefs(context).edit().putString("told", told.toString()).apply()
    }

    fun permissionAsked(context: Context): Boolean = prefs(context).getBoolean("asked", false)
    fun setPermissionAsked(context: Context) = prefs(context).edit().putBoolean("asked", true).apply()

    @SuppressLint("MissingPermission") // areNotificationsEnabled() is false without it
    fun show(context: Context, tag: String, title: String, body: String, silent: Boolean = false) {
        val manager = NotificationManagerCompat.from(context)
        if (!manager.areNotificationsEnabled()) return
        (context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).createNotificationChannel(
            NotificationChannel(CHANNEL, "मौसम व फसल सुरक्षा अलर्ट (Weather & Crop Alerts)", NotificationManager.IMPORTANCE_HIGH)
        )
        val intent = Intent(context, MainActivity::class.java)
            .putExtra(EXTRA_OPEN_ALERTS, true)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        val tap = PendingIntent.getActivity(context, 1, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val note = NotificationCompat.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_alert)
            .setColor(0xFF14532D.toInt())
            .setContentTitle(title)
            .setContentText(body.lineSequence().firstOrNull() ?: "")
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setAutoCancel(true)
            .setSilent(silent) // at night, what can wait until morning
            .setContentIntent(tap)
            .build()
        // one per danger: a newer message about the same danger replaces the older one
        manager.notify(tag, 1, note)
    }
}

class CropAlertWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {

    override suspend fun doWork(): Result {
        val context = applicationContext
        val ctx = CropAlerts.load(context) ?: return Result.success()
        if (!NotificationManagerCompat.from(context).areNotificationsEnabled()) return Result.success()
        val live = inputData.getString(LIVE)
        if (live == null && !ctx.optBoolean("on")) return Result.success()
        return try {
            val rules = context.assets.open("pwa/alerts-rules.js").bufferedReader().use { it.readText() }
            val urls = JSONObject(
                runRules(rules, "{w: MridakAlertRules.WARNINGS_URL, f: ${if (ctx.isNull("lat")) "''" else "MridakAlertRules.forecastUrl(${ctx.getDouble("lat")}, ${ctx.getDouble("lon")})"}}")
                    ?: return Result.retry()
            )
            if (live != null) {
                // the models confirm the warning, or it is worded as a possibility; without network it goes out as it is
                val check = withContext(Dispatchers.IO) { getJson(urls.optString("f"), 6000) }
                // read and written again as JSON: only data reaches the script
                runRules(rules, "MridakAlertRules.live($ctx, ${JSONObject(live)}, Date.now(), false, ${check ?: "null"})")?.let { tell(it) }
                return Result.success()
            }
            val (forecast, warnings) = withContext(Dispatchers.IO) { getJson(urls.optString("f")) to getJson(urls.getString("w")) }
            if (forecast == null && warnings == null) return Result.retry()
            val answer = runRules(
                rules,
                "MridakAlertRules.background($ctx, ${forecast ?: "null"}, ${warnings?.optJSONArray("warnings") ?: "null"}, Date.now())"
            ) ?: return Result.retry()
            tell(answer)
            Result.success()
        } catch (_: Exception) {
            Result.success() // tried again at the next turn
        }
    }

    private fun tell(answer: String) {
        val out = JSONObject(answer)
        val notes = out.getJSONArray("notes")
        for (i in 0 until notes.length()) {
            val n = notes.getJSONObject(i)
            CropAlerts.show(applicationContext, n.getString("id"), n.getString("title"), n.getString("body"), n.optBoolean("silent"))
        }
        CropAlerts.saveTold(applicationContext, out.getJSONObject("told"))
    }

    companion object {
        const val LIVE = "live"
    }

    /** Re-reads the answer as JSON, so only data (never code) from the network reaches the script */
    private fun getJson(url: String, timeoutMs: Int = 20000): JSONObject? {
        if (url.isBlank()) return null
        val c = URL(url).openConnection() as HttpURLConnection
        return try {
            c.connectTimeout = minOf(15000, timeoutMs)
            c.readTimeout = timeoutMs
            c.setRequestProperty("User-Agent", "Mridak-Android")
            if (c.responseCode == 200) JSONObject(c.inputStream.bufferedReader().use { it.readText() }) else null
        } catch (_: Exception) {
            null
        } finally {
            c.disconnect()
        }
    }

    /** Runs [expression] after alerts-rules.js in an empty, offline web page; returns its JSON text */
    @SuppressLint("SetJavaScriptEnabled")
    private suspend fun runRules(rules: String, expression: String): String? = withContext(Dispatchers.Main) {
        val web = WebView(applicationContext)
        try {
            withTimeoutOrNull(20000L) {
                suspendCancellableCoroutine<String?> { done ->
                    web.settings.javaScriptEnabled = true
                    web.settings.blockNetworkLoads = true
                    var started = false
                    web.webViewClient = object : WebViewClient() {
                        override fun onPageFinished(view: WebView, url: String?) {
                            if (started) return
                            started = true
                            view.evaluateJavascript("$rules\n;JSON.stringify($expression)") { raw ->
                                val text = try { JSONTokener(raw ?: "null").nextValue() as? String } catch (_: Exception) { null }
                                if (done.isActive) done.resume(text)
                            }
                        }
                    }
                    web.loadDataWithBaseURL(null, "<html></html>", "text/html", "utf-8", null)
                }
            }
        } finally {
            Handler(Looper.getMainLooper()).post { web.destroy() }
        }
    }
}
