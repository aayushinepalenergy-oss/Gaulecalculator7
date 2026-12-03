package com.ghaule.calculator

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.DownloadManager
import android.app.PendingIntent
import android.content.ActivityNotFoundException
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.print.PrintAttributes
import android.print.PrintManager
import android.provider.MediaStore
import android.util.Base64
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.DownloadListener
import android.webkit.JavascriptInterface
import android.webkit.JsPromptResult
import android.webkit.JsResult
import android.webkit.RenderProcessGoneDetail
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.IntentSenderRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import com.ghaule.calculator.error.GauleErrorManager
import androidx.webkit.WebViewAssetLoader
import com.ghaule.calculator.auth.BiometricAppLockManager
import com.ghaule.calculator.auth.FirebaseAuthManager
import com.ghaule.calculator.jaap.AndroidJaapBridge
import com.ghaule.calculator.jaap.JaapEventBus
import com.ghaule.calculator.printer.BluetoothThermalPrinter
import com.ghaule.calculator.sharing.AndroidSharedHisabBridge
import com.ghaule.calculator.sync.AndroidSyncBridge
import com.ghaule.calculator.sync.SyncEventBus
import com.google.android.play.core.integrity.IntegrityManagerFactory
import com.google.android.play.core.integrity.IntegrityTokenRequest
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.security.MessageDigest

/**
 * MainActivity hosting GAULE CALCULATOR bundled in assets/www via WebViewAssetLoader:
 * - Serves offline bundle securely over https://appassets.androidplatform.net/assets/www/index.html
 * - Handles Android 15+ edge-to-edge WindowInsets (status bar, navigation bar, display cutout & IME keyboard)
 * - Routes WhatsApp (wa.me), tel:, mailto:, intent://, and external URLs to native Intents
 * - Supports Camera capture + Document/Gallery chooser in WebView file inputs
 * - Saves PDF, CSV, JSON, PNG (including blob: and data: URLs) directly to Downloads/GauleCalculator
 * - Provides native Android Share Sheet (text & files via FileProvider)
 * - Handles Android PrintManager HTML/document printing & Bluetooth ESC/POS printing
 * - Integrates Credential Manager + Legacy Google Sign-In, Biometric App Lock, Room + WorkManager Sync, Play Integrity & Back Button
 */
class MainActivity : AppCompatActivity() {

    private lateinit var rootContainer: FrameLayout
    private lateinit var webView: WebView
    private lateinit var authManager: FirebaseAuthManager
    private lateinit var biometricAppLockManager: BiometricAppLockManager
    private lateinit var thermalPrinter: BluetoothThermalPrinter
    private lateinit var androidSyncBridge: AndroidSyncBridge
    private lateinit var androidJaapBridge: AndroidJaapBridge
    private lateinit var androidSharedHisabBridge: AndroidSharedHisabBridge
    private var pendingJaapPermissionCallback: ((Boolean) -> Unit)? = null
    private var printWebView: WebView? = null
    private var fileUploadCallback: ValueCallback<Array<Uri>>? = null
    private var pendingCameraPhotoUri: Uri? = null
    private var pendingFileChooserParams: WebChromeClient.FileChooserParams? = null
    private var lastBackPressedMs: Long = 0L
    private var isScreenSecureEnabled: Boolean = false

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val callback = fileUploadCallback
        val cameraUri = pendingCameraPhotoUri
        fileUploadCallback = null
        pendingCameraPhotoUri = null
        pendingFileChooserParams = null

        if (callback == null) return@registerForActivityResult

        val parsed = WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data)
        if (parsed != null && parsed.isNotEmpty()) {
            callback.onReceiveValue(parsed)
        } else if (result.resultCode == Activity.RESULT_OK && cameraUri != null) {
            callback.onReceiveValue(arrayOf(cameraUri))
        } else {
            callback.onReceiveValue(null)
        }
    }

    private val cameraPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { _ ->
        launchImageOrFilePicker(pendingFileChooserParams)
    }

    private val bluetoothPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { _ ->
        // Permission response handled; JS caller can re-query paired printers
    }

    private val jaapPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { results ->
        val micGranted = results[Manifest.permission.RECORD_AUDIO] == true ||
            ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
        val cb = pendingJaapPermissionCallback
        pendingJaapPermissionCallback = null
        cb?.invoke(micGranted)
    }

    private val driveAuthLauncher = registerForActivityResult(
        ActivityResultContracts.StartIntentSenderForResult()
    ) { result ->
        authManager.handleDriveAuthorizationActivityResult(
            resultOk = result.resultCode == Activity.RESULT_OK,
            data = result.data
        )
    }

    private val legacyGoogleSignInLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        authManager.handleLegacyGoogleSignInResult(
            resultOk = result.resultCode == Activity.RESULT_OK,
            data = result.data
        )
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        WindowCompat.setDecorFitsSystemWindows(window, false)
        WindowCompat.getInsetsController(window, window.decorView)?.apply {
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = false
        }

        rootContainer = FrameLayout(this).apply {
            setBackgroundColor(Color.parseColor("#0F172A"))
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }

        webView = WebView(this).apply {
            overScrollMode = View.OVER_SCROLL_NEVER
            isHorizontalScrollBarEnabled = false
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        }
        rootContainer.addView(webView)
        setContentView(rootContainer)

        ViewCompat.setOnApplyWindowInsetsListener(rootContainer) { view, windowInsets ->
            val insets = windowInsets.getInsets(
                WindowInsetsCompat.Type.systemBars() or
                    WindowInsetsCompat.Type.displayCutout() or
                    WindowInsetsCompat.Type.ime()
            )
            view.setPadding(insets.left, insets.top, insets.right, insets.bottom)
            WindowInsetsCompat.CONSUMED
        }
        ViewCompat.requestApplyInsets(rootContainer)

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            @Suppress("DEPRECATION")
            databaseEnabled = true
            allowFileAccess = false
            allowContentAccess = true
            @Suppress("DEPRECATION")
            allowFileAccessFromFileURLs = false
            @Suppress("DEPRECATION")
            allowUniversalAccessFromFileURLs = false
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                safeBrowsingEnabled = true
            }
            textZoom = 100
            useWideViewPort = true
            loadWithOverviewMode = true
            builtInZoomControls = false
            displayZoomControls = false
            setSupportZoom(false)
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            mediaPlaybackRequiresUserGesture = false
        }

        authManager = FirebaseAuthManager(
            activity = this,
            webView = webView,
            launchDriveConsentIntent = { pendingIntent: PendingIntent ->
                val req = IntentSenderRequest.Builder(pendingIntent).build()
                driveAuthLauncher.launch(req)
            },
            launchLegacyGoogleSignInIntent = { signInIntent: Intent ->
                legacyGoogleSignInLauncher.launch(signInIntent)
            }
        )
        biometricAppLockManager = BiometricAppLockManager(this, webView)
        thermalPrinter = BluetoothThermalPrinter(this) {
            requestBluetoothPermissions()
        }
        androidSyncBridge = AndroidSyncBridge(this)
        androidSharedHisabBridge = AndroidSharedHisabBridge(this)
        androidJaapBridge = AndroidJaapBridge(this) { onResult ->
            runOnUiThread {
                pendingJaapPermissionCallback = onResult
                val toRequest = mutableListOf(Manifest.permission.RECORD_AUDIO)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                    ContextCompat.checkSelfPermission(
                        this,
                        Manifest.permission.POST_NOTIFICATIONS
                    ) != PackageManager.PERMISSION_GRANTED
                ) {
                    toRequest.add(Manifest.permission.POST_NOTIFICATIONS)
                }
                jaapPermissionLauncher.launch(toRequest.toTypedArray())
            }
        }

        webView.addJavascriptInterface(authManager, "AndroidAuth")
        webView.addJavascriptInterface(biometricAppLockManager, "AndroidAppLock")
        webView.addJavascriptInterface(AndroidAppBridge(), "AndroidApp")
        webView.addJavascriptInterface(thermalPrinter, "AndroidThermalPrinter")
        webView.addJavascriptInterface(androidSyncBridge, "AndroidSync")
        webView.addJavascriptInterface(androidSharedHisabBridge, "AndroidSharedHisab")
        webView.addJavascriptInterface(androidJaapBridge, "AndroidJaapCounter")
        (application as? GauleApplication)?.connectivityObserver?.attachWebView(webView)

        SyncEventBus.setListener { _, summaryJson ->
            val quoted = JSONObject.quote(summaryJson)
            webView.post {
                webView.evaluateJavascript(
                    "if (window.onAndroidSyncStateChanged) { window.onAndroidSyncStateChanged(JSON.parse($quoted)); }",
                    null
                )
            }
        }

        JaapEventBus.setListener { stateJson ->
            val quoted = JSONObject.quote(stateJson)
            webView.post {
                webView.evaluateJavascript(
                    "if (window.onAndroidJaapStateChanged) { window.onAndroidJaapStateChanged(JSON.parse($quoted)); }",
                    null
                )
            }
        }

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest
            ): WebResourceResponse? {
                return assetLoader.shouldInterceptRequest(request.url)
            }

            override fun shouldOverrideUrlLoading(
                view: WebView,
                request: WebResourceRequest
            ): Boolean {
                val url = request.url.toString()
                val host = request.url.host ?: ""
                if (host == "appassets.androidplatform.net") {
                    return false
                }
                return handleExternalIntentUrl(url)
            }

            override fun onRenderProcessGone(
                view: WebView,
                detail: RenderProcessGoneDetail?
            ): Boolean {
                runOnUiThread {
                    runCatching {
                        view.reload()
                    }.onFailure {
                        view.loadUrl("https://appassets.androidplatform.net/assets/www/index.html")
                    }
                }
                return true
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                fileUploadCallback?.onReceiveValue(null)
                fileUploadCallback = filePathCallback
                pendingFileChooserParams = fileChooserParams

                val acceptTypes = fileChooserParams?.acceptTypes ?: emptyArray()
                val acceptsImages = acceptTypes.any {
                    it.contains("image", ignoreCase = true) || it == "*/*" || it.isBlank()
                }
                val hasCameraPerm = ContextCompat.checkSelfPermission(
                    this@MainActivity,
                    Manifest.permission.CAMERA
                ) == PackageManager.PERMISSION_GRANTED

                if (acceptsImages && fileChooserParams?.isCaptureEnabled == true && !hasCameraPerm) {
                    cameraPermissionLauncher.launch(Manifest.permission.CAMERA)
                    return true
                }

                return launchImageOrFilePicker(fileChooserParams)
            }

            override fun onJsAlert(
                view: WebView?,
                url: String?,
                message: String?,
                result: JsResult?
            ): Boolean {
                if (isFinishing || isDestroyed) {
                    result?.confirm()
                    return true
                }
                AlertDialog.Builder(this@MainActivity)
                    .setMessage(message ?: "")
                    .setPositiveButton(android.R.string.ok) { _, _ -> result?.confirm() }
                    .setOnCancelListener { result?.confirm() }
                    .show()
                return true
            }

            override fun onJsConfirm(
                view: WebView?,
                url: String?,
                message: String?,
                result: JsResult?
            ): Boolean {
                if (isFinishing || isDestroyed) {
                    result?.cancel()
                    return true
                }
                AlertDialog.Builder(this@MainActivity)
                    .setMessage(message ?: "")
                    .setPositiveButton(android.R.string.ok) { _, _ -> result?.confirm() }
                    .setNegativeButton(android.R.string.cancel) { _, _ -> result?.cancel() }
                    .setOnCancelListener { result?.cancel() }
                    .show()
                return true
            }

            override fun onJsPrompt(
                view: WebView?,
                url: String?,
                message: String?,
                defaultValue: String?,
                result: JsPromptResult?
            ): Boolean {
                if (isFinishing || isDestroyed) {
                    result?.cancel()
                    return true
                }
                val input = EditText(this@MainActivity).apply {
                    setText(defaultValue ?: "")
                }
                AlertDialog.Builder(this@MainActivity)
                    .setMessage(message ?: "")
                    .setView(input)
                    .setPositiveButton(android.R.string.ok) { _, _ -> result?.confirm(input.text?.toString() ?: "") }
                    .setNegativeButton(android.R.string.cancel) { _, _ -> result?.cancel() }
                    .setOnCancelListener { result?.cancel() }
                    .show()
                return true
            }
        }

        webView.setDownloadListener(DownloadListener { url, _, contentDisposition, mimeType, _ ->
            when {
                url.startsWith("data:") -> {
                    val fileName = URLUtil.guessFileName("download", contentDisposition, mimeType)
                    val resolvedMime = mimeType?.takeIf { it.isNotBlank() }
                        ?: url.substringAfter("data:", "").substringBefore(";").ifBlank { "application/octet-stream" }
                    saveBase64FileToDownloads(url, fileName, resolvedMime)
                }
                url.startsWith("blob:") -> {
                    val fileName = URLUtil.guessFileName("export", contentDisposition, mimeType)
                    val resolvedMime = mimeType?.takeIf { it.isNotBlank() } ?: "application/octet-stream"
                    val qUrl = JSONObject.quote(url)
                    val qName = JSONObject.quote(fileName)
                    val qMime = JSONObject.quote(resolvedMime)
                    webView.post {
                        webView.evaluateJavascript(
                            """
                            (function(){
                              try {
                                fetch($qUrl).then(function(r){ return r.blob(); }).then(function(b){
                                  var rd = new FileReader();
                                  rd.onloadend = function(){
                                    if (window.AndroidApp && window.AndroidApp.saveFileBase64 && rd.result) {
                                      window.AndroidApp.saveFileBase64(String(rd.result), $qName, b.type || $qMime);
                                    }
                                  };
                                  rd.readAsDataURL(b);
                                });
                              } catch(e) {}
                            })();
                            """.trimIndent(),
                            null
                        )
                    }
                }
                url.startsWith("http://") || url.startsWith("https://") -> {
                    try {
                        val fileName = URLUtil.guessFileName(url, contentDisposition, mimeType)
                        val req = DownloadManager.Request(Uri.parse(url)).apply {
                            setMimeType(mimeType)
                            setTitle(fileName)
                            setDescription("Downloading $fileName")
                            setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                            setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName)
                        }
                        val dm = getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
                        dm.enqueue(req)
                        Toast.makeText(this, "Downloading $fileName", Toast.LENGTH_SHORT).show()
                    } catch (_: Throwable) {
                        handleExternalIntentUrl(url)
                    }
                }
            }
        })

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript(
                    "(function(){ return Boolean(window.__ghauleHandleBackPress && window.__ghauleHandleBackPress()); })()"
                ) { result ->
                    val handledByApp = result == "true"
                    if (!handledByApp) {
                        if (webView.canGoBack()) {
                            webView.goBack()
                        } else {
                            val now = System.currentTimeMillis()
                            if (now - lastBackPressedMs < 2000L) {
                                isEnabled = false
                                onBackPressedDispatcher.onBackPressed()
                            } else {
                                lastBackPressedMs = now
                                Toast.makeText(
                                    this@MainActivity,
                                    "Press back again to exit GAULE CALCULATOR",
                                    Toast.LENGTH_SHORT
                                ).show()
                            }
                        }
                    }
                }
            }
        })

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState)
        } else {
            webView.loadUrl("https://appassets.androidplatform.net/assets/www/index.html")
        }
    }

    override fun onResume() {
        super.onResume()
        webView.onResume()
        ViewCompat.requestApplyInsets(rootContainer)
        val isOnline = (application as? GauleApplication)?.connectivityObserver?.isNetworkAvailable() ?: true
        webView.post {
            webView.evaluateJavascript(
                "if (window.onAndroidConnectivityChanged) { window.onAndroidConnectivityChanged($isOnline); }",
                null
            )
        }
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        ViewCompat.requestApplyInsets(rootContainer)
    }

    override fun onPause() {
        webView.onPause()
        super.onPause()
    }

    override fun onDestroy() {
        SyncEventBus.setListener(null)
        JaapEventBus.setListener(null)
        printWebView = null
        super.onDestroy()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    private fun launchImageOrFilePicker(fileChooserParams: WebChromeClient.FileChooserParams?): Boolean {
        return try {
            val contentIntent = fileChooserParams?.createIntent() ?: Intent(Intent.ACTION_GET_CONTENT).apply {
                addCategory(Intent.CATEGORY_OPENABLE)
                type = "*/*"
            }

            val acceptTypes = fileChooserParams?.acceptTypes ?: emptyArray()
            val acceptsImages = acceptTypes.any {
                it.contains("image", ignoreCase = true) || it == "*/*" || it.isBlank()
            }
            val hasCameraPerm = ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.CAMERA
            ) == PackageManager.PERMISSION_GRANTED

            val extraIntents = mutableListOf<Intent>()
            if (acceptsImages && hasCameraPerm) {
                runCatching {
                    val photoDir = File(cacheDir, "camera_captures").apply { mkdirs() }
                    val photoFile = File.createTempFile("gaule_cam_${System.currentTimeMillis()}_", ".jpg", photoDir)
                    val photoUri = FileProvider.getUriForFile(
                        this,
                        "${BuildConfig.APPLICATION_ID}.fileprovider",
                        photoFile
                    )
                    val camIntent = Intent(MediaStore.ACTION_IMAGE_CAPTURE).apply {
                        putExtra(MediaStore.EXTRA_OUTPUT, photoUri)
                        addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    }
                    if (camIntent.resolveActivity(packageManager) != null) {
                        pendingCameraPhotoUri = photoUri
                        extraIntents.add(camIntent)
                    }
                }
            }

            val finalIntent = if (extraIntents.isNotEmpty()) {
                Intent(Intent.ACTION_CHOOSER).apply {
                    putExtra(Intent.EXTRA_INTENT, contentIntent)
                    putExtra(Intent.EXTRA_TITLE, "Select Image or Document")
                    putExtra(Intent.EXTRA_INITIAL_INTENTS, extraIntents.toTypedArray())
                }
            } else {
                contentIntent
            }

            fileChooserLauncher.launch(finalIntent)
            true
        } catch (_: Throwable) {
            fileUploadCallback?.onReceiveValue(null)
            fileUploadCallback = null
            pendingCameraPhotoUri = null
            pendingFileChooserParams = null
            false
        }
    }

    private fun requestBluetoothPermissions() {
        runOnUiThread {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                bluetoothPermissionLauncher.launch(
                    arrayOf(
                        Manifest.permission.BLUETOOTH_CONNECT,
                        Manifest.permission.BLUETOOTH_SCAN
                    )
                )
            } else {
                bluetoothPermissionLauncher.launch(arrayOf(Manifest.permission.BLUETOOTH))
            }
        }
    }

    private fun isSafeExternalScheme(uriString: String): Boolean {
        val scheme = Uri.parse(uriString).scheme?.lowercase() ?: return false
        return scheme in setOf("https", "http", "tel", "mailto", "whatsapp")
    }

    private fun handleExternalIntentUrl(url: String): Boolean {
        return try {
            val trimmed = url.trim()
            if (trimmed.startsWith("intent://", ignoreCase = true)) {
                val parsedIntent = Intent.parseUri(trimmed, Intent.URI_INTENT_SCHEME).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    addCategory(Intent.CATEGORY_BROWSABLE)
                    component = null
                    selector = null
                }
                val dataUri = parsedIntent.dataString
                if (!dataUri.isNullOrBlank() && !isSafeExternalScheme(dataUri)) {
                    return false
                }
                if (parsedIntent.resolveActivity(packageManager) != null) {
                    startActivity(parsedIntent)
                    return true
                }
                val fallback = parsedIntent.getStringExtra("browser_fallback_url")
                if (!fallback.isNullOrBlank() && isSafeExternalScheme(fallback)) {
                    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(fallback)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                    return true
                }
                return false
            }

            if (!isSafeExternalScheme(trimmed)) {
                return false
            }

            val intent = if (trimmed.startsWith("tel:", ignoreCase = true)) {
                Intent(Intent.ACTION_DIAL, Uri.parse(trimmed))
            } else {
                Intent(Intent.ACTION_VIEW, Uri.parse(trimmed))
            }.apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            startActivity(intent)
            true
        } catch (_: ActivityNotFoundException) {
            runOnUiThread {
                Toast.makeText(this, "No app installed to open link", Toast.LENGTH_SHORT).show()
            }
            false
        } catch (_: Throwable) {
            false
        }
    }

    private fun saveBase64FileToDownloads(base64Data: String, filename: String, mimeType: String): Boolean {
        return try {
            val cleanBase64 = if (base64Data.contains(",")) base64Data.substringAfter(",") else base64Data
            val bytes = Base64.decode(cleanBase64, Base64.DEFAULT)
            val safeName = filename.replace(Regex("[^a-zA-Z0-9._-]"), "_")
            var savedLabel = "Downloads/GauleCalculator/$safeName"

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val values = ContentValues().apply {
                    put(MediaStore.Downloads.DISPLAY_NAME, safeName)
                    put(MediaStore.Downloads.MIME_TYPE, mimeType)
                    put(MediaStore.Downloads.RELATIVE_PATH, "${Environment.DIRECTORY_DOWNLOADS}/GauleCalculator")
                    put(MediaStore.Downloads.IS_PENDING, 1)
                }
                val resolver = contentResolver
                val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values) ?: return false
                resolver.openOutputStream(uri)?.use { out ->
                    out.write(bytes)
                }
                values.clear()
                values.put(MediaStore.Downloads.IS_PENDING, 0)
                resolver.update(uri, values, null, null)
            } else {
                @Suppress("DEPRECATION")
                val publicDir = File(
                    Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS),
                    "GauleCalculator"
                )
                val targetDir = if ((publicDir.exists() || publicDir.mkdirs()) && publicDir.canWrite()) {
                    publicDir
                } else {
                    savedLabel = "App Downloads/$safeName"
                    File(getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS) ?: filesDir, "GauleCalculator").apply {
                        mkdirs()
                    }
                }
                val file = File(targetDir, safeName)
                FileOutputStream(file).use { out -> out.write(bytes) }
            }

            runOnUiThread {
                Toast.makeText(this, "Saved to $savedLabel", Toast.LENGTH_LONG).show()
            }
            true
        } catch (t: Throwable) {
            val hint = if (mimeType.contains("pdf", ignoreCase = true) || filename.endsWith(".pdf", ignoreCase = true)) {
                "pdf_save"
            } else {
                "file_save"
            }
            val classified = GauleErrorManager.classify(t, hint)
            GauleErrorManager.recordPrivateDiagnostic(this, hint, t, classified)
            runOnUiThread {
                Toast.makeText(this, classified.userMessageHi, Toast.LENGTH_SHORT).show()
            }
            false
        }
    }

    private fun shareTextViaNativeSheet(title: String, text: String): Boolean {
        return try {
            val sendIntent = Intent(Intent.ACTION_SEND).apply {
                type = "text/plain"
                if (title.isNotBlank()) putExtra(Intent.EXTRA_SUBJECT, title)
                putExtra(Intent.EXTRA_TEXT, text)
            }
            startActivity(Intent.createChooser(sendIntent, title.ifBlank { "Share via" }))
            true
        } catch (_: Throwable) {
            false
        }
    }

    private fun shareFileViaNativeSheet(
        base64Data: String,
        filename: String,
        mimeType: String,
        title: String
    ): Boolean {
        return try {
            val cleanBase64 = if (base64Data.contains(",")) base64Data.substringAfter(",") else base64Data
            val bytes = Base64.decode(cleanBase64, Base64.DEFAULT)
            val safeName = filename.replace(Regex("[^a-zA-Z0-9._-]"), "_")
            val sharedDir = File(cacheDir, "shared_exports").apply { mkdirs() }
            val outFile = File(sharedDir, safeName)
            FileOutputStream(outFile).use { it.write(bytes) }

            val uri = FileProvider.getUriForFile(
                this,
                "${BuildConfig.APPLICATION_ID}.fileprovider",
                outFile
            )
            val shareIntent = Intent(Intent.ACTION_SEND).apply {
                type = mimeType.ifBlank { "application/octet-stream" }
                putExtra(Intent.EXTRA_STREAM, uri)
                if (title.isNotBlank()) putExtra(Intent.EXTRA_SUBJECT, title)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            startActivity(Intent.createChooser(shareIntent, title.ifBlank { "Share File" }))
            true
        } catch (t: Throwable) {
            val hint = if (mimeType.contains("pdf", ignoreCase = true) || filename.endsWith(".pdf", ignoreCase = true)) {
                "pdf_share"
            } else {
                "file_share"
            }
            val classified = GauleErrorManager.classify(t, hint)
            GauleErrorManager.recordPrivateDiagnostic(this, hint, t, classified)
            runOnUiThread {
                Toast.makeText(this, classified.userMessageHi, Toast.LENGTH_SHORT).show()
            }
            false
        }
    }

    private fun printHtmlViaPrintManager(html: String, jobName: String) {
        runOnUiThread {
            val pwv = WebView(this)
            pwv.webViewClient = object : WebViewClient() {
                override fun onPageFinished(view: WebView, url: String) {
                    val printManager = getSystemService(Context.PRINT_SERVICE) as PrintManager
                    val resolvedJobName = jobName.ifBlank { "Gaule Calculator Bill" }
                    val adapter = view.createPrintDocumentAdapter(resolvedJobName)
                    printManager.print(
                        resolvedJobName,
                        adapter,
                        PrintAttributes.Builder().build()
                    )
                }
            }
            printWebView = pwv
            pwv.loadDataWithBaseURL("https://appassets.androidplatform.net/assets/www/", html, "text/html", "UTF-8", null)
        }
    }

    inner class AndroidAppBridge {

        @JavascriptInterface
        fun openExternalUrl(url: String): Boolean {
            runOnUiThread {
                handleExternalIntentUrl(url)
            }
            return true
        }

        @JavascriptInterface
        fun saveFileBase64(base64Data: String, filename: String, mimeType: String): Boolean {
            return saveBase64FileToDownloads(base64Data, filename, mimeType)
        }

        @JavascriptInterface
        fun shareText(title: String, text: String): Boolean {
            runOnUiThread {
                shareTextViaNativeSheet(title, text)
            }
            return true
        }

        @JavascriptInterface
        fun shareFileBase64(base64Data: String, filename: String, mimeType: String, title: String): Boolean {
            runOnUiThread {
                shareFileViaNativeSheet(base64Data, filename, mimeType, title)
            }
            return true
        }

        @JavascriptInterface
        fun printHtml(html: String, jobName: String) {
            printHtmlViaPrintManager(html, jobName)
        }

        @JavascriptInterface
        fun getAppVersion(): String = "${BuildConfig.VERSION_NAME} (${BuildConfig.VERSION_CODE})"

        @JavascriptInterface
        fun setScreenSecurity(enabled: Boolean): Boolean {
            isScreenSecureEnabled = enabled
            runOnUiThread {
                if (enabled) {
                    window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
                } else {
                    window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
                }
            }
            return true
        }

        @JavascriptInterface
        fun getSecurityPostureJson(): String {
            val apkSha256 = runCatching {
                val pm = packageManager
                val sigBytes = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                    val info = pm.getPackageInfo(packageName, PackageManager.GET_SIGNING_CERTIFICATES)
                    info.signingInfo?.apkContentsSigners?.firstOrNull()?.toByteArray()
                } else {
                    @Suppress("DEPRECATION")
                    val info = pm.getPackageInfo(packageName, PackageManager.GET_SIGNATURES)
                    @Suppress("DEPRECATION")
                    info.signatures?.firstOrNull()?.toByteArray()
                }
                if (sigBytes != null) {
                    MessageDigest.getInstance("SHA-256").digest(sigBytes)
                        .joinToString(":") { b -> "%02X".format(b) }
                } else ""
            }.getOrDefault("")

            val installer = runCatching {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    packageManager.getInstallSourceInfo(packageName).installingPackageName ?: ""
                } else {
                    @Suppress("DEPRECATION")
                    packageManager.getInstallerPackageName(packageName) ?: ""
                }
            }.getOrDefault("")

            val testKeys = Build.TAGS?.contains("test-keys") == true
            val rootPaths = listOf(
                "/system/app/Superuser.apk",
                "/sbin/su",
                "/system/bin/su",
                "/system/xbin/su",
                "/data/local/xbin/su",
                "/data/local/bin/su",
                "/system/sd/xbin/su"
            )
            val rootFound = rootPaths.any { File(it).exists() }

            return JSONObject().apply {
                put("isDebuggable", BuildConfig.DEBUG)
                put("apkSha256", apkSha256)
                put("installerPackage", installer)
                put("testKeysDetected", testKeys)
                put("rootIndicatorsDetected", rootFound)
                put("screenSecure", isScreenSecureEnabled)
            }.toString()
        }

        @JavascriptInterface
        fun requestPlayIntegrityToken(nonce: String) {
            val integrityManager = IntegrityManagerFactory.create(this@MainActivity)
            val req = IntegrityTokenRequest.builder()
                .setNonce(nonce)
                .build()
            integrityManager.requestIntegrityToken(req)
                .addOnSuccessListener { response ->
                    val json = JSONObject().apply {
                        put("success", true)
                        put("token", response.token())
                    }
                    val escaped = JSONObject.quote(json.toString())
                    webView.post {
                        webView.evaluateJavascript(
                            "if (window.onPlayIntegrityResult) { window.onPlayIntegrityResult(JSON.parse($escaped)); }",
                            null
                        )
                    }
                }
                .addOnFailureListener { e ->
                    val classified = GauleErrorManager.classify(e, "integrity_check")
                    GauleErrorManager.recordPrivateDiagnostic(this@MainActivity, "integrity_check", e, classified)
                    val json = JSONObject().apply {
                        put("success", false)
                        put("error", classified.userMessageHi)
                    }
                    val escaped = JSONObject.quote(json.toString())
                    webView.post {
                        webView.evaluateJavascript(
                            "if (window.onPlayIntegrityResult) { window.onPlayIntegrityResult(JSON.parse($escaped)); }",
                            null
                        )
                    }
                }
        }
    }
}

