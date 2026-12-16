package vn.sotay.app

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.content.FileProvider
import androidx.work.*
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.TimeUnit

/**
 * Tự cập nhật: đọc apk/version.json trên repo, có bản mới thì báo; anh bấm thì tải về,
 * kiểm SHA-256 khớp với version.json rồi mới mở trình cài đặt. Android còn tự chặn nếu khác khoá ký.
 */
object Updater {
    private val BASE: String = BuildConfig.UPDATE_BASE  // repo nguồn lúc build, xem build.gradle.kts
    private const val CH = "update"

    data class Info(val code: Int, val name: String, val sha: String, val notes: String)

    fun fetch(): Info? = try {
        val con = URL(BASE + "version.json?t=" + System.currentTimeMillis()).openConnection() as HttpURLConnection
        con.connectTimeout = 10000; con.readTimeout = 15000
        val j = JSONObject(con.inputStream.bufferedReader().readText()); con.disconnect()
        Info(j.getInt("versionCode"), j.optString("versionName"), j.getString("sha256").lowercase(), j.optString("notes"))
    } catch (e: Exception) { null }

    fun current(c: Context): Int =
        if (Build.VERSION.SDK_INT >= 28) c.packageManager.getPackageInfo(c.packageName, 0).longVersionCode.toInt()
        else @Suppress("DEPRECATION") c.packageManager.getPackageInfo(c.packageName, 0).versionCode

    /** Tải APK về bộ nhớ đệm, trả về file nếu SHA-256 khớp. Chạy ngoài luồng giao diện. */
    fun download(c: Context, info: Info): File? {
        val dir = File(c.cacheDir, "update").apply { mkdirs() }
        dir.listFiles()?.forEach { it.delete() }
        val f = File(dir, "sotay-${info.code}.apk")
        return try {
            val con = URL(BASE + "sotay.apk?t=" + info.code).openConnection() as HttpURLConnection
            con.connectTimeout = 15000; con.readTimeout = 60000
            val md = MessageDigest.getInstance("SHA-256")
            con.inputStream.use { inp -> f.outputStream().use { out ->
                val buf = ByteArray(16384)
                while (true) { val n = inp.read(buf); if (n < 0) break; md.update(buf, 0, n); out.write(buf, 0, n) }
            } }
            con.disconnect()
            val got = md.digest().joinToString("") { "%02x".format(it) }
            if (got == info.sha) f else { f.delete(); null }
        } catch (e: Exception) { f.delete(); null }
    }

    fun install(c: Context, f: File) {
        val uri = FileProvider.getUriForFile(c, "vn.sotay.app.files", f)
        c.startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    fun schedule(c: Context) {
        val req = PeriodicWorkRequestBuilder<CheckWorker>(1, TimeUnit.DAYS)
            .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()).build()
        WorkManager.getInstance(c).enqueueUniquePeriodicWork("update", ExistingPeriodicWorkPolicy.KEEP, req)
    }

    fun notifyNew(c: Context, info: Info) {
        val nm = c.getSystemService(NotificationManager::class.java)
        if (Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(NotificationChannel(CH, "Cập nhật", NotificationManager.IMPORTANCE_DEFAULT))
        val pi = PendingIntent.getActivity(c, 1, Intent(c, MainActivity::class.java).putExtra("update", true),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val n = NotificationCompat.Builder(c, CH).setSmallIcon(R.drawable.ic_stat)
            .setContentTitle("Sổ tay có bản mới ${info.name}").setContentText(info.notes.ifBlank { "Bấm để cập nhật" })
            .setContentIntent(pi).setAutoCancel(true).build()
        try { nm.notify(7, n) } catch (e: SecurityException) { }
    }

    class CheckWorker(ctx: Context, p: WorkerParameters) : Worker(ctx, p) {
        override fun doWork(): Result {
            val i = fetch() ?: return Result.success()
            if (i.code > current(applicationContext)) notifyNew(applicationContext, i)
            return Result.success()
        }
    }
}
