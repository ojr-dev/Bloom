package expo.modules.bloomalarm

import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONArray
import org.json.JSONObject

/** What the JavaScript side of Bloom can call. Alarms are passed as JSON text to keep the bridge simple. */
class BloomAlarmModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private fun openSettings(intent: Intent) {
    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    try {
      context.startActivity(intent)
    } catch (e: Exception) {
      // Fall back to Bloom's own App info page.
      context.startActivity(
        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + context.packageName))
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
      )
    }
  }

  override fun definition() = ModuleDefinition {
    Name("BloomAlarm")

    /** Replace every scheduled alarm with this list. */
    Function("sync") { json: String ->
      val arr = JSONArray(json)
      val alarms = (0 until arr.length()).map { AlarmSpec.fromJson(arr.getJSONObject(it)) }
      AlarmScheduler.sync(context, alarms)
    }

    /** Ring this alarm once, [seconds] from now. For testing. */
    Function("scheduleTest") { json: String, seconds: Int ->
      AlarmScheduler.scheduleTest(context, AlarmSpec.fromJson(JSONObject(json)), seconds)
    }

    Function("isRinging") {
      AlarmService.ringing != null
    }

    Function("stopRinging") {
      if (AlarmService.ringing != null) {
        try {
          context.startService(Intent(context, AlarmService::class.java).setAction(AlarmService.ACTION_STOP))
        } catch (_: Exception) {
        }
      }
    }

    /** One-time alarms that rang while Bloom was closed, so the app can switch them off too. */
    Function("consumeAutoDisabled") {
      AlarmStore.consumeDisabled(context)
    }

    Function("getPermissions") {
      val fullScreen = if (Build.VERSION.SDK_INT >= 34) {
        context.getSystemService(NotificationManager::class.java).canUseFullScreenIntent()
      } else {
        true
      }
      mapOf(
        "notifications" to NotificationManagerCompat.from(context).areNotificationsEnabled(),
        "exactAlarms" to AlarmScheduler.canScheduleExact(context),
        "fullScreen" to fullScreen,
      )
    }

    Function("openNotificationSettings") {
      openSettings(
        Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
          .putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName),
      )
    }

    Function("openExactAlarmSettings") {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        openSettings(
          Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + context.packageName)),
        )
      }
    }

    Function("openFullScreenSettings") {
      if (Build.VERSION.SDK_INT >= 34) {
        openSettings(
          Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:" + context.packageName)),
        )
      }
    }
  }
}
