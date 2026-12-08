package com.smartrays.crm.ux

import android.content.Context
import android.location.LocationManager
import android.os.Build
import android.os.PowerManager
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

/**
 * What the "Setup check" screen reads about the phone (2026-12-08) that the
 * permission API cannot tell: whether Android's battery optimisation is off
 * for Smartrays (it stops background tracking when on), and whether the
 * phone's location switch is on at all. Read only — nothing is changed here.
 */
class PhoneModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {

  override fun getName(): String = NAME

  @ReactMethod
  fun isIgnoringBatteryOptimizations(promise: Promise) {
    try {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
        promise.resolve(true)
        return
      }
      val power = context.getSystemService(Context.POWER_SERVICE) as PowerManager
      promise.resolve(power.isIgnoringBatteryOptimizations(context.packageName))
    } catch (error: Exception) {
      promise.resolve(false)
    }
  }

  @ReactMethod
  fun isLocationEnabled(promise: Promise) {
    try {
      val manager = context.getSystemService(Context.LOCATION_SERVICE) as LocationManager
      val enabled = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
        manager.isLocationEnabled
      } else {
        manager.isProviderEnabled(LocationManager.GPS_PROVIDER) || manager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)
      }
      promise.resolve(enabled)
    } catch (error: Exception) {
      promise.resolve(true)
    }
  }

  companion object {
    const val NAME = "SmartraysPhone"
  }
}
