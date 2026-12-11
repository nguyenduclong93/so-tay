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
        val url = Store.endpoint(c); val key = Store.key(c)
        if (url.isEmpty() || key.isEmpty()) return Result.success()   // chưa cấu hình: giữ hàng đợi
        val done = mutableSetOf<String>()
        var fail = false
        for (item in Store.peekAll(c)) {
            val body = JSONObject(item.toString()).put("t", "noti").put("k", key)
            body.remove("nid")
            val code = post(url, body.toString())
            if (code in 200..399) done += item.optString("nid") else { fail = true; break }
        }
        if (done.isNotEmpty()) { Store.removeIds(c, done); Store.log(c, "Đã gửi ${done.size} tin lên sổ") }
        return if (fail) Result.retry() else Result.success()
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

    companion object {
        fun kick(c: Context) {
            val req = OneTimeWorkRequestBuilder<SendWorker>()
                .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)
                .build()
            WorkManager.getInstance(c).enqueueUniqueWork("send", ExistingWorkPolicy.APPEND_OR_REPLACE, req)
        }
    }
}
