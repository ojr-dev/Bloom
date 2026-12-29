package expo.modules.bloomalarm

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import org.json.JSONObject
import java.io.File

/**
 * Rings an alarm: plays the playlist's recordings on the alarm volume, one after another on a loop,
 * shows a notification with Stop and Snooze, and opens AlarmActivity over the lock screen.
 */
class AlarmService : Service() {
  companion object {
    const val ACTION_RING = "expo.modules.bloomalarm.action.RING"
    const val ACTION_STOP = "expo.modules.bloomalarm.action.STOP"
    const val ACTION_SNOOZE = "expo.modules.bloomalarm.action.SNOOZE"
    const val BROADCAST_DONE = "expo.modules.bloomalarm.DONE"
    const val CHANNEL_ID = "bloom_alarm_v1"
    const val NOTIFICATION_ID = 4242

    /** Gap between recordings, so they don't run into each other. */
    private const val GAP_MS = 1200L
    /** Gives up after this long so a forgotten alarm doesn't play all day. */
    private const val MAX_RING_MS = 10 * 60_000L
    /** Starts quiet and gets louder, for a gentle wake-up. */
    private const val START_VOLUME = 0.2f
    private const val VOLUME_STEP = 0.05f
    private const val VOLUME_STEP_MS = 1500L

    @Volatile
    var ringing: AlarmSpec? = null
      private set
  }

  private val handler = Handler(Looper.getMainLooper())
  private var player: MediaPlayer? = null
  private var paths: List<String> = emptyList()
  private var index = 0
  private var volume = START_VOLUME
  private var vibrator: Vibrator? = null

  private val playNext = Runnable { playCurrent() }
  private val timeout = Runnable { finishRinging(snooze = false) }
  private val ramp = object : Runnable {
    override fun run() {
      volume = (volume + VOLUME_STEP).coerceAtMost(1f)
      player?.setVolume(volume, volume)
      if (volume < 1f) handler.postDelayed(this, VOLUME_STEP_MS)
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    when (intent?.action) {
      ACTION_STOP -> {
        finishRinging(snooze = false)
        return START_NOT_STICKY
      }
      ACTION_SNOOZE -> {
        finishRinging(snooze = true)
        return START_NOT_STICKY
      }
    }

    val sent = try {
      intent?.getStringExtra(AlarmScheduler.EXTRA_SPEC)?.let { AlarmSpec.fromJson(JSONObject(it)) }
    } catch (e: Exception) {
      null
    }
    // Android requires startForeground() soon after startForegroundService(), whatever happens next.
    val label = sent?.label ?: "Bloom"
    ringing = sent
    startInForeground(buildNotification(label, sent?.snoozeMinutes ?: 9))
    if (sent == null) {
      finishRinging(snooze = false)
      return START_NOT_STICKY
    }

    // Use the latest saved copy (the playlist may have changed since this alarm was scheduled).
    val spec = AlarmStore.get(this, sent.id) ?: sent
    ringing = spec
    val isSnooze = intent?.getBooleanExtra(AlarmScheduler.EXTRA_SNOOZE, false) ?: false
    val isTest = spec.id == AlarmScheduler.TEST_ID

    // Set up the next ring right away, so it's in place even if Bloom gets closed.
    if (!isSnooze && !isTest) {
      if (spec.days == 0) AlarmStore.disableOneTime(this, spec.id) else AlarmScheduler.schedule(this, spec)
    }

    startRinging(spec)
    return START_NOT_STICKY
  }

  private fun startInForeground(notification: Notification) {
    val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
    } else {
      0
    }
    ServiceCompat.startForeground(this, NOTIFICATION_ID, notification, type)
  }

  private fun startRinging(spec: AlarmSpec) {
    handler.removeCallbacksAndMessages(null)
    releasePlayer()
    paths = spec.filePaths().filter { File(it).exists() }
    index = 0
    volume = START_VOLUME
    playCurrent()
    handler.postDelayed(ramp, VOLUME_STEP_MS)
    handler.postDelayed(timeout, MAX_RING_MS)
    startVibrating()
  }

  private fun alarmAttributes(): AudioAttributes = AudioAttributes.Builder()
    .setUsage(AudioAttributes.USAGE_ALARM)
    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
    .build()

  /** Plays paths[index]. Skips files that won't play; with none left, falls back to the phone's alarm sound. */
  private fun playCurrent() {
    releasePlayer()
    while (true) {
      val mp = MediaPlayer()
      try {
        mp.setAudioAttributes(alarmAttributes())
        mp.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK)
        if (paths.isEmpty()) {
          val fallback = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
            ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
          if (fallback == null) {
            mp.release()
            return
          }
          mp.setDataSource(this, fallback)
          mp.isLooping = true
        } else {
          mp.setDataSource(paths[index])
          mp.setOnCompletionListener {
            index = (index + 1) % paths.size
            handler.postDelayed(playNext, GAP_MS)
          }
        }
        mp.setOnErrorListener { _, _, _ ->
          handler.postDelayed(playNext, GAP_MS)
          true
        }
        mp.setVolume(volume, volume)
        mp.prepare()
        mp.start()
        player = mp
        return
      } catch (e: Exception) {
        mp.release()
        if (paths.isEmpty()) return // even the fallback failed: vibration only
        paths = paths.filterIndexed { i, _ -> i != index }
        if (paths.isNotEmpty()) index %= paths.size else index = 0
      }
    }
  }

  private fun startVibrating() {
    val v: Vibrator? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      (getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager)?.defaultVibrator
    } else {
      @Suppress("DEPRECATION")
      getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
    }
    vibrator = v
    if (v == null || !v.hasVibrator()) return
    val pattern = longArrayOf(0, 500, 2500)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      @Suppress("DEPRECATION")
      v.vibrate(VibrationEffect.createWaveform(pattern, 0), alarmAttributes())
    } else {
      @Suppress("DEPRECATION")
      v.vibrate(pattern, 0)
    }
  }

  private fun releasePlayer() {
    handler.removeCallbacks(playNext)
    player?.let {
      try {
        it.stop()
      } catch (_: Exception) {
      }
      it.release()
    }
    player = null
  }

  private fun finishRinging(snooze: Boolean) {
    val spec = ringing
    handler.removeCallbacksAndMessages(null)
    releasePlayer()
    vibrator?.cancel()
    vibrator = null
    if (snooze && spec != null) AlarmScheduler.scheduleSnooze(this, spec)
    ringing = null
    sendBroadcast(Intent(BROADCAST_DONE).setPackage(packageName))
    ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
    stopSelf()
  }

  override fun onDestroy() {
    handler.removeCallbacksAndMessages(null)
    releasePlayer()
    vibrator?.cancel()
    ringing = null
    super.onDestroy()
  }

  private fun ensureChannel() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val nm = getSystemService(NotificationManager::class.java)
    if (nm.getNotificationChannel(CHANNEL_ID) != null) return
    val channel = NotificationChannel(CHANNEL_ID, "Wake-up alarms", NotificationManager.IMPORTANCE_HIGH).apply {
      description = "Rings your Bloom alarms"
      setSound(null, null) // Bloom plays the recordings itself
      enableVibration(false) // and vibrates itself
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      setBypassDnd(true)
    }
    nm.createNotificationChannel(channel)
  }

  private fun buildNotification(label: String, snoozeMinutes: Int): Notification {
    ensureChannel()
    val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    val screen = Intent(this, AlarmActivity::class.java).apply {
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_USER_ACTION)
    }
    val screenPi = PendingIntent.getActivity(this, 1, screen, flags)
    val stopPi = PendingIntent.getService(
      this, 2, Intent(this, AlarmService::class.java).setAction(ACTION_STOP), flags,
    )
    val snoozePi = PendingIntent.getService(
      this, 3, Intent(this, AlarmService::class.java).setAction(ACTION_SNOOZE), flags,
    )
    return NotificationCompat.Builder(this, CHANNEL_ID)
      .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
      .setContentTitle(label)
      .setContentText("Good morning. Your affirmations are playing.")
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setCategory(NotificationCompat.CATEGORY_ALARM)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setOngoing(true)
      .setAutoCancel(false)
      .setContentIntent(screenPi)
      .setFullScreenIntent(screenPi, true)
      .addAction(0, "Snooze $snoozeMinutes min", snoozePi)
      .addAction(0, "Stop", stopPi)
      .build()
  }
}
