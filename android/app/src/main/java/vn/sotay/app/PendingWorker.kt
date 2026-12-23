package vn.sotay.app

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import androidx.work.*
import java.text.SimpleDateFormat
import java.util.*
import java.util.concurrent.TimeUnit

/**
 * Lần nhắc thứ hai: khoản ngân hàng quá ASK_AFTER_MIN phút mà anh vẫn chưa nhập thì báo lại.
 * (Lần báo đầu, ngay khi ngân hàng báo, nằm ở Fresh.) Không nhắc từ 23h đến 7h.
 */
class PendingWorker(ctx: Context, p: WorkerParameters) : Worker(ctx, p) {
    override fun doWork(): Result {
        val c = applicationContext
        if (Store.endpoint(c).isEmpty() || Store.webKey(c).isEmpty()) return Result.success()
        val h = Calendar.getInstance(TimeZone.getTimeZone("Asia/Ho_Chi_Minh")).get(Calendar.HOUR_OF_DAY)
        if (h < 7 || h >= 23) return Result.success()
        val j = Fresh.fetch(c) ?: return Result.retry()
        if (!j.optBoolean("ok")) return Result.success()
        val askAfter = j.optInt("askAfter", 30) * 60000L
        val rows = j.optJSONArray("rows") ?: return Result.success()
        val fmt = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US).apply { timeZone = TimeZone.getTimeZone("Asia/Ho_Chi_Minh") }
        for (i in 0 until rows.length()) {
            val r = rows.getJSONObject(i)
            val id = r.optString("id"); val amt = r.optLong("a")
            if (amt == 0L || Store.wasNotified(c, id)) continue
            val at = try { fmt.parse(r.optString("luc"))?.time ?: 0L } catch (e: Exception) { 0L }
            if (System.currentTimeMillis() - at < askAfter) continue
            Fresh.show(c, id, Fresh.keyOf(r.optString("luc"), amt), amt, r.optString("luc"), r.optString("nd"), r.optString("g"))
            Store.markNotified(c, id)
        }
        return Result.success()
    }

    companion object {
        const val CH = "pending2"
        fun openIntent(c: Context, id: String): PendingIntent = PendingIntent.getActivity(c, id.hashCode(),
            Intent(c, MainActivity::class.java).putExtra("p", id).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        fun schedule(c: Context) {
            val req = PeriodicWorkRequestBuilder<PendingWorker>(15, TimeUnit.MINUTES)
                .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()).build()
            WorkManager.getInstance(c).enqueueUniquePeriodicWork("pending", ExistingPeriodicWorkPolicy.KEEP, req)
        }
        /** Gọi khi vừa có thông báo ngân hàng: kiểm lại sau đúng 31 phút cho kịp nhắc. */
        fun checkLater(c: Context) {
            val req = OneTimeWorkRequestBuilder<PendingWorker>().setInitialDelay(31, TimeUnit.MINUTES)
                .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()).build()
            WorkManager.getInstance(c).enqueueUniqueWork("pending-once", ExistingWorkPolicy.REPLACE, req)
        }
    }
}
