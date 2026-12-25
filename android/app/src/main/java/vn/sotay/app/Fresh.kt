package vn.sotay.app

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.os.Bundle
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.RemoteInput
import org.json.JSONArray
import org.json.JSONObject
import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.*

/**
 * Khoản chi vừa có: báo ngay khi app ngân hàng báo và đưa thẳng vào sổ khi mở app, không chờ máy chủ.
 *
 * Mỗi khoản nhận ra nhau giữa máy và máy chủ bằng khoá "giờ|số tiền" (cả hai cùng lấy giờ của thông báo ngân hàng).
 * Khoản máy chủ chưa xác nhận mang id tạm "L:<khoá>". Máy chủ xác nhận xong thì thông báo đổi sang id thật, khoản tạm bỏ đi.
 * "rows" là danh sách khoản chờ lần cuối máy chủ trả về, web dùng luôn khi mở app.
 */
object Fresh {
    const val L = "L:"
    private const val EX = "stKey"
    private val VN: TimeZone = TimeZone.getTimeZone("Asia/Ho_Chi_Minh")
    private fun sp(c: Context) = c.getSharedPreferences("fresh", Context.MODE_PRIVATE)
    private fun arr(c: Context, k: String) = try { JSONArray(sp(c).getString(k, "[]")) } catch (e: Exception) { JSONArray() }
    private fun list(a: JSONArray) = (0 until a.length()).mapNotNull { a.optJSONObject(it) }
    private fun put(c: Context, k: String, l: List<JSONObject>) = sp(c).edit().putString(k, JSONArray(l).toString()).apply()

    fun keyOf(luc: String, a: Long) = luc.take(19) + "|" + a
    private fun keyOf(r: JSONObject) = keyOf(r.optString("luc"), r.optLong("a"))
    /** Mỗi khoản một thông báo: báo ngay, nhắc lại, kết quả ghi đều thay nhau tại chỗ. */
    fun nid(k: String) = ("k:$k").hashCode()

    /** Số tài khoản cá nhân / công việc, web đưa sang sau mỗi lần đồng bộ. */
    private fun mine(c: Context, acct: String): Boolean? {
        val s = sp(c); if (!s.contains("personal")) return null
        return BankText.mine(acct, s.getString("personal", "") ?: "", s.getString("work", "") ?: "")
    }

    /** BankListener vừa nhận một thông báo. Chưa biết số tài khoản nào là cá nhân thì chờ máy chủ xác nhận rồi mới báo. */
    @Synchronized fun add(c: Context, nid: String, title: String, text: String, ts: Long) {
        val p = BankText.parse(title, text) ?: return
        if (p.amt >= 0) return // chỉ quản lý chi
        val ok = mine(c, p.acct)
        if (ok == false) return
        // cùng nội dung trong 10 phút là thông báo lặp (máy chủ cũng bỏ như vậy)
        val sig = (title + "\n" + text).hashCode(); val now = System.currentTimeMillis()
        val seen = list(arr(c, "seen")).filter { now - it.optLong("t") < 600000L }
        if (seen.any { it.optInt("s") == sig }) return
        put(c, "seen", seen + JSONObject().put("s", sig).put("t", now))
        val luc = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US).apply { timeZone = VN }.format(Date(ts))
        val k = keyOf(luc, p.amt)
        val l = list(arr(c, "new")).filter { now - it.optLong("at") < 7 * 86400000L }
        if (l.any { it.optString("k") == k }) return
        put(c, "new", (l + JSONObject().put("k", k).put("nid", nid).put("luc", luc).put("a", p.amt).put("nd", p.nd)
            .put("at", now).put("sent", 0L).put("ok", ok == true)).takeLast(100))
        if (ok == true) { show(c, L + k, k, p.amt, luc, p.nd, ""); widget(c); MainActivity.fresh() }
    }

    @Synchronized fun markSent(c: Context, nid: String) {
        val l = list(arr(c, "new")); val x = l.firstOrNull { it.optString("nid") == nid } ?: return
        x.put("sent", System.currentTimeMillis()); put(c, "new", l)
    }

    /** Hỏi máy chủ danh sách khoản chờ rồi khớp lại với máy. Trả null khi không hỏi được. */
    fun fetch(c: Context): JSONObject? {
        val url = Store.endpoint(c); val key = Store.webKey(c)
        if (url.isEmpty() || key.isEmpty()) return null
        val t0 = System.currentTimeMillis()
        val j = Net.post(url, JSONObject().put("act", "pending").put("key", key).put("no", 1).toString()) ?: return null
        if (j.optBoolean("ok")) j.optJSONArray("rows")?.let { reconcile(c, it, t0) }
        return j
    }

    /** rows: khoản chờ theo máy chủ (không gồm khoản treo), t0: lúc bắt đầu hỏi. */
    @Synchronized fun reconcile(c: Context, rows: JSONArray, t0: Long) {
        if (t0 < sp(c).getLong("t", 0L)) return // trên máy đã có bản mới hơn
        val byKey = list(rows).filter { it.optLong("a") != 0L }.associateBy { keyOf(it) }
        val nm = c.getSystemService(NotificationManager::class.java)
        val active = nm.activeNotifications.mapNotNull { n -> n.notification.extras.getString(EX)?.let { it to n.id } }.toMap()
        val keep = mutableListOf<JSONObject>()
        for (x in list(arr(c, "new"))) {
            val k = x.optString("k"); val r = byKey[k]; val sent = x.optLong("sent")
            if (r != null) {
                // máy chủ đã nhận: thông báo còn đó thì thêm nút "Ghi: <nhóm đoán>"; anh vuốt bỏ rồi thì thôi
                if (!x.optBoolean("ok") || k in active)
                    show(c, r.optString("id"), k, r.optLong("a"), r.optString("luc"), r.optString("nd"), r.optString("g"), again = x.optBoolean("ok"))
            } else if (sent == 0L || sent > t0) keep += x // chưa tới máy chủ
        }
        put(c, "new", keep)
        sp(c).edit().putString("rows", rows.toString()).putLong("t", t0).apply()
        // khoản đã ghi ở chỗ khác (nói trong app, sửa trên máy tính): dọn thông báo
        val left = byKey.keys + keep.map { it.optString("k") }
        active.forEach { (k, id) -> if (k !in left) nm.cancel(id) }
        widget(c)
    }

    /** Vừa ghi từ nút trên thông báo: giữ dòng máy chủ trả về để mở sổ là thấy đã ghi, tới khi web đồng bộ xong. */
    @Synchronized fun recorded(c: Context, row: JSONObject) =
        put(c, "wrote", (list(arr(c, "wrote")) + JSONObject().put("row", row).put("at", System.currentTimeMillis())).takeLast(50))

    /** Khoản đã xử lý xong (ghi, không tính, treo), từ thông báo hoặc từ web. */
    @Synchronized fun done(c: Context, id: String, clear: Boolean) {
        val rows = list(arr(c, "rows"))
        val k = if (id.startsWith(L)) id.substring(L.length) else rows.firstOrNull { it.optString("id") == id }?.let { keyOf(it) }
        put(c, "rows", rows.filter { it.optString("id") != id && keyOf(it) != k })
        put(c, "wrote", list(arr(c, "wrote")).filter { it.optJSONObject("row")?.optString("id") != id })
        if (k != null) put(c, "new", list(arr(c, "new")).filter { it.optString("k") != k })
        sp(c).edit().putLong("t", System.currentTimeMillis()).apply()
        if (clear && k != null) c.getSystemService(NotificationManager::class.java).cancel(nid(k))
        widget(c)
    }

    /** Web hỏi lúc mở app: khoản chờ đã biết + khoản vừa có mà máy chủ chưa kịp nhận. */
    @Synchronized fun forWeb(c: Context): String = JSONObject().put("t", sp(c).getLong("t", 0L)).put("rows", arr(c, "rows"))
        .put("fresh", JSONArray(list(arr(c, "new")).filter { it.optBoolean("ok") }))
        .put("wrote", JSONArray(list(arr(c, "wrote")).mapNotNull { it.optJSONObject("row") }))
        .put("noti", NotificationManagerCompat.from(c).areNotificationsEnabled()).toString()

    /** Web vừa đồng bộ xong: {t, rows, personal, work}. */
    fun fromWeb(c: Context, json: String) {
        try {
            val j = JSONObject(json)
            sp(c).edit().putString("personal", j.optString("personal")).putString("work", j.optString("work")).apply()
            val t0 = j.getLong("t")
            synchronized(this) { put(c, "wrote", list(arr(c, "wrote")).filter { it.optLong("at") >= t0 }) } // web đã có các dòng ghi trước lúc hỏi
            reconcile(c, j.getJSONArray("rows"), t0)
        } catch (e: Exception) { Store.log(c, "Lỗi nhận dữ liệu từ sổ: ${e.javaClass.simpleName}") }
    }

    /** id thật trên máy chủ của khoản tạm; gửi nốt hàng đợi trước nếu cần. null = không tìm thấy hoặc mất mạng. */
    fun serverId(c: Context, k: String): String? {
        SendWorker.flush(c)
        val rows = fetch(c)?.optJSONArray("rows") ?: return null
        return list(rows).firstOrNull { keyOf(it) == k }?.optString("id")
    }

    /** Heo đất ngoài màn hình chính đếm đúng số khoản chờ, kể cả khoản vừa có. */
    private fun widget(c: Context) {
        HeoWidget.setPending(c, list(arr(c, "rows")).filter { it.optLong("a") != 0L && it.optString("st") != "khongdoc" && it.optString("st") != "treo" }.map { it.optString("id") } +
            list(arr(c, "new")).filter { it.optBoolean("ok") }.map { L + it.optString("k") })
        HeoWidget.refresh(c)
    }

    fun show(c: Context, id: String, k: String, amt: Long, luc: String, nd: String, g: String, again: Boolean = false) {
        val nm = c.getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(PendingWorker.CH, "Khoản chưa nhập", NotificationManager.IMPORTANCE_HIGH))
        val money = (if (amt < 0) "−" else "+") + NumberFormat.getInstance(Locale("vi", "VN")).format(Math.abs(amt)) + "đ"
        val hm = if (luc.length >= 16) luc.substring(11, 16) else ""
        val reply = NotificationCompat.Action.Builder(0, "Nói / gõ",
            NotiAction.intent(c, NotiAction.ACT_REPLY, id, money, k = k, mutable = true))
            .addRemoteInput(RemoteInput.Builder(NotiAction.KEY_TEXT).setLabel("Khoản gì? vd: cafe với khách").build())
            .setAllowGeneratedReplies(false).build()
        val b = NotificationCompat.Builder(c, PendingWorker.CH).setSmallIcon(R.drawable.ic_stat)
            .setContentTitle("$money lúc $hm, khoản gì anh?")
            .setContentText(nd.ifBlank { "Bấm để ghi" })
            .setStyle(NotificationCompat.BigTextStyle().bigText(nd.ifBlank { "Bấm để ghi" }))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(Notification.CATEGORY_STATUS)
            .addExtras(Bundle().apply { putString(EX, k) })
            .setOnlyAlertOnce(again)
            .setContentIntent(PendingWorker.openIntent(c, id)).setAutoCancel(true)
        // đêm khuya vẫn hiện nhưng không kêu, không rung
        val h = Calendar.getInstance(VN).get(Calendar.HOUR_OF_DAY)
        if (h < 7 || h >= 23) b.setSilent(true)
        // Nút 1: ghi luôn theo nhóm sổ đoán (học từ những lần anh đã ghi cùng nội dung)
        if (g.isNotBlank() && amt < 0) b.addAction(0, "Ghi: $g", NotiAction.intent(c, NotiAction.ACT_OK, id, money, g, k))
        b.addAction(reply)
        b.addAction(0, "Không tính", NotiAction.intent(c, NotiAction.ACT_SKIP, id, money, k = k))
        try { nm.notify(nid(k), b.build()) } catch (e: SecurityException) { }
    }
}
