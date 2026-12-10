package com.smartrays.crm.ux

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import android.location.LocationManager
import android.os.Build
import android.os.PowerManager
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

/**
 * What the "Setup check" screen reads about the phone (2026-12-08) that the
 * permission API cannot tell: whether Android's battery optimisation is off
 * for Smartrays (it stops background tracking when on), and whether the
 * phone's location switch is on at all. Read only — except that
 * requestIgnoreBatteryOptimizations opens Android's own one-tap "Allow"
 * prompt, which the person answers.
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

  /**
   * Android's own "Let Smartrays always run in the background?" prompt — one
   * tap on Allow, instead of finding Smartrays in a list of every app.
   * Resolves false when the phone has no such prompt; the caller then opens
   * the list.
   */
  @ReactMethod
  fun requestIgnoreBatteryOptimizations(promise: Promise) {
    try {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
        promise.resolve(false)
        return
      }
      val intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + context.packageName))
      if (intent.resolveActivity(context.packageManager) == null) {
        promise.resolve(false)
        return
      }
      val activity = context.currentActivity
      if (activity != null) {
        activity.startActivity(intent)
      } else {
        context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      }
      promise.resolve(true)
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

  /**
   * The check-in location (indoors, 2026-12-10): { enabled, network }.
   * `network` is the network provider — Wi-Fi and mobile towers — which is
   * off when Google Location Accuracy is off, leaving only GPS (rarely a fix
   * indoors). Read only.
   */
  @ReactMethod
  fun getLocationState(promise: Promise) {
    try {
      val manager = context.getSystemService(Context.LOCATION_SERVICE) as LocationManager
      val gps = runCatching { manager.isProviderEnabled(LocationManager.GPS_PROVIDER) }.getOrDefault(false)
      val network = runCatching { manager.isProviderEnabled(LocationManager.NETWORK_PROVIDER) }.getOrDefault(true)
      val enabled = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) manager.isLocationEnabled else gps || network
      val state = Arguments.createMap()
      state.putBoolean("enabled", enabled)
      state.putBoolean("network", network)
      promise.resolve(state)
    } catch (error: Exception) {
      promise.resolve(null)
    }
  }

  companion object {
    const val NAME = "SmartraysPhone"
  }
}
