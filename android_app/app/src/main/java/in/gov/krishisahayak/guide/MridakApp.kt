package `in`.gov.krishisahayak.guide

import android.app.Application
import com.google.firebase.FirebaseApp
import com.google.firebase.FirebaseOptions

/**
 * Starts Firebase for live alerts only. The values (build.gradle.kts) are public identifiers of
 * the Mridak project, not secrets. Runs before anything else, also when a message wakes the app.
 */
class MridakApp : Application() {
    override fun onCreate() {
        super.onCreate()
        if (BuildConfig.FCM_APP_ID.isBlank() || FirebaseApp.getApps(this).isNotEmpty()) return
        try {
            FirebaseApp.initializeApp(
                this,
                FirebaseOptions.Builder()
                    .setProjectId("kris-seva")
                    .setGcmSenderId("1072901452961")
                    .setApplicationId(BuildConfig.FCM_APP_ID)
                    .setApiKey(BuildConfig.FCM_API_KEY)
                    .build()
            )
        } catch (_: Exception) {
            // no live alerts; the 6-hourly check still works
        }
    }
}
