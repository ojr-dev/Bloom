package expo.modules.bloomalarm

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build

object AlarmScheduler {
  const val EXTRA_SPEC = "expo.modules.bloomalarm.SPEC"
  const val EXTRA_SNOOZE = "expo.modules.bloomalarm.SNOOZE"
  const val EXTRA_TEST = "expo.modules.bloomalarm.TEST"

  private fun alarmManager(ctx: Context) = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager

  private fun requestCode(id: String, snooze: Boolean) = (id + if (snooze) "#snooze" else "").hashCode()

  private fun triggerIntent(ctx: Context, spec: AlarmSpec, snooze: Boolean): PendingIntent {
    val intent = Intent(ctx, AlarmReceiver::class.java).apply {
      action = "expo.modules.bloomalarm.RING." + spec.id + if (snooze) ".snooze" else ""
      putExtra(EXTRA_SPEC, spec.toJson().toString())
      putExtra(EXTRA_SNOOZE, snooze)
    }
    return PendingIntent.getBroadcast(
      ctx,
      requestCode(spec.id, snooze),
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
  }

  private fun showIntent(ctx: Context): PendingIntent? {
    val launch = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName) ?: return null
    return PendingIntent.getActivity(ctx, 0, launch, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }

  fun canScheduleExact(ctx: Context): Boolean =
    Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarmManager(ctx).canScheduleExactAlarms()

  private fun setAt(ctx: Context, at: Long, operation: PendingIntent) {
    val am = alarmManager(ctx)
    if (canScheduleExact(ctx)) {
      // setAlarmClock is the most reliable kind: it ignores battery saving and shows the alarm icon.
      am.setAlarmClock(AlarmManager.AlarmClockInfo(at, showIntent(ctx)), operation)
    } else {
      am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, operation)
    }
  }

  fun schedule(ctx: Context, spec: AlarmSpec) {
    cancel(ctx, spec.id)
    if (!spec.enabled) return
    val at = spec.nextTrigger() ?: return
    setAt(ctx, at, triggerIntent(ctx, spec, false))
  }

  fun scheduleSnooze(ctx: Context, spec: AlarmSpec) {
    val at = System.currentTimeMillis() + spec.snoozeMinutes * 60_000L
    setAt(ctx, at, triggerIntent(ctx, spec, true))
  }

  const val TEST_ID = "__bloom_test__"

  /** A one-off ring a few seconds from now, so the alarm can be tried without waiting. */
  fun scheduleTest(ctx: Context, spec: AlarmSpec, seconds: Int) {
    val test = spec.copy(id = TEST_ID, days = 0, enabled = true)
    cancel(ctx, TEST_ID)
    val at = System.currentTimeMillis() + seconds.coerceAtLeast(1) * 1000L
    setAt(ctx, at, triggerIntent(ctx, test, false))
  }

  fun cancel(ctx: Context, id: String) {
    val am = alarmManager(ctx)
    for (snooze in listOf(false, true)) {
      val intent = Intent(ctx, AlarmReceiver::class.java).apply {
        action = "expo.modules.bloomalarm.RING." + id + if (snooze) ".snooze" else ""
      }
      val pi = PendingIntent.getBroadcast(
        ctx,
        requestCode(id, snooze),
        intent,
        PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE,
      )
      if (pi != null) {
        am.cancel(pi)
        pi.cancel()
      }
    }
  }

  /** Make Android's schedule match the stored alarms exactly. */
  fun sync(ctx: Context, alarms: List<AlarmSpec>) {
    val previous = AlarmStore.all(ctx)
    val keep = alarms.map { it.id }.toSet()
    previous.filter { it.id !in keep }.forEach { cancel(ctx, it.id) }
    AlarmStore.replaceAll(ctx, alarms)
    alarms.forEach { schedule(ctx, it) }
  }

  fun rescheduleAll(ctx: Context) {
    AlarmStore.all(ctx).forEach { schedule(ctx, it) }
  }
}
