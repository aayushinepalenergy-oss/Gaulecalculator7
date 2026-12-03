package com.ghaule.calculator.sync

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.webkit.WebView
import com.google.firebase.FirebaseApp
import com.google.firebase.auth.FirebaseAuth
import java.lang.ref.WeakReference

/**
 * Observes OS network availability in real time via [ConnectivityManager.NetworkCallback].
 * When internet becomes available:
 * 1. Enqueues [OfflineCloudSyncWorker] with NetworkType.CONNECTED constraints.
 * 2. Notifies the WebView JS [window.onAndroidConnectivityChanged] callback immediately.
 */
class NetworkConnectivityObserver(context: Context) {

    private val appContext = context.applicationContext
    private val connectivityManager =
        appContext.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager

    @Volatile
    private var webViewRef: WeakReference<WebView>? = null

    @Volatile
    private var isRegistered = false

    private fun safeCurrentUid(): String? = runCatching {
        if (FirebaseApp.getApps(appContext).isNotEmpty()) FirebaseAuth.getInstance().currentUser?.uid else null
    }.getOrNull()

    private val networkCallback = object : ConnectivityManager.NetworkCallback() {
        override fun onAvailable(network: Network) {
            notifyWebView(true)
            OfflineCloudSyncWorker.enqueueImmediateSync(appContext, safeCurrentUid())
        }

        override fun onLost(network: Network) {
            val stillConnected = isNetworkAvailable()
            if (!stillConnected) {
                notifyWebView(false)
            }
        }

        override fun onCapabilitiesChanged(network: Network, capabilities: NetworkCapabilities) {
            val validated = capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
            notifyWebView(validated)
            if (validated) {
                OfflineCloudSyncWorker.enqueueImmediateSync(appContext, safeCurrentUid())
            }
        }
    }

    fun attachWebView(webView: WebView) {
        webViewRef = WeakReference(webView)
        notifyWebView(isNetworkAvailable())
    }

    fun startObserving() {
        if (isRegistered) return
        try {
            val req = NetworkRequest.Builder()
                .addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
                .build()
            connectivityManager.registerNetworkCallback(req, networkCallback)
            isRegistered = true
        } catch (_: Throwable) {
            isRegistered = false
        }
    }

    fun isNetworkAvailable(): Boolean {
        return try {
            val active = connectivityManager.activeNetwork ?: return false
            val caps = connectivityManager.getNetworkCapabilities(active) ?: return false
            caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
        } catch (_: Throwable) {
            false
        }
    }

    private fun notifyWebView(isOnline: Boolean) {
        val wv = webViewRef?.get() ?: return
        wv.post {
            wv.evaluateJavascript(
                "if (window.onAndroidConnectivityChanged) { window.onAndroidConnectivityChanged($isOnline); }",
                null
            )
        }
    }
}
