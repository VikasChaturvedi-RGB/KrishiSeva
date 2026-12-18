package `in`.gov.krishisahayak.guide

import android.content.Context
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

/**
 * Forced update. Every release carries app-version.json; its "min" comes from
 * android_app/min-version.txt, raised by hand only when old apps must stop.
 */
object AppUpdate {
    private const val VERSION_URL =
        "https://github.com/VikasChaturvedi-RGB/KrishiSeva/releases/latest/download/app-version.json"

    /** Adds the update screen to our page; app-update.js holds the (translated) text */
    const val SHOW_SCREEN =
        "if(!document.getElementById('appUpdateJs')){var s=document.createElement('script');s.id='appUpdateJs';s.src='app-update.js';document.body.appendChild(s)}"

    /** Blocking; call off the main thread. Any doubt (offline, bad answer) means "no": never lock a farmer out */
    fun required(context: Context): Boolean {
        // A Play Store copy has its own updates and another signature: our APK would not install over it
        @Suppress("DEPRECATION")
        if (context.packageManager.getInstallerPackageName(context.packageName) == "com.android.vending") return false
        return try {
            val c = URL(VERSION_URL).openConnection() as HttpURLConnection
            try {
                c.connectTimeout = 10000
                c.readTimeout = 10000
                c.setRequestProperty("User-Agent", "Mridak-Android")
                c.responseCode == 200 &&
                    BuildConfig.VERSION_CODE < JSONObject(c.inputStream.bufferedReader().use { it.readText() }).optInt("min", 0)
            } finally {
                c.disconnect()
            }
        } catch (_: Exception) {
            false
        }
    }
}
