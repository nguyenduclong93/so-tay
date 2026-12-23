package vn.sotay.app

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.util.SizeF
import android.widget.RemoteViews
import org.json.JSONObject
import java.text.NumberFormat
import java.util.*

/**
 * Widget heo đất ngoài màn hình chính: số chi sinh hoạt tháng này, hôm nay, và con heo đổi mặt theo nhịp chi.
 * Không tự gọi mạng: web trong app đưa số tóm tắt qua cầu nối mỗi khi dữ liệu đổi, PendingWorker (15 phút/lần)
 * cập nhật số khoản chờ và vẽ lại để mặt heo theo kịp giờ giấc, ngày tháng.
 */
class HeoWidget : AppWidgetProvider() {
    override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) { ids.forEach { draw(c, m, it) } }
    override fun onAppWidgetOptionsChanged(c: Context, m: AppWidgetManager, id: Int, o: Bundle) { draw(c, m, id) }

    /** Một trạng thái của heo: hình + câu nói ngắn. */
    data class Mood(val img: Int, val say: String)

    companion object {
        private const val P = "heo"
        private val VN: TimeZone = TimeZone.getTimeZone("Asia/Ho_Chi_Minh")

        /** Web gửi: {m: "yyyy-MM", cur: chi sinh hoạt đến hôm nay, avg: TB 3 tháng trước, d: "yyyy-MM-dd", today, pend, h: [id khoản treo], hide: 1 nếu ẩn số tiền, t}. */
        fun save(c: Context, json: String) {
            try { JSONObject(json) } catch (e: Exception) { return }
            c.getSharedPreferences(P, Context.MODE_PRIVATE).edit().putString("s", json).putLong("seen", System.currentTimeMillis()).apply()
            refresh(c)
        }

        /**
         * PendingWorker vừa hỏi máy chủ: cập nhật số khoản chờ (không đụng các số khác).
         * Bỏ các khoản web báo là đang treo (h), vì máy chủ cũ chưa biết khoản treo.
         */
        fun setPending(c: Context, ids: List<String>) {
            val sp = c.getSharedPreferences(P, Context.MODE_PRIVATE)
            val j = try { JSONObject(sp.getString("s", "{}")!!) } catch (e: Exception) { JSONObject() }
            val h = j.optJSONArray("h"); val held = (0 until (h?.length() ?: 0)).map { h!!.optString(it) }.toSet()
            val n = ids.count { it !in held }
            if (j.optInt("pend", -1) == n) return
            sp.edit().putString("s", j.put("pend", n).toString()).apply()
        }

        fun refresh(c: Context) {
            val m = AppWidgetManager.getInstance(c)
            m.getAppWidgetIds(ComponentName(c, HeoWidget::class.java)).forEach { draw(c, m, it) }
        }

        private fun money(v: Long) = NumberFormat.getInstance(Locale("vi", "VN")).format(Math.abs(v)) + "đ"

        /** Chọn mặt heo. Thứ tự: đêm khuya → lâu chưa mở sổ → có khoản chờ → nhịp chi so với TB 3 tháng. */
        fun mood(j: JSONObject, now: Calendar): Mood {
            val h = now.get(Calendar.HOUR_OF_DAY)
            if (h >= 23 || h < 6) return Mood(R.drawable.heo_ngu, "Khuya rồi, ngủ thôi")
            val seen = j.optLong("t", 0L)
            if (seen == 0L) return Mood(R.drawable.heo_binh, "Mở sổ để em đếm nhé")
            if (now.timeInMillis - seen > 3 * 86400000L) return Mood(R.drawable.heo_ngu, "Mấy hôm chưa mở sổ")
            val pend = j.optInt("pend", 0)
            if (pend > 0) return Mood(R.drawable.heo_hoi, if (pend == 1) "1 khoản chờ ghi" else "$pend khoản chờ ghi")
            val month = String.format(Locale.US, "%04d-%02d", now.get(Calendar.YEAR), now.get(Calendar.MONTH) + 1)
            if (j.optString("m") != month) return Mood(R.drawable.heo_vui, "Tháng mới, heo đầy bụng")
            val n = now.get(Calendar.DAY_OF_MONTH); val dim = now.getActualMaximum(Calendar.DAY_OF_MONTH)
            val avg = j.optDouble("avg", 0.0); val cur = j.optDouble("cur", 0.0)
            if (avg <= 0 || n < 3) return Mood(R.drawable.heo_binh, "Tiêu gì nói em nghe")
            val r = cur / n * dim / avg
            return when {
                r < 0.9 -> Mood(R.drawable.heo_vui, "Tháng này nhẹ tay")
                r <= 1.1 -> Mood(R.drawable.heo_binh, "Đúng nhịp mọi tháng")
                r <= 1.25 -> Mood(R.drawable.heo_lo, "Hơi nhanh tay rồi")
                else -> Mood(R.drawable.heo_hoang, "Nhanh hơn thường ${Math.round((r - 1) * 100)}%")
            }
        }

        private fun open(c: Context, mic: Boolean): PendingIntent = PendingIntent.getActivity(c, if (mic) 71 else 70,
            Intent(c, MainActivity::class.java).putExtra("mic", mic).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_NEW_TASK),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)

        private fun build(c: Context, layout: Int, j: JSONObject, now: Calendar): RemoteViews {
            val v = RemoteViews(c.packageName, layout)
            val md = mood(j, now)
            val month = String.format(Locale.US, "%04d-%02d", now.get(Calendar.YEAR), now.get(Calendar.MONTH) + 1)
            val day = String.format(Locale.US, "%s-%02d", month, now.get(Calendar.DAY_OF_MONTH))
            val cur = if (j.optString("m") == month) j.optLong("cur") else 0L
            val today = if (j.optString("d") == day) j.optLong("today") else 0L
            v.setImageViewResource(R.id.w_heo, md.img)
            v.setTextViewText(R.id.w_say, md.say)
            val hide = j.optInt("hide", 0) == 1 // anh tắt "Hiện số tiền trên widget" trong Cài đặt
            v.setTextViewText(R.id.w_amt, if (!j.has("m")) "–" else if (hide) "••••••" else money(cur))
            v.setTextViewText(R.id.w_lab, "Chi sinh hoạt tháng ${now.get(Calendar.MONTH) + 1}")
            v.setTextViewText(R.id.w_sub, if (hide) "Chạm để mở sổ" else if (today > 0) "Hôm nay ${money(today)}" else "Hôm nay chưa chi")
            v.setOnClickPendingIntent(R.id.w_root, open(c, false))
            v.setOnClickPendingIntent(R.id.w_mic, open(c, true))
            return v
        }

        private fun draw(c: Context, m: AppWidgetManager, id: Int) {
            val j = try { JSONObject(c.getSharedPreferences(P, Context.MODE_PRIVATE).getString("s", "{}")!!) } catch (e: Exception) { JSONObject() }
            val now = Calendar.getInstance(VN)
            val views = if (Build.VERSION.SDK_INT >= 31) {
                // Android 12+: launcher tự chọn bố cục theo cỡ ô anh kéo
                RemoteViews(mapOf(
                    SizeF(100f, 100f) to build(c, R.layout.widget_heo_small, j, now),
                    SizeF(220f, 100f) to build(c, R.layout.widget_heo, j, now)))
            } else {
                val w = m.getAppWidgetOptions(id).getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 250)
                build(c, if (w < 200) R.layout.widget_heo_small else R.layout.widget_heo, j, now)
            }
            m.updateAppWidget(id, views)
        }
    }
}
