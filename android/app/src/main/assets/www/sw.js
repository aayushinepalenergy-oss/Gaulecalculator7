/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-63ab604a'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "registerSW.js",
    "revision": "1872c500de691dce40960bb85481de07"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "3f179fb361f82b22ca74789109626055"
  }, {
    "url": "pwa-512x512.png",
    "revision": "4637d985885050355a8a0d1c2e00bc4b"
  }, {
    "url": "pwa-192x192.png",
    "revision": "494ef164755396a3fba21783a77fa87d"
  }, {
    "url": "index.html",
    "revision": "45eda24edb69e68c91cbb74ab5921d2d"
  }, {
    "url": "icon.svg",
    "revision": "1b35952b877c29aff031be6ee976849c"
  }, {
    "url": "auth-relay.html",
    "revision": "b414fb959d78cada07b37b660eeac626"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "38723f741a10166238bafba30b6b9cc6"
  }, {
    "url": "assets/vendor-react-DVcIu9mX.js",
    "revision": null
  }, {
    "url": "assets/vendor-pdf-DwbehjHw.js",
    "revision": null
  }, {
    "url": "assets/vendor-icons-Cga9I_Yb.js",
    "revision": null
  }, {
    "url": "assets/vendor-firebase-Bek1Z-FW.js",
    "revision": null
  }, {
    "url": "assets/rolldown-runtime-hkqqN4Xu.js",
    "revision": null
  }, {
    "url": "assets/pasalStorage-BEuN-gq5.js",
    "revision": null
  }, {
    "url": "assets/pasalFirestoreSync-8z6iLsfF.js",
    "revision": null
  }, {
    "url": "assets/milkManagementStorage-Dgl9YIZO.js",
    "revision": null
  }, {
    "url": "assets/index.es-Dy_46Vky.js",
    "revision": null
  }, {
    "url": "assets/index-jhi2Qnef.css",
    "revision": null
  }, {
    "url": "assets/index-BFWO1dFv.js",
    "revision": null
  }, {
    "url": "assets/firestoreSanitizer-Bv9tTTr2.js",
    "revision": null
  }, {
    "url": "assets/db-DQ5r44AM.js",
    "revision": null
  }, {
    "url": "assets/config-BtAt4VWB.js",
    "revision": null
  }, {
    "url": "assets/androidBridge-AAWHvUHN.js",
    "revision": null
  }, {
    "url": "assets/_apk-empty-admin-panel-DDkNSNsE.js",
    "revision": null
  }, {
    "url": "assets/UserProfileModal-COrfedvk.js",
    "revision": null
  }, {
    "url": "assets/UninstallProtectionBanner-D_DMifgb.js",
    "revision": null
  }, {
    "url": "assets/UdharKhataView-CYMW1F1M.js",
    "revision": null
  }, {
    "url": "assets/ToolsView-CfRxipZ-.js",
    "revision": null
  }, {
    "url": "assets/SyncStatusModal-Cz7oUj0W.js",
    "revision": null
  }, {
    "url": "assets/StartupAnimationModal-CWFsmyT6.js",
    "revision": null
  }, {
    "url": "assets/SettingsView-BOtal5gV.js",
    "revision": null
  }, {
    "url": "assets/SessionManagementModal-DD3km_YF.js",
    "revision": null
  }, {
    "url": "assets/RemindersModal-CkM6_n_k.js",
    "revision": null
  }, {
    "url": "assets/RecycleBinView-BYeKK7fO.js",
    "revision": null
  }, {
    "url": "assets/ReceiptModal-Bvv-l8Mt.js",
    "revision": null
  }, {
    "url": "assets/RamNaamJaapCounter-CDlkJDUi.js",
    "revision": null
  }, {
    "url": "assets/PrivacyPolicyModal-D3xRDx6l.js",
    "revision": null
  }, {
    "url": "assets/PriceWeightCalculator-BYyRfl8h.js",
    "revision": null
  }, {
    "url": "assets/PasalMainView-BMRGrGYL.js",
    "revision": null
  }, {
    "url": "assets/NotebookView-kSy3yWM2.js",
    "revision": null
  }, {
    "url": "assets/NepaliBSDatePicker-CttS_UK-.js",
    "revision": null
  }, {
    "url": "assets/NavigationDrawer-BlHA2seW.js",
    "revision": null
  }, {
    "url": "assets/KhetJotaiCalculator-DToGR5wO.js",
    "revision": null
  }, {
    "url": "assets/HistoryView-BghHjBds.js",
    "revision": null
  }, {
    "url": "assets/GoldSilverCalculator-nU7KfTva.js",
    "revision": null
  }, {
    "url": "assets/GeneralCalculator-CP5wk4_4.js",
    "revision": null
  }, {
    "url": "assets/DoodhCalculator-zBsXr9zy.js",
    "revision": null
  }, {
    "url": "assets/ConfirmDialog-NaiF14KF.js",
    "revision": null
  }, {
    "url": "assets/ByajCalculator-nRR7uxF-.js",
    "revision": null
  }, {
    "url": "assets/BankInvestmentMainView-DWjMRo8B.js",
    "revision": null
  }, {
    "url": "assets/ApkInstallModal-M4pihZNH.js",
    "revision": null
  }, {
    "url": "assets/aistudio/screenshot_1_22bc73fb.png",
    "revision": null
  }, {
    "url": "assets/aistudio/IMG_20261113_104800_d465bc78.png",
    "revision": null
  }, {
    "url": "assets/aistudio/IMG_20261111_061915_1e0f7312.png",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "38723f741a10166238bafba30b6b9cc6"
  }, {
    "url": "pwa-192x192.png",
    "revision": "494ef164755396a3fba21783a77fa87d"
  }, {
    "url": "pwa-512x512.png",
    "revision": "4637d985885050355a8a0d1c2e00bc4b"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "3f179fb361f82b22ca74789109626055"
  }, {
    "url": "assets/aistudio/IMG_20261113_104800_d465bc78.png",
    "revision": "5480537fb9e47e4349817bd5bb05e0e9"
  }, {
    "url": "manifest.webmanifest",
    "revision": "b5174a23df94295815faa27f59ffff94"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html"), {
    denylist: [/^\/api\//, /^\/__/]
  }));
  workbox.registerRoute(({
    url
  }) => url.pathname.startsWith("/api/") || url.hostname.includes("googleapis.com") || url.hostname.includes("firebaseio.com") || url.hostname.includes("identitytoolkit"), new workbox.NetworkOnly(), 'GET');
  workbox.registerRoute(({
    request
  }) => request.destination === "image" || request.destination === "font", new workbox.CacheFirst({
    "cacheName": "ghaule-static-assets-v1",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 120,
      maxAgeSeconds: 7776000
    })]
  }), 'GET');

}));
