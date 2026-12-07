package com.spocoi.app

import android.Manifest
import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import java.util.Calendar

/**
 * One calm reminder a day, set on the phone itself: nothing is sent from a
 * server and the server never learns the hour. The lines never say "you
 * haven't checked in", because the phone cannot know that.
 */
object Reminder {
    private const val CHANNEL = "daily-reminder"
    private const val NOTIFICATION_ID = 1

    fun canNotify(context: Context): Boolean =
        Build.VERSION.SDK_INT < 33 ||
            context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED

    private fun alarmIntent(context: Context): PendingIntent =
        PendingIntent.getBroadcast(
            context,
            0,
            Intent(context, ReminderReceiver::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )

    /** Sets the next reminder, today if the hour is still ahead, otherwise tomorrow. */
    fun schedule(context: Context) {
        Settings.load(context)
        val alarms = context.getSystemService(AlarmManager::class.java) ?: return
        if (!Settings.reminderOn) {
            alarms.cancel(alarmIntent(context))
            return
        }
        val next = Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, Settings.reminderHour)
            set(Calendar.MINUTE, Settings.reminderMinute)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
            if (timeInMillis <= System.currentTimeMillis()) add(Calendar.DAY_OF_YEAR, 1)
        }
        // Not an exact alarm: a few minutes either way is fine, and it needs no extra permission.
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.timeInMillis, alarmIntent(context))
    }

    fun cancel(context: Context) {
        context.getSystemService(AlarmManager::class.java)?.cancel(alarmIntent(context))
        context.getSystemService(NotificationManager::class.java)?.cancel(NOTIFICATION_ID)
    }

    fun show(context: Context) {
        if (!canNotify(context)) return
        val manager = context.getSystemService(NotificationManager::class.java) ?: return
        val texts = Settings.localized(context)
        // No badge on the icon: a red count reads as something owed.
        val channel = NotificationChannel(CHANNEL, texts.getString(R.string.reminder_channel), NotificationManager.IMPORTANCE_DEFAULT)
        channel.setShowBadge(false)
        manager.createNotificationChannel(channel)

        val open = PendingIntent.getActivity(
            context,
            0,
            Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val line = texts.resources.getStringArray(R.array.reminder_lines).random()
        val notification = Notification.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_moon)
            .setColor(0xFFFFC700.toInt())
            .setContentTitle("spocoi")
            .setContentText(line)
            .setStyle(Notification.BigTextStyle().bigText(line))
            .setContentIntent(open)
            .setAutoCancel(true)
            .build()
        manager.notify(NOTIFICATION_ID, notification)
    }
}

/**
 * Runs at the chosen hour, and after the phone restarts or the app is updated
 * (alarms survive neither). In those two cases it only sets the next reminder.
 */
class ReminderReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        Settings.load(context)
        val rescheduleOnly = intent.action == Intent.ACTION_BOOT_COMPLETED ||
            intent.action == Intent.ACTION_MY_PACKAGE_REPLACED
        if (!rescheduleOnly && Settings.reminderOn) Reminder.show(context)
        Reminder.schedule(context)
    }
}
