package com.layogtima.drums.phone

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.view.View
import android.widget.RemoteViews
import com.layogtima.drums.DrumsApp
import com.layogtima.drums.R
import com.layogtima.drums.store.Saved
import com.layogtima.drums.store.savedStore
import com.layogtima.drums.store.streak
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch

/** On the home screen: what was on the stand, how many days running, and a button that plays it. */
class Widget : AppWidgetProvider() {
    data class Face(val title: String, val streak: Int) {
        constructor(saved: Saved) : this(saved.title, streak(saved.log))
    }

    /** New on the home screen, and a few times a day after that: a streak can end while nobody is looking. */
    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        val drums = context.applicationContext as DrumsApp
        val done = goAsync()
        drums.scope.launch {
            try {
                show(drums, Face(drums.savedStore.data.first()))
            } finally {
                done.finish()
            }
        }
    }

    companion object {
        fun show(context: Context, face: Face) {
            val manager = AppWidgetManager.getInstance(context) ?: return
            val me = ComponentName(context, Widget::class.java)
            if (manager.getAppWidgetIds(me).isEmpty()) return
            val views = RemoteViews(context.packageName, R.layout.widget).apply {
                setTextViewText(R.id.title, face.title.ifEmpty { "Hit things. On time." })
                setTextViewText(R.id.streak, if (face.streak == 1) "1 day running" else "${face.streak} days running")
                setViewVisibility(R.id.streak, if (face.streak > 0) View.VISIBLE else View.GONE)
                setOnClickPendingIntent(R.id.widget, PlaybackService.openPage(context))
                setOnClickPendingIntent(R.id.play, PlaybackService.ask(context, PlaybackService.TOGGLE))
            }
            manager.updateAppWidget(me, views)
        }
    }
}
