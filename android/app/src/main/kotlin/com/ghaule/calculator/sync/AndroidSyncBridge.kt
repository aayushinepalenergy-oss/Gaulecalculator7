package com.ghaule.calculator.sync

import android.content.Context
import android.webkit.JavascriptInterface
import com.google.firebase.FirebaseApp
import com.google.firebase.auth.FirebaseAuth
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking

/**
 * WebView JavascriptInterface ("window.AndroidSync") bridging JS offline mutations directly
 * into native Android Room Database and WorkManager central Firebase synchronization (`users/{uid}/...`).
 */
class AndroidSyncBridge(context: Context) {

    private val appContext = context.applicationContext
    private val repo = OfflineSyncRepository(appContext)
    private val crypto = UserDriveCrypto(appContext)
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    @JavascriptInterface
    fun saveRecordOffline(
        uid: String,
        module: String,
        recordId: String,
        collectionPath: String,
        action: String,
        payloadJson: String,
        updatedAt: Long
    ): Boolean {
        if (uid.isBlank() || uid.startsWith("guest_") || recordId.isBlank()) return false
        val recAction = if (action.equals("DELETE", ignoreCase = true)) {
            RecordAction.DELETE
        } else {
            RecordAction.SET
        }
        val resolvedPath = if (collectionPath.isBlank() || collectionPath.startsWith("drive://")) {
            "users/$uid/$module/$recordId"
        } else {
            collectionPath
        }
        scope.launch {
            repo.saveRecordOffline(uid, module, recordId, resolvedPath, recAction, payloadJson, updatedAt)
            OfflineCloudSyncWorker.enqueueImmediateSync(appContext, uid)
        }
        return true
    }

    @JavascriptInterface
    fun markRecordSynced(uid: String, module: String, recordId: String, syncedAt: Long) {
        if (uid.isBlank() || recordId.isBlank()) return
        scope.launch {
            repo.markRecordSyncedFromJs(uid, module, recordId, syncedAt)
        }
    }

    @JavascriptInterface
    fun setDriveAuthSession(uid: String, @Suppress("UNUSED_PARAMETER") email: String, @Suppress("UNUSED_PARAMETER") accessToken: String, @Suppress("UNUSED_PARAMETER") expiresAtMs: Long): Boolean {
        if (uid.isBlank() || uid.startsWith("guest_")) return false
        OfflineCloudSyncWorker.enqueueImmediateSync(appContext, uid)
        return true
    }

    @JavascriptInterface
    fun clearDriveAuthSession(@Suppress("UNUSED_PARAMETER") uid: String) {
        // No-op: Firebase Auth session controls sync access directly.
    }

    @JavascriptInterface
    fun getDrivePermissionState(uid: String): String {
        if (uid.isBlank() || uid.startsWith("guest_")) return DrivePermissionState.NEEDS_CONSENT.jsValue
        return DrivePermissionState.AUTHORIZED.jsValue
    }

    @JavascriptInterface
    fun hasVaultKey(uid: String): Boolean {
        if (uid.isBlank() || uid.startsWith("guest_")) return false
        return crypto.hasVaultKey(uid)
    }

    @JavascriptInterface
    fun ensureVaultKeyCode(uid: String): String {
        if (uid.isBlank() || uid.startsWith("guest_")) return ""
        return runCatching { crypto.exportRecoveryKeyCode(uid) }.getOrDefault("")
    }

    @JavascriptInterface
    fun getVaultStatusJson(uid: String): String {
        if (uid.isBlank() || uid.startsWith("guest_")) {
            return "{\"ready\":false,\"fingerprint\":null,\"hasRecoveryPassphrase\":false}"
        }
        return runCatching { crypto.getVaultStatusJson(uid) }
            .getOrDefault("{\"ready\":false,\"fingerprint\":null,\"hasRecoveryPassphrase\":false}")
    }

    @JavascriptInterface
    fun setRecoveryPassphrase(uid: String, passphrase: String): String {
        if (uid.isBlank() || uid.startsWith("guest_") || passphrase.trim().length < 6) return ""
        return runCatching { crypto.createRecoveryBundle(uid, passphrase) }.getOrDefault("")
    }

    @JavascriptInterface
    fun unlockWithRecoveryPassphrase(uid: String, passphrase: String, wrappedBundleJson: String): Boolean {
        if (uid.isBlank() || uid.startsWith("guest_") || passphrase.isBlank() || wrappedBundleJson.isBlank()) return false
        return runCatching {
            crypto.unlockWithRecoveryBundle(uid, passphrase, wrappedBundleJson)
            true
        }.getOrDefault(false)
    }

    @JavascriptInterface
    fun exportRecoveryKeyCode(uid: String): String {
        if (uid.isBlank() || uid.startsWith("guest_")) return ""
        return runCatching { crypto.exportRecoveryKeyCode(uid) }.getOrDefault("")
    }

    @JavascriptInterface
    fun importRecoveryKeyCode(uid: String, code: String): Boolean {
        if (uid.isBlank() || uid.startsWith("guest_") || code.isBlank()) return false
        return runCatching {
            crypto.importRecoveryKeyCode(uid, code)
            true
        }.getOrDefault(false)
    }

    @JavascriptInterface
    fun getSyncStatusJson(uid: String): String {
        return runBlocking(Dispatchers.IO) {
            repo.getStatusSummary(uid).toJson()
        }
    }

    @JavascriptInterface
    fun getPendingRecordsJson(uid: String): String {
        return runBlocking(Dispatchers.IO) {
            repo.getPendingRecordsJson(uid)
        }
    }

    @JavascriptInterface
    fun getAllRecordsJson(uid: String): String {
        return runBlocking(Dispatchers.IO) {
            repo.getAllRecordsJson(uid)
        }
    }

    @JavascriptInterface
    fun cancelSyncWork() {
        OfflineCloudSyncWorker.cancelImmediateSync(appContext)
    }

    @JavascriptInterface
    fun triggerImmediateSync(uid: String): Boolean {
        if (uid.isBlank() || uid.startsWith("guest_")) return false
        val liveUid = if (FirebaseApp.getApps(appContext).isNotEmpty()) {
            FirebaseAuth.getInstance().currentUser?.uid
        } else null
        if (!liveUid.isNullOrBlank() && liveUid != uid) return false
        OfflineCloudSyncWorker.enqueueImmediateSync(appContext, uid)
        return true
    }

    @JavascriptInterface
    fun notifyUserChanged(uid: String) {
        OfflineCloudSyncWorker.cancelImmediateSync(appContext)
        if (uid.isBlank() || uid.startsWith("guest_")) return
        val liveUid = if (FirebaseApp.getApps(appContext).isNotEmpty()) {
            FirebaseAuth.getInstance().currentUser?.uid
        } else null
        if (liveUid != uid) return
        OfflineCloudSyncWorker.enqueueImmediateSync(appContext, uid)
    }

    @JavascriptInterface
    fun exportEncryptedPendingBackupJson(uid: String): String {
        if (uid.isBlank() || uid.startsWith("guest_")) return ""
        return runBlocking(Dispatchers.IO) {
            repo.exportEncryptedPendingBackupJson(uid)
        }
    }

    @JavascriptInterface
    fun purgeUserLocalData(uid: String): Boolean {
        if (uid.isBlank() || uid.startsWith("guest_")) return false
        OfflineCloudSyncWorker.cancelImmediateSync(appContext)
        return runCatching {
            runBlocking(Dispatchers.IO) {
                repo.purgeUserLocalData(uid)
            }
            true
        }.getOrDefault(false)
    }

}
