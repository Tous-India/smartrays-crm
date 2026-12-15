package com.smartrays.crm.push

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.os.Build

/**
 * The channels push notifications land in (STEP 4), created once at app
 * start so they exist before the first FCM message arrives — Android drops a
 * notification whose channel does not exist. One per category, named for
 * the settings screen, so a user can mute leave or attendance chatter
 * without muting the tracking notification: that one lives in the channel
 * TrackingService owns ("smartrays_tracking") and is not touched here.
 *
 * The ids are the contract with the backend's push.service.js, which sets
 * `android.notification.channelId` per notification type.
 *
 * Every channel is high importance: it pops up and makes a sound (owner,
 * 15 Dec 2026). Android never lets an app raise a channel that already
 * exists on the phone, so leave, attendance and other became new "_v2"
 * channels and the old ones are removed.
 */
object NotificationChannels {
  private data class Spec(val id: String, val name: String, val description: String, val importance: Int)

  private val SPECS = listOf(
    Spec("smartrays_work", "Work assignments", "A service assigned or reassigned to you.", NotificationManager.IMPORTANCE_HIGH),
    Spec("smartrays_leave_v2", "Leave", "Decisions on your leave requests, and requests from your team.", NotificationManager.IMPORTANCE_HIGH),
    Spec("smartrays_attendance_v2", "Attendance", "Check-ins and check-outs on your team.", NotificationManager.IMPORTANCE_HIGH),
    Spec("smartrays_reminders", "Shift reminders", "A reminder when a shift has been left open.", NotificationManager.IMPORTANCE_HIGH),
    Spec("smartrays_general_v2", "Other", "Everything else from Smartrays.", NotificationManager.IMPORTANCE_HIGH),
  )

  private val REPLACED = listOf("smartrays_leave", "smartrays_attendance", "smartrays_general")

  fun create(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    REPLACED.forEach { manager.deleteNotificationChannel(it) }
    SPECS.forEach { spec ->
      val channel = NotificationChannel(spec.id, spec.name, spec.importance).apply { description = spec.description }
      manager.createNotificationChannel(channel)
    }
  }
}
