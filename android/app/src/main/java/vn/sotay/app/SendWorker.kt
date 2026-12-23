package vn.sotay.app

import android.content.Context
import androidx.work.*
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.TimeUnit

/** Gửi hàng đợi lên Apps Script. Mất mạng thì WorkManager tự thử lại, giãn dần. */
class SendWorker(ctx: Context, params: WorkerParameters) : Worker(ctx, params) {
    override fun doWork(): Result {
        val c = applicationContext
        val r = flush(c)
        // vừa gửi được khoản mới: hỏi lại ngay để thông báo có nút "Ghi: <nhóm đoán>" và sổ có sẵn khoản này khi mở
        if (r > 0) { Fresh.fetch(c); MainActivity.fresh() }
        return if (r < 0) Result.retry() else Result.success()
    }

    companion object {
        /** Gửi hết hàng đợi. Trả số tin đã gửi, -1 nếu có tin gửi lỗi. */
        @Synchronized fun flush(c: Context): Int {
            val url = Store.endpoint(c); val key = Store.key(c)
            if (url.isEmpty() || key.isEmpty()) return 0   // chưa cấu hình: giữ hàng đợi
            val done = mutableSetOf<String>()
            var fail = false
            for (item in Store.peekAll(c)) {
                val body = JSONObject(item.toString()).put("t", "noti").put("k", key)
                body.remove("nid")
                val code = post(url, body.toString())
                if (code in 200..399) { done += item.optString("nid"); Fresh.markSent(c, item.optString("nid")) } else { fail = true; break }
            }
            if (done.isNotEmpty()) { Store.removeIds(c, done); Store.log(c, "Đã gửi ${done.size} tin lên sổ") }
            return if (fail) -1 else done.size
        }

        private fun post(u: String, json: String): Int = try {
            val con = URL(u).openConnection() as HttpURLConnection
            con.requestMethod = "POST"
            con.instanceFollowRedirects = false   // Apps Script trả 302 sau khi đã xử lý xong: coi là thành công
            con.connectTimeout = 15000; con.readTimeout = 30000
            con.doOutput = true
            con.setRequestProperty("Content-Type", "application/json; charset=utf-8")
            con.outputStream.use { it.write(json.toByteArray(Charsets.UTF_8)) }
            val code = con.responseCode
            con.disconnect(); code
        } catch (e: Exception) { -1 }

        fun kick(c: Context) {
            val req = OneTimeWorkRequestBuilder<SendWorker>()
                .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)
                .build()
            WorkManager.getInstance(c).enqueueUniqueWork("send", ExistingWorkPolicy.APPEND_OR_REPLACE, req)
        }
    }
}
