package `in`.gov.krishisahayak.guide.fcm

import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import `in`.gov.krishisahayak.guide.alerts.CropAlerts
import org.json.JSONObject

/**
 * Live alerts. mandi-api/api/live.js sends a new official warning or outbreak to the channel of
 * each district it concerns; CropAlertWorker then works out, on this phone, what it means for
 * the farmer's own crops.
 */
class KrishiFcmService : FirebaseMessagingService() {

    override fun onMessageReceived(message: RemoteMessage) {
        val data: Map<String, String> = message.data
        if (data["t"] != null) {
            CropAlerts.onLive(applicationContext, JSONObject(data).toString())
            return
        }
        // Written by hand in the Firebase console
        val note = message.notification ?: return
        CropAlerts.show(applicationContext, "console", note.title ?: return, note.body ?: "")
    }
}
