package com.layogtima.drums.phone

import android.Manifest
import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.content.ContextCompat
import com.layogtima.drums.DrumsApp
import com.layogtima.drums.R
import com.layogtima.drums.store.Saved
import com.layogtima.drums.store.day
import com.layogtima.drums.store.savedStore
import com.layogtima.drums.store.streak
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.ZoneId
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch

private const val CHANNEL = "reminder"
private const val NOTE = 2
private const val RING = "com.layogtima.drums.REMIND"

/** One notification a day, at a time you choose, and none on a day you have already played. Off until it is asked for. */
class Reminder : BroadcastReceiver() {
    /** The time has come; or the phone has restarted or changed its clock, which forgets alarms. */
    override fun onReceive(context: Context, intent: Intent) {
        val drums = context.applicationContext as DrumsApp
        val done = goAsync()
        drums.scope.launch {
            try {
                val saved = drums.savedStore.data.first()
                if (intent.action == RING) remind(drums, saved)
                set(drums, saved.remindAt)
            } finally {
                done.finish()
            }
        }
    }

    private fun remind(context: Context, saved: Saved) {
        if (saved.remindAt == null || saved.log.any { it.day() == LocalDate.now() } || !allowed(context)) return
        val notes = context.getSystemService(NotificationManager::class.java)
        notes.createNotificationChannel(
            NotificationChannel(CHANNEL, "Practice reminder", NotificationManager.IMPORTANCE_DEFAULT).apply {
                description = "Once a day, at the time you picked in the log."
            },
        )
        val days = streak(saved.log)
        val where = if (saved.title.isEmpty()) "Your page is where you left it." else "${saved.title} is where you left it."
        notes.notify(
            NOTE,
            Notification.Builder(context, CHANNEL)
                .setSmallIcon(R.drawable.ic_note)
                .setColor(context.getColor(R.color.purple))
                .setContentTitle("Time to hit things.")
                .setContentText(if (days > 1) "$days days running. $where" else where)
                .setContentIntent(PlaybackService.openPage(context))
                .setAutoCancel(true)
                .build(),
        )
    }

    companion object {
        fun allowed(context: Context): Boolean = Build.VERSION.SDK_INT < 33 ||
            ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED

        /** Set tomorrow's, or today's if there is still time; or, with null, none. */
        fun set(context: Context, minutes: Int?) {
            val alarms = context.getSystemService(AlarmManager::class.java)
            val ring = PendingIntent.getBroadcast(context, 0, Intent(context, Reminder::class.java).setAction(RING), PendingIntent.FLAG_IMMUTABLE)
            // It only needs waking for a restart while there is a reminder to put back.
            context.packageManager.setComponentEnabledSetting(
                ComponentName(context, Reminder::class.java),
                if (minutes == null) PackageManager.COMPONENT_ENABLED_STATE_DEFAULT else PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
                PackageManager.DONT_KILL_APP,
            )
            if (minutes == null) {
                alarms.cancel(ring)
                return
            }
            val at = next(LocalDateTime.now(), minutes).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli()
            // Within ten minutes is near enough, and needs no special permission.
            alarms.setWindow(AlarmManager.RTC_WAKEUP, at, 10 * 60_000L, ring)
        }

        fun next(now: LocalDateTime, minutes: Int): LocalDateTime {
            val today = now.toLocalDate().atTime(minutes / 60, minutes % 60)
            return if (today.isAfter(now)) today else today.plusDays(1)
        }
    }
}
