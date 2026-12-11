package vn.sotay.app

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat
import androidx.work.*
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.*
import java.util.concurrent.TimeUnit

/**
 * Hỏi sổ xem có khoản ngân hàng nào quá 30 phút mà anh chưa nhập không; có thì hiện thông báo trên máy,
 * bấm vào là mở thẳng ô nhập cho khoản đó. Không làm phiền từ 23h đến 7h.
 */
class PendingWorker(ctx: Context, p: WorkerParameters) : Worker(ctx, p) {
    override fun doWork(): Result {
        val c = applicationContext
        val url = Store.endpoint(c); val key = Store.webKey(c)
        if (url.isEmpty() || key.isEmpty()) return Result.success()
        val h = Calendar.getInstance(TimeZone.getTimeZone("Asia/Ho_Chi_Minh")).get(Calendar.HOUR_OF_DAY)
        if (h < 7 || h >= 23) return Result.success()
        val j = post(url, JSONObject().put("act", "pending").put("key", key).toString()) ?: return Result.retry()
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
            notify(c, id, amt, r.optString("luc").let { if (it.length >= 16) it.substring(11, 16) else "" }, r.optString("nd"))
            Store.markNotified(c, id)
        }
        return Result.success()
    }

    private fun notify(c: Context, id: String, amt: Long, hm: String, nd: String) {
        val nm = c.getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(CH, "Khoản chưa nhập", NotificationManager.IMPORTANCE_DEFAULT))
        val money = (if (amt < 0) "−" else "+") + NumberFormat.getInstance(Locale("vi", "VN")).format(Math.abs(amt)) + "đ"
        val pi = PendingIntent.getActivity(c, id.hashCode(), Intent(c, MainActivity::class.java).putExtra("p", id).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val n = NotificationCompat.Builder(c, CH).setSmallIcon(R.drawable.ic_stat)
            .setContentTitle("$money lúc $hm, khoản gì anh?")
            .setContentText(nd.ifBlank { "Bấm để ghi" })
            .setContentIntent(pi).setAutoCancel(true).build()
        try { nm.notify(id.hashCode(), n) } catch (e: SecurityException) { }
    }

    private fun post(u: String, json: String): JSONObject? = try {
        // Apps Script trả 302 sang trang kết quả: đi theo để đọc JSON
        var con = URL(u).openConnection() as HttpURLConnection
        con.requestMethod = "POST"; con.doOutput = true; con.instanceFollowRedirects = false
        con.connectTimeout = 15000; con.readTimeout = 30000
        con.setRequestProperty("Content-Type", "text/plain; charset=utf-8")
        con.outputStream.use { it.write(json.toByteArray(Charsets.UTF_8)) }
        if (con.responseCode in 301..303) {
            val loc = con.getHeaderField("Location"); con.disconnect()
            con = URL(loc).openConnection() as HttpURLConnection
            con.connectTimeout = 15000; con.readTimeout = 30000
        }
        val t = con.inputStream.bufferedReader().readText(); con.disconnect(); JSONObject(t)
    } catch (e: Exception) { null }

    companion object {
        private const val CH = "pending"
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
