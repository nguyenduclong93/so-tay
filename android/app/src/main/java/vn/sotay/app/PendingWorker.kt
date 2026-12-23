package vn.sotay.app

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat
import androidx.work.*
import java.text.NumberFormat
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
        HeoWidget.refresh(c) // mặt heo theo giờ giấc, ngày tháng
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
        // Nhắc nợ: khoản có hạn, đến ngày nhắc (hạn hoặc ngày hoãn) thì nhắc từ 9h; chưa xong thì cứ 3 ngày nhắc lại
        val today = j.optString("today"); val no = j.optJSONArray("no")
        if (no != null && h >= 9 && today.length == 10) for (i in 0 until no.length()) {
            val d = no.getJSONObject(i); val id = d.optString("id"); val nx = d.optString("nx")
            if (id.isEmpty() || nx.isEmpty() || nx > today) continue
            val last = Store.debtNotified(c, id)
            if (last.isNotEmpty() && daysBetween(last, today) < 3) continue
            notifyDebt(c, id, d.optString("k"), d.optString("t"), d.optLong("a"), daysBetween(d.optString("h"), today))
            Store.markDebt(c, id, today)
        }
        return Result.success()
    }

    private fun daysBetween(a: String, b: String): Int = try {
        val f = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply { timeZone = TimeZone.getTimeZone("UTC") }
        ((f.parse(b)!!.time - f.parse(a)!!.time) / 86400000L).toInt()
    } catch (e: Exception) { 99 }

    private fun notifyDebt(c: Context, id: String, k: String, t: String, amt: Long, late: Int) {
        val nm = c.getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(CH_NO, "Nhắc nợ", NotificationManager.IMPORTANCE_HIGH))
        val money = NumberFormat.getInstance(Locale("vi", "VN")).format(amt) + "đ"
        val cho = k != "no"
        val title = if (cho) "$t còn nợ anh $money" else "Anh còn nợ $t $money"
        val text = if (late > 0) "Quá hạn $late ngày" else "Đến hạn hôm nay"
        val b = NotificationCompat.Builder(c, CH_NO).setSmallIcon(R.drawable.ic_stat)
            .setContentTitle(title).setContentText(text)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setContentIntent(debtIntent(c, id)).setAutoCancel(true)
            .addAction(0, if (cho) "Đã nhận đủ" else "Đã trả đủ", NotiAction.intent(c, NotiAction.ACT_DEBT_PAID, id, money))
            .addAction(0, "Nhắc sau 3 ngày", NotiAction.intent(c, NotiAction.ACT_DEBT_SNOOZE, id, money))
        try { nm.notify(("no:" + id).hashCode(), b.build()) } catch (e: SecurityException) { }
    }

    companion object {
        const val CH = "pending2"
        const val CH_NO = "no1"
        fun debtIntent(c: Context, id: String): PendingIntent = PendingIntent.getActivity(c, ("no:" + id).hashCode(),
            Intent(c, MainActivity::class.java).putExtra("d", id).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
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
