package expo.modules.bloomalarm

import android.content.Context
import android.net.Uri
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar

/**
 * One alarm, as the app sends it. `days` is a bitmask: bit 0 = Sunday ... bit 6 = Saturday.
 * `days == 0` means a one-time alarm.
 */
data class AlarmSpec(
  val id: String,
  val hour: Int,
  val minute: Int,
  val days: Int,
  val enabled: Boolean,
  val label: String,
  val files: List<String>,
  val snoozeMinutes: Int,
) {
  fun toJson(): JSONObject = JSONObject().apply {
    put("id", id)
    put("hour", hour)
    put("minute", minute)
    put("days", days)
    put("enabled", enabled)
    put("label", label)
    put("files", JSONArray(files))
    put("snoozeMinutes", snoozeMinutes)
  }

  /** Local file paths for the recordings (the app sends file:// URIs). */
  fun filePaths(): List<String> = files.mapNotNull { f ->
    if (f.startsWith("file:")) Uri.parse(f).path else f
  }

  /** Next time this alarm should ring, after [now] (ms since epoch), or null if it never will. */
  fun nextTrigger(now: Long = System.currentTimeMillis()): Long? {
    val cal = Calendar.getInstance()
    cal.timeInMillis = now
    cal.set(Calendar.HOUR_OF_DAY, hour)
    cal.set(Calendar.MINUTE, minute)
    cal.set(Calendar.SECOND, 0)
    cal.set(Calendar.MILLISECOND, 0)
    for (i in 0..7) {
      val dayBit = 1 shl (cal.get(Calendar.DAY_OF_WEEK) - 1)
      if (cal.timeInMillis > now && (days == 0 || (days and dayBit) != 0)) return cal.timeInMillis
      cal.add(Calendar.DAY_OF_MONTH, 1)
    }
    return null
  }

  companion object {
    fun fromJson(o: JSONObject): AlarmSpec {
      val arr = o.optJSONArray("files") ?: JSONArray()
      return AlarmSpec(
        id = o.getString("id"),
        hour = o.optInt("hour", 7),
        minute = o.optInt("minute", 0),
        days = o.optInt("days", 0),
        enabled = o.optBoolean("enabled", true),
        label = o.optString("label", "Bloom"),
        files = (0 until arr.length()).map { arr.getString(it) },
        snoozeMinutes = o.optInt("snoozeMinutes", 9),
      )
    }

    fun fromMap(m: Map<String, Any?>): AlarmSpec = AlarmSpec(
      id = m["id"] as String,
      hour = (m["hour"] as? Number)?.toInt() ?: 7,
      minute = (m["minute"] as? Number)?.toInt() ?: 0,
      days = (m["days"] as? Number)?.toInt() ?: 0,
      enabled = m["enabled"] as? Boolean ?: true,
      label = m["label"] as? String ?: "Bloom",
      files = (m["files"] as? List<*>)?.mapNotNull { it as? String } ?: emptyList(),
      snoozeMinutes = (m["snoozeMinutes"] as? Number)?.toInt() ?: 9,
    )
  }
}

/** Alarms live in SharedPreferences so they survive restarts without the app running. */
object AlarmStore {
  private const val PREFS = "bloom_alarms"
  private const val KEY_ALARMS = "alarms"
  private const val KEY_DISABLED = "disabled_one_time"

  private fun prefs(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  fun all(ctx: Context): List<AlarmSpec> {
    val raw = prefs(ctx).getString(KEY_ALARMS, "[]") ?: "[]"
    return try {
      val arr = JSONArray(raw)
      (0 until arr.length()).map { AlarmSpec.fromJson(arr.getJSONObject(it)) }
    } catch (e: Exception) {
      emptyList()
    }
  }

  fun get(ctx: Context, id: String): AlarmSpec? = all(ctx).firstOrNull { it.id == id }

  fun replaceAll(ctx: Context, alarms: List<AlarmSpec>) {
    val arr = JSONArray()
    alarms.forEach { arr.put(it.toJson()) }
    prefs(ctx).edit().putString(KEY_ALARMS, arr.toString()).apply()
  }

  /** A one-time alarm turns itself off after ringing; the app picks this up next time it opens. */
  fun disableOneTime(ctx: Context, id: String) {
    replaceAll(ctx, all(ctx).map { if (it.id == id) it.copy(enabled = false) else it })
    val set = prefs(ctx).getStringSet(KEY_DISABLED, emptySet())!!.toMutableSet()
    set.add(id)
    prefs(ctx).edit().putStringSet(KEY_DISABLED, set).apply()
  }

  fun consumeDisabled(ctx: Context): List<String> {
    val set = prefs(ctx).getStringSet(KEY_DISABLED, emptySet())!!.toList()
    prefs(ctx).edit().remove(KEY_DISABLED).apply()
    return set
  }
}
