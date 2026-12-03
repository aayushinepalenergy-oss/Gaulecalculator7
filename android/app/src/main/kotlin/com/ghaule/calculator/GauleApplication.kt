package com.ghaule.calculator

import android.app.Application
import com.ghaule.calculator.error.GauleErrorManager
import com.ghaule.calculator.sync.GauleFirebaseProvider
import com.ghaule.calculator.sync.GauleOfflineDatabase
import com.ghaule.calculator.sync.NetworkConnectivityObserver
import com.ghaule.calculator.sync.OfflineCloudSyncWorker
import com.google.firebase.FirebaseApp
import com.google.firebase.FirebaseOptions
import com.google.firebase.appcheck.FirebaseAppCheck
import com.google.firebase.appcheck.playintegrity.PlayIntegrityAppCheckProviderFactory
import com.google.firebase.firestore.FirebaseFirestoreSettings
import com.google.firebase.firestore.PersistentCacheSettings

/**
 * Application bootstrap for GAULE CALCULATOR:
 * - Initializes Firebase from google-services.json, or falls back safely to BuildConfig project options.
 * - Enables Firestore offline persistent cache (unlimited local storage).
 * - Initializes Room Database & WorkManager periodic + connectivity-triggered cloud sync.
 * - Installs Firebase App Check when google-services.json is active.
 */
class GauleApplication : Application() {

    lateinit var connectivityObserver: NetworkConnectivityObserver
        private set

    override fun onCreate() {
        super.onCreate()

        GauleErrorManager.installGlobalHandler(this)

        runCatching {
            GauleOfflineDatabase.getInstance(this)
            connectivityObserver = NetworkConnectivityObserver(this).also {
                it.startObserving()
            }
            OfflineCloudSyncWorker.schedulePeriodicSync(this)
        }.onFailure { t ->
            GauleErrorManager.recordPrivateDiagnostic(this, "app_startup_room", t)
        }

        try {
            val defaultApp = FirebaseApp.initializeApp(this)
            val fromGoogleServices = defaultApp != null
            val app = defaultApp ?: if (
                BuildConfig.FIREBASE_API_KEY.isNotBlank() &&
                BuildConfig.FIREBASE_APP_ID.isNotBlank() &&
                BuildConfig.FIREBASE_PROJECT_ID.isNotBlank()
            ) {
                val options = FirebaseOptions.Builder()
                    .setApiKey(BuildConfig.FIREBASE_API_KEY)
                    .setApplicationId(BuildConfig.FIREBASE_APP_ID)
                    .setProjectId(BuildConfig.FIREBASE_PROJECT_ID)
                    .apply {
                        if (BuildConfig.FIREBASE_STORAGE_BUCKET.isNotBlank()) {
                            setStorageBucket(BuildConfig.FIREBASE_STORAGE_BUCKET)
                        }
                        if (BuildConfig.FIREBASE_SENDER_ID.isNotBlank()) {
                            setGcmSenderId(BuildConfig.FIREBASE_SENDER_ID)
                        }
                    }
                    .build()
                FirebaseApp.initializeApp(this, options)
            } else {
                null
            }

            if (app != null) {
                val settings = FirebaseFirestoreSettings.Builder()
                    .setLocalCacheSettings(
                        PersistentCacheSettings.newBuilder()
                            .setSizeBytes(FirebaseFirestoreSettings.CACHE_SIZE_UNLIMITED)
                            .build()
                    )
                    .build()
                GauleFirebaseProvider.getFirestore().firestoreSettings = settings

                if (fromGoogleServices && !BuildConfig.DEBUG) {
                    runCatching {
                        val appCheck = FirebaseAppCheck.getInstance()
                        appCheck.installAppCheckProviderFactory(
                            PlayIntegrityAppCheckProviderFactory.getInstance()
                        )
                    }.onFailure { t ->
                        GauleErrorManager.recordPrivateDiagnostic(this, "app_check_init", t)
                    }
                }
            }
        } catch (t: Throwable) {
            // Do not crash on launch; offline features remain fully usable
            GauleErrorManager.recordPrivateDiagnostic(this, "app_startup_firebase", t)
        }
    }
}
