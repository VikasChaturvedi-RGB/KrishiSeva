package `in`.gov.krishisahayak.guide

import android.Manifest
import android.content.pm.PackageManager
import android.annotation.SuppressLint
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.ViewGroup
import android.webkit.GeolocationPermissions
import android.webkit.PermissionRequest
import android.webkit.RenderProcessGoneDetail
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.webkit.WebViewAssetLoader
import com.google.androidbrowserhelper.trusted.TwaLauncher
import `in`.gov.krishisahayak.guide.alerts.CropAlerts
import `in`.gov.krishisahayak.guide.bridge.KrishiJsBridge
import `in`.gov.krishisahayak.guide.mlkit.OnDeviceTranslatorManager
import kotlin.concurrent.thread

// Our own pages: only these stay inside the app, get the JavaScript bridge, camera,
// microphone and location. Exact names only: a substring test let "k.com" in.
private val APP_HOSTS = setOf(
    "appassets.androidplatform.net", "mridak.com", "www.mridak.com",
    "kris-seva.web.app", "kris-seva.firebaseapp.com"
)
private fun isAppHost(host: String?): Boolean = host != null && host.lowercase() in APP_HOSTS

private val KrishiColorScheme = lightColorScheme(
    primary = Color(0xFF14532D),
    onPrimary = Color.White,
    secondary = Color(0xFF15803D),
    background = Color(0xFFF0FDF4),
    surface = Color(0xFFF8FAFC)
)

class MainActivity : ComponentActivity() {

    private lateinit var translatorManager: OnDeviceTranslatorManager
    private lateinit var jsBridge: KrishiJsBridge
    private var webViewRef: WebView? = null

    private val notificationPermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) {
        CropAlerts.setPermissionAsked(this)
        runInPage("KrishiAlerts.onPermission(AndroidBridge.alertPermission())")
    }

    private fun runInPage(call: String) {
        webViewRef?.evaluateJavascript("window.KrishiAlerts && $call", null)
    }

    private var updateCheckedAt = 0L
    @Volatile private var updateRequired = false

    /** Runs when our page has loaded and when the farmer comes back to the app */
    private fun checkForUpdate() {
        if (updateRequired) { // the page may have been loaded again
            webViewRef?.evaluateJavascript(AppUpdate.SHOW_SCREEN, null)
            return
        }
        val now = System.currentTimeMillis()
        if (now - updateCheckedAt < 60 * 60 * 1000L) return
        updateCheckedAt = now
        thread {
            if (AppUpdate.required(applicationContext)) {
                updateRequired = true
                runOnUiThread { webViewRef?.evaluateJavascript(AppUpdate.SHOW_SCREEN, null) }
            }
        }
    }

    override fun onResume() {
        super.onResume()
        if (webViewRef?.progress == 100) checkForUpdate()
    }

    private fun askNotificationPermission() = runOnUiThread {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            notificationPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
        }
    }

    /** True once when the app was opened by tapping a crop alert */
    private fun takeOpenAlerts(from: Intent?): Boolean {
        val open = from?.getBooleanExtra(CropAlerts.EXTRA_OPEN_ALERTS, false) == true
        from?.removeExtra(CropAlerts.EXTRA_OPEN_ALERTS)
        return open
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        if (takeOpenAlerts(intent)) runInPage("KrishiAlerts.open()")
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        translatorManager = OnDeviceTranslatorManager()
        jsBridge = KrishiJsBridge(this, translatorManager, ::askNotificationPermission)
        val startPage = if (takeOpenAlerts(intent)) "#alerts" else ""

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                val wv = webViewRef
                if (wv != null && wv.canGoBack()) {
                    wv.goBack()
                } else {
                    // Leave like the Home button does; disabling this callback would break Back after reopening
                    moveTaskToBack(true)
                }
            }
        })

        setContent {
            MaterialTheme(colorScheme = KrishiColorScheme) {
                Surface(
                    modifier = Modifier
                        .fillMaxSize()
                        .systemBarsPadding(),
                    color = MaterialTheme.colorScheme.background
                ) {
                    KrishiFarmerB2CScreen(
                        jsBridge = jsBridge,
                        startPage = startPage,
                        onPageLoaded = ::checkForUpdate,
                        onWebViewCreated = { webViewRef = it }
                    )
                }
            }
        }
    }

    /**
     * Launches pure Chrome Trusted Web Activity (TWA) when verified via Digital Asset Links
     */
    fun launchTrustedWebActivity() {
        val launcher = TwaLauncher(this)
        launcher.launch(Uri.parse(BuildConfig.PWA_HOST_URL))
    }

    override fun onDestroy() {
        webViewRef?.destroy()
        webViewRef = null
        jsBridge.shutdown()
        super.onDestroy()
    }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun KrishiFarmerB2CScreen(
    jsBridge: KrishiJsBridge,
    startPage: String,
    onPageLoaded: () -> Unit,
    onWebViewCreated: (WebView) -> Unit
) {
    val context = LocalContext.current
    // Permissions are asked when a feature needs them (camera on Scan, location on "find my place")
    val pendingWebPermission = remember { mutableStateOf<PermissionRequest?>(null) }
    val pendingGeo = remember { mutableStateOf<Pair<String, GeolocationPermissions.Callback>?>(null) }
    fun granted(p: String) = ContextCompat.checkSelfPermission(context, p) == PackageManager.PERMISSION_GRANTED
    fun answerWebPermission(request: PermissionRequest) {
        val ok = request.resources.filter {
            (it == PermissionRequest.RESOURCE_VIDEO_CAPTURE && granted(Manifest.permission.CAMERA)) ||
                (it == PermissionRequest.RESOURCE_AUDIO_CAPTURE && granted(Manifest.permission.RECORD_AUDIO))
        }.toTypedArray()
        if (ok.isNotEmpty()) request.grant(ok) else request.deny()
    }
    val pendingFileCallback = remember { mutableStateOf<ValueCallback<Array<Uri>>?>(null) }

    // Google Play Security Best Practice: Serve bundled offline PWA over virtual HTTPS origin
    // (https://appassets.androidplatform.net/assets/pwa/index.html) instead of file:// URLs
    val assetLoader = remember {
        WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(context))
            .build()
    }

    val permissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) {
        pendingWebPermission.value?.let { answerWebPermission(it) }
        pendingWebPermission.value = null
        pendingGeo.value?.let { (origin, cb) -> cb.invoke(origin, granted(Manifest.permission.ACCESS_COARSE_LOCATION), false) }
        pendingGeo.value = null
    }

    val photoPickerLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.PickVisualMedia()
    ) { uri ->
        val cb = pendingFileCallback.value
        if (uri != null) cb?.onReceiveValue(arrayOf(uri)) else cb?.onReceiveValue(null)
        pendingFileCallback.value = null
    }

    AndroidView(
        modifier = Modifier.fillMaxSize(),
        factory = { ctx ->
            WebView(ctx).apply {
                layoutParams = ViewGroup.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                )
                isVerticalScrollBarEnabled = true
                isHorizontalScrollBarEnabled = false
                overScrollMode = View.OVER_SCROLL_IF_CONTENT_SCROLLS

                settings.apply {
                    javaScriptEnabled = true
                    domStorageEnabled = true
                    databaseEnabled = true
                    mediaPlaybackRequiresUserGesture = false
                    allowFileAccess = false
                    allowContentAccess = true
                    mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                    builtInZoomControls = true
                    displayZoomControls = false
                    useWideViewPort = true
                    loadWithOverviewMode = true
                    cacheMode = WebSettings.LOAD_DEFAULT
                }

                addJavascriptInterface(jsBridge, "AndroidBridge")

                webViewClient = object : WebViewClient() {
                    override fun shouldInterceptRequest(
                        view: WebView?,
                        request: WebResourceRequest
                    ): WebResourceResponse? {
                        return assetLoader.shouldInterceptRequest(request.url)
                    }

                    override fun shouldOverrideUrlLoading(
                        view: WebView?,
                        request: WebResourceRequest
                    ): Boolean {
                        val uri = request.url ?: return false
                        val scheme = uri.scheme?.lowercase() ?: ""
                        val host = uri.host?.lowercase() ?: ""

                        // 1. Toll-Free Kisan Call Centre (1800-180-1551) & PMFBY (14447) tel: links
                        if (scheme == "tel") {
                            try {
                                ctx.startActivity(
                                    Intent(Intent.ACTION_DIAL, uri).apply {
                                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                                    }
                                )
                            } catch (_: Exception) {}
                            return true
                        }

                        // 2. External WhatsApp Share / Mailto / SMS / Official Portal Links
                        if (scheme in listOf("whatsapp", "mailto", "sms") ||
                            host == "wa.me" || host == "api.whatsapp.com"
                        ) {
                            try {
                                ctx.startActivity(
                                    Intent(Intent.ACTION_VIEW, uri).apply {
                                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                                    }
                                )
                            } catch (_: Exception) {}
                            return true
                        }

                        // 3. Keep internal virtual HTTPS assets & verified PWA host inside WebView
                        if (scheme == "https" && isAppHost(host)) {
                            return false
                        }

                        // 4. Open third-party external links safely in system browser
                        if (scheme == "https" || scheme == "http") {
                            try {
                                ctx.startActivity(
                                    Intent(Intent.ACTION_VIEW, uri).apply {
                                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                                    }
                                )
                            } catch (_: Exception) {}
                            return true
                        }

                        return false
                    }

                    override fun onPageFinished(view: WebView?, url: String?) {
                        if (isAppHost(Uri.parse(url ?: "").host)) onPageLoaded()
                    }

                    override fun onRenderProcessGone(
                        view: WebView?,
                        detail: RenderProcessGoneDetail?
                    ): Boolean {
                        // Low-memory phones can lose the page process. That WebView is dead for good,
                        // so build the screen again instead of reloading it.
                        (view?.parent as? ViewGroup)?.removeView(view)
                        view?.destroy()
                        (ctx as? ComponentActivity)?.recreate()
                        return true
                    }
                }

                webChromeClient = object : WebChromeClient() {
                    override fun onPermissionRequest(request: PermissionRequest) {
                        // Only our own pages may use the camera or microphone
                        if (request.origin?.scheme != "https" || !isAppHost(request.origin?.host)) {
                            request.deny()
                            return
                        }
                        val need = mutableListOf<String>()
                        if (PermissionRequest.RESOURCE_VIDEO_CAPTURE in request.resources && !granted(Manifest.permission.CAMERA)) {
                            need.add(Manifest.permission.CAMERA)
                        }
                        if (PermissionRequest.RESOURCE_AUDIO_CAPTURE in request.resources && !granted(Manifest.permission.RECORD_AUDIO)) {
                            need.add(Manifest.permission.RECORD_AUDIO)
                        }
                        if (need.isEmpty()) {
                            answerWebPermission(request)
                        } else {
                            pendingWebPermission.value?.deny()
                            pendingWebPermission.value = request
                            permissionLauncher.launch(need.toTypedArray())
                        }
                    }

                    override fun onPermissionRequestCanceled(request: PermissionRequest) {
                        if (pendingWebPermission.value == request) pendingWebPermission.value = null
                    }

                    override fun onGeolocationPermissionsShowPrompt(
                        origin: String,
                        callback: GeolocationPermissions.Callback
                    ) {
                        // Location only for our own pages, never for any other site
                        val o = Uri.parse(origin)
                        if (o.scheme != "https" || !isAppHost(o.host)) {
                            callback.invoke(origin, false, false)
                            return
                        }
                        if (granted(Manifest.permission.ACCESS_COARSE_LOCATION)) {
                            callback.invoke(origin, true, false)
                        } else {
                            pendingGeo.value = origin to callback
                            permissionLauncher.launch(arrayOf(Manifest.permission.ACCESS_COARSE_LOCATION))
                        }
                    }

                    override fun onShowFileChooser(
                        webView: WebView?,
                        filePathCallback: ValueCallback<Array<Uri>>?,
                        fileChooserParams: FileChooserParams?
                    ): Boolean {
                        pendingFileCallback.value?.onReceiveValue(null)
                        pendingFileCallback.value = filePathCallback
                        photoPickerLauncher.launch(
                            PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageAndVideo)
                        )
                        return true
                    }
                }

                val hasBundledOfflinePwa = try {
                    context.assets.list("pwa")?.contains("index.html") == true
                } catch (_: Exception) {
                    false
                }

                if (hasBundledOfflinePwa) {
                    loadUrl("https://appassets.androidplatform.net/assets/pwa/index.html$startPage")
                } else {
                    loadUrl(BuildConfig.PWA_HOST_URL + startPage)
                }

                onWebViewCreated(this)
            }
        }
    )

    DisposableEffect(Unit) {
        onDispose { }
    }
}
