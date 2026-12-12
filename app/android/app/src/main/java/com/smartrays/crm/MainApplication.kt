package com.smartrays.crm

import android.app.Application
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.common.assets.ReactFontManager
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost
import com.smartrays.crm.push.NotificationChannels
import com.smartrays.crm.tracking.TrackingPackage
import com.smartrays.crm.ux.UxPackage

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(
      context = applicationContext,
      packageList =
        PackageList(this).packages.apply {
          // Packages that cannot be autolinked yet can be added manually here, for example:
          // add(MyReactNativePackage())
          add(TrackingPackage())
          // Sound, speech and the phone checks of the tap-only app (2026-12-08).
          add(UxPackage())
        },
    )
  }

  override fun onCreate() {
    super.onCreate()
    // Inter, the CRM web's font (2026-12-12, app redesign v2): res/font/inter.xml,
    // four weights, so fontFamily "Inter" with fontWeight 400-700 uses the real file.
    ReactFontManager.getInstance().addCustomFont(this, "Inter", R.font.inter)
    loadReactNative(this)
    // Push channels (STEP 4) must exist before the first message arrives.
    NotificationChannels.create(this)
  }
}
