package expo.modules.bloomalarm

import android.app.Activity
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.text.format.DateFormat
import android.util.TypedValue
import android.view.Gravity
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.content.ContextCompat
import java.util.Date

/** The screen that shows over the lock screen while an alarm rings. Built in code, in Bloom's colors. */
class AlarmActivity : Activity() {
  private val paper = Color.parseColor("#FBF6EE")
  private val card = Color.parseColor("#FFFDF9")
  private val line = Color.parseColor("#EFE4D6")
  private val ink = Color.parseColor("#3B2F2A")
  private val muted = Color.parseColor("#6B5A51")
  private val accent = Color.parseColor("#A8445F")

  private val handler = Handler(Looper.getMainLooper())
  private var clock: TextView? = null
  private var registered = false

  private val doneReceiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
      finish()
    }
  }

  private val tick = object : Runnable {
    override fun run() {
      clock?.text = DateFormat.getTimeFormat(this@AlarmActivity).format(Date())
      handler.postDelayed(this, 5_000)
    }
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
      setShowWhenLocked(true)
      setTurnScreenOn(true)
    } else {
      @Suppress("DEPRECATION")
      window.addFlags(
        WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON,
      )
    }
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

    val spec = AlarmService.ringing
    if (spec == null) {
      finish()
      return
    }

    setContentView(buildLayout(spec))
    ContextCompat.registerReceiver(
      this,
      doneReceiver,
      IntentFilter(AlarmService.BROADCAST_DONE),
      ContextCompat.RECEIVER_NOT_EXPORTED,
    )
    registered = true
  }

  override fun onResume() {
    super.onResume()
    if (AlarmService.ringing == null) {
      finish()
      return
    }
    handler.post(tick)
  }

  override fun onPause() {
    handler.removeCallbacks(tick)
    super.onPause()
  }

  override fun onDestroy() {
    if (registered) {
      unregisterReceiver(doneReceiver)
      registered = false
    }
    super.onDestroy()
  }

  private fun dp(v: Int): Int =
    TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v.toFloat(), resources.displayMetrics).toInt()

  private fun send(action: String) {
    try {
      startService(Intent(this, AlarmService::class.java).setAction(action))
    } catch (_: Exception) {
    }
    finish()
  }

  private fun pill(fill: Int, stroke: Int?): GradientDrawable = GradientDrawable().apply {
    cornerRadius = dp(28).toFloat()
    setColor(fill)
    if (stroke != null) setStroke(dp(1), stroke)
  }

  private fun buildLayout(spec: AlarmSpec): LinearLayout {
    val root = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      setBackgroundColor(paper)
      setPadding(dp(32), dp(48), dp(32), dp(48))
    }

    val flower = TextView(this).apply {
      text = "\u2740"
      setTextColor(Color.parseColor("#C9617F"))
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 44f)
      gravity = Gravity.CENTER
    }
    val clockView = TextView(this).apply {
      setTextColor(ink)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 64f)
      typeface = Typeface.create("sans-serif-light", Typeface.NORMAL)
      gravity = Gravity.CENTER
      text = DateFormat.getTimeFormat(this@AlarmActivity).format(Date())
    }
    clock = clockView
    val title = TextView(this).apply {
      text = spec.label
      setTextColor(ink)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 22f)
      typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
      gravity = Gravity.CENTER
      setPadding(0, dp(8), 0, dp(4))
    }
    val subtitle = TextView(this).apply {
      text = "Good morning. Listen to your affirmations."
      setTextColor(muted)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
      gravity = Gravity.CENTER
      setPadding(0, 0, 0, dp(48))
    }

    val buttonParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(56)).apply {
      topMargin = dp(12)
    }
    val snooze = Button(this).apply {
      text = "Snooze ${spec.snoozeMinutes} min"
      isAllCaps = false
      setTextColor(ink)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
      background = pill(card, line)
      stateListAnimator = null
      setOnClickListener { send(AlarmService.ACTION_SNOOZE) }
    }
    val stop = Button(this).apply {
      text = "Stop"
      isAllCaps = false
      setTextColor(Color.WHITE)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
      typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
      background = pill(accent, null)
      stateListAnimator = null
      setOnClickListener { send(AlarmService.ACTION_STOP) }
    }

    root.addView(flower)
    root.addView(clockView)
    root.addView(title)
    root.addView(subtitle)
    root.addView(snooze, buttonParams)
    root.addView(stop, LinearLayout.LayoutParams(buttonParams))
    return root
  }
}
