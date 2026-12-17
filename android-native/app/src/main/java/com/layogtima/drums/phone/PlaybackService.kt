package com.layogtima.drums.phone

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.drawable.Icon
import android.media.MediaMetadata
import android.media.session.MediaSession
import android.media.session.PlaybackState
import android.os.Build
import android.os.Bundle
import android.os.IBinder
import android.os.PowerManager
import android.util.Log
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import com.layogtima.drums.Desk
import com.layogtima.drums.DrumsApp
import com.layogtima.drums.MainActivity
import com.layogtima.drums.R
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.filterNotNull
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch

private const val CHANNEL = "playing"
private const val NOTE = 1

/** Keeps the music going with the screen off, and puts play, stop and the tempo on the lock screen. */
class PlaybackService : Service() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val drums get() = application as DrumsApp
    private val practice get() = drums.practice
    private lateinit var session: MediaSession
    private lateinit var awake: PowerManager.WakeLock

    /** What the notification says. */
    private data class Face(val title: String, val bpm: Int, val playing: Boolean)

    private var face = Face("", 80, false)

    override fun onCreate() {
        super.onCreate()
        val notes = getSystemService(NotificationManager::class.java)
        notes.createNotificationChannel(
            NotificationChannel(CHANNEL, "While music plays", NotificationManager.IMPORTANCE_LOW).apply {
                description = "Play, stop and the tempo, here and on the lock screen."
                setShowBadge(false)
            },
        )
        awake = getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "drums:playing")
        awake.setReferenceCounted(false)
        session = MediaSession(this, "drums")
        session.setCallback(object : MediaSession.Callback() {
            override fun onPlay() = act(PLAY)
            override fun onPause() = act(STOP)
            override fun onStop() = act(STOP)
            override fun onCustomAction(action: String, extras: Bundle?) = act(action)
        })
        session.setSessionActivity(openPage(this))
        session.isActive = true
        practice.desk.value?.let { face = faceOf(it, drums.player.playing.value) }
        scope.launch {
            combine(practice.desk.filterNotNull(), drums.player.playing, ::faceOf).distinctUntilChanged().collect(::show)
        }
    }

    private fun faceOf(desk: Desk, playing: Boolean) = Face(desk.saved.title.ifEmpty { desk.stand.title }, desk.bpm, playing)

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        // Android wants the notification up at once, whatever was asked.
        front()
        val asked = intent?.action
        if (asked == null) settle() else act(asked)
        return START_NOT_STICKY
    }

    private fun act(what: String) {
        scope.launch {
            // Started from the widget, there may be nothing on the stand yet.
            practice.desk.filterNotNull().first()
            when (what) {
                PLAY -> practice.play()
                STOP -> practice.stop()
                TOGGLE -> practice.toggle()
                SLOWER -> practice.nudge(up = false)
                FASTER -> practice.nudge(up = true)
            }
            settle()
        }
    }

    private fun show(now: Face) {
        face = now
        session.setMetadata(
            MediaMetadata.Builder()
                .putString(MediaMetadata.METADATA_KEY_TITLE, now.title)
                .putString(MediaMetadata.METADATA_KEY_ARTIST, "${now.bpm} bpm")
                .putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, drums.paint.cover)
                // No length: it goes round until you stop it.
                .putLong(MediaMetadata.METADATA_KEY_DURATION, -1)
                .build(),
        )
        session.setPlaybackState(
            PlaybackState.Builder()
                .setState(if (now.playing) PlaybackState.STATE_PLAYING else PlaybackState.STATE_PAUSED, PlaybackState.PLAYBACK_POSITION_UNKNOWN, 1f)
                .setActions(PlaybackState.ACTION_PLAY or PlaybackState.ACTION_PAUSE or PlaybackState.ACTION_PLAY_PAUSE or PlaybackState.ACTION_STOP)
                .addCustomAction(SLOWER, "Slower", R.drawable.ic_slower)
                .addCustomAction(FASTER, "Faster", R.drawable.ic_faster)
                .build(),
        )
        settle()
    }

    /** In front while the music plays. Stopped, the notification stays to start it again, but can be swiped away. */
    private fun settle() {
        if (drums.player.playing.value) {
            front()
            // Six hours is longer than anyone practises, and stops a forgotten one from draining the battery.
            awake.acquire(6 * 3_600_000L)
        } else {
            stopForeground(STOP_FOREGROUND_DETACH)
            getSystemService(NotificationManager::class.java).notify(NOTE, notification())
            awake.release()
        }
    }

    private fun front() {
        val type = if (Build.VERSION.SDK_INT >= 29) ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK else 0
        try {
            ServiceCompat.startForeground(this, NOTE, notification(), type)
        } catch (e: IllegalStateException) {
            // Not allowed from where we are. The music still plays, for as long as Android lets it.
            Log.w("Drums", "No place in front", e)
        }
    }

    private fun notification(): Notification {
        fun button(icon: Int, name: String, action: String) =
            Notification.Action.Builder(Icon.createWithResource(this, icon), name, ask(this, action)).build()
        return Notification.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_note)
            .setContentTitle(face.title)
            .setContentText("${face.bpm} bpm")
            .setLargeIcon(drums.paint.cover)
            .setColor(getColor(R.color.purple))
            .setContentIntent(openPage(this))
            .setDeleteIntent(PendingIntent.getBroadcast(this, 0, Intent(this, Dismissed::class.java), PendingIntent.FLAG_IMMUTABLE))
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setOngoing(face.playing)
            .setShowWhen(false)
            .addAction(button(R.drawable.ic_slower, "Slower", SLOWER))
            .addAction(if (face.playing) button(R.drawable.ic_stop, "Stop", STOP) else button(R.drawable.ic_play, "Play", PLAY))
            .addAction(button(R.drawable.ic_faster, "Faster", FASTER))
            .setStyle(Notification.MediaStyle().setMediaSession(session.sessionToken).setShowActionsInCompactView(0, 1, 2))
            .build()
    }

    /** Swiped away from the recent apps: that means stop. */
    override fun onTaskRemoved(rootIntent: Intent?) {
        practice.stop()
        stopSelf()
    }

    override fun onDestroy() {
        practice.stop()
        scope.cancel()
        session.release()
        awake.release()
        getSystemService(NotificationManager::class.java).cancel(NOTE)
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    /** The stopped notification was swiped away, so there is nothing left to stay for. */
    class Dismissed : android.content.BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            context.stopService(Intent(context, PlaybackService::class.java))
        }
    }

    companion object {
        const val PLAY = "play"
        const val STOP = "stop"
        const val TOGGLE = "toggle"
        const val SLOWER = "slower"
        const val FASTER = "faster"

        /** The music has started: stay with it. */
        fun start(context: Context) {
            try {
                ContextCompat.startForegroundService(context, Intent(context, PlaybackService::class.java))
            } catch (e: IllegalStateException) {
                Log.w("Drums", "Playing without a notification", e)
            }
        }

        fun ask(context: Context, action: String): PendingIntent = PendingIntent.getForegroundService(
            context,
            0,
            Intent(context, PlaybackService::class.java).setAction(action),
            PendingIntent.FLAG_IMMUTABLE,
        )

        fun openPage(context: Context): PendingIntent = PendingIntent.getActivity(
            context,
            0,
            Intent(context, MainActivity::class.java).setAction(MainActivity.OPEN_PAGE).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE,
        )
    }
}
