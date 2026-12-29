package expo.modules.bloomalarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.content.ContextCompat

/** Android calls this at alarm time, even if Bloom is closed. It hands off to the ringing service. */
class AlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val service = Intent(context, AlarmService::class.java).apply {
      action = AlarmService.ACTION_RING
      putExtras(intent)
    }
    ContextCompat.startForegroundService(context, service)
  }
}

/** Puts every alarm back after a restart, an app update, or a clock or time zone change. */
class BootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    AlarmScheduler.rescheduleAll(context)
  }
}
