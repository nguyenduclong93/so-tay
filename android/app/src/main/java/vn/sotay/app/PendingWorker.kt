package vn.sotay.app

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat
import androidx.core.app.RemoteInput
import androidx.work.*
import org.json.JSONObject
import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.*
import java.util.concurrent.TimeUnit

/**
 * Hỏi sổ xem có khoản ngân hàng nào quá 30 phút mà anh chưa nhập không; có thì hiện thông báo trên máy,
 * có nút Ghi theo nhóm đoán, ô trả lời ngay trên thông báo, và Không tính; bấm vào thân thông báo thì mở sổ. Không làm phiền từ 23h đến 7h.
 */
class PendingWorker(ctx: Context, p: WorkerParameters) : Worker(ctx, p) {
    override fun doWork(): Result {
        val c = applicationContext
        val url = Store.endpoint(c); val key = Store.webKey(c)
        if (url.isEmpty() || key.isEmpty()) return Result.success()
        HeoWidget.refresh(c) // mặt heo theo giờ giấc, ngày tháng
        val h = Calendar.getInstance(TimeZone.getTimeZone("Asia/Ho_Chi_Minh")).get(Calendar.HOUR_OF_DAY)
        if (h < 7 || h >= 23) return Result.success()
        val j = Net.post(url, JSONObject().put("act", "pending").put("key", key).put("no", 1).toString()) ?: return Result.retry()
        if (!j.optBoolean("ok")) return Result.success()
        val askAfter = j.optInt("askAfter", 30) * 60000L
        val rows = j.optJSONArray("rows") ?: return Result.success()
        HeoWidget.setPending(c, (0 until rows.length()).map { rows.getJSONObject(it) }
            .filter { it.optLong("a") != 0L && it.optString("st") != "khongdoc" && it.optString("st") != "treo" }.map { it.optString("id") })
        HeoWidget.refresh(c)
        val fmt = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US).apply { timeZone = TimeZone.getTimeZone("Asia/Ho_Chi_Minh") }
        for (i in 0 until rows.length()) {
            val r = rows.getJSONObject(i)
            val id = r.optString("id"); val amt = r.optLong("a")
            if (amt == 0L || Store.wasNotified(c, id)) continue
            val at = try { fmt.parse(r.optString("luc"))?.time ?: 0L } catch (e: Exception) { 0L }
            if (System.currentTimeMillis() - at < askAfter) continue
            notify(c, id, amt, r.optString("luc").let { if (it.length >= 16) it.substring(11, 16) else "" }, r.optString("nd"), r.optString("g"))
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

    private fun notify(c: Context, id: String, amt: Long, hm: String, nd: String, g: String) {
        val nm = c.getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(CH, "Khoản chưa nhập", NotificationManager.IMPORTANCE_HIGH))
        val money = (if (amt < 0) "−" else "+") + NumberFormat.getInstance(Locale("vi", "VN")).format(Math.abs(amt)) + "đ"
        val reply = NotificationCompat.Action.Builder(0, "Nói / gõ",
            NotiAction.intent(c, NotiAction.ACT_REPLY, id, money, mutable = true))
            .addRemoteInput(RemoteInput.Builder(NotiAction.KEY_TEXT).setLabel("Khoản gì? vd: cafe với khách").build())
            .setAllowGeneratedReplies(false).build()
        val b = NotificationCompat.Builder(c, CH).setSmallIcon(R.drawable.ic_stat)
            .setContentTitle("$money lúc $hm, khoản gì anh?")
            .setContentText(nd.ifBlank { "Bấm để ghi" })
            .setStyle(NotificationCompat.BigTextStyle().bigText(nd.ifBlank { "Bấm để ghi" }))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setContentIntent(openIntent(c, id)).setAutoCancel(true)
        // Nút 1: ghi luôn theo nhóm sổ đoán (học từ những lần anh đã ghi cùng nội dung)
        if (g.isNotBlank() && amt < 0) b.addAction(0, "Ghi: $g", NotiAction.intent(c, NotiAction.ACT_OK, id, money, g))
        b.addAction(reply)
        b.addAction(0, "Không tính", NotiAction.intent(c, NotiAction.ACT_SKIP, id, money))
        try { nm.notify(id.hashCode(), b.build()) } catch (e: SecurityException) { }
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
