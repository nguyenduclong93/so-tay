package vn.sotay.app

import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat
import androidx.core.app.RemoteInput
import org.json.JSONObject
import kotlin.concurrent.thread

/**
 * Nút trên thông báo "khoản gì anh?": Ghi theo nhóm đoán, trả lời bằng chữ/giọng (ô trả lời của thông báo),
 * hoặc Không tính. Ghi thẳng lên sổ, không cần mở app.
 */
class NotiAction : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        val id = i.getStringExtra("id") ?: return
        val money = i.getStringExtra("money") ?: ""
        val k = i.getStringExtra("k") ?: ""
        val url = Store.endpoint(c); val key = Store.webKey(c)
        if (url.isEmpty() || key.isEmpty()) return
        val body = JSONObject().put("key", key).put("id", id)
        var label: String
        val debt = i.action == ACT_DEBT_PAID || i.action == ACT_DEBT_SNOOZE
        when (i.action) {
            ACT_DEBT_PAID -> { body.put("act", "debtAct").put("op", "paid"); label = "Đã xong" }
            ACT_DEBT_SNOOZE -> { body.put("act", "debtAct").put("op", "snooze"); label = "Nhắc lại sau 3 ngày" }
            ACT_OK -> { val g = i.getStringExtra("g") ?: return; body.put("act", "resolve").put("c", g); label = g }
            ACT_SKIP -> { body.put("act", "resolve").put("skip", "x"); label = "Không tính" }
            ACT_REPLY -> {
                val text = RemoteInput.getResultsFromIntent(i)?.getCharSequence(KEY_TEXT)?.toString()?.trim().orEmpty()
                if (text.isEmpty()) return
                body.put("act", "resolveText").put("text", text); label = text
            }
            else -> return
        }
        val nm = c.getSystemService(NotificationManager::class.java)
        if (debt) {
            val nid = ("no:$id").hashCode()
            show(c, nm, id, nid, "Đang ghi…", money, null)
            val pr = goAsync()
            thread {
                try {
                    val ok = Net.post(url, body.toString())?.optBoolean("ok") == true
                    show(c, nm, id, nid, if (ok) label else "Chưa ghi được, bấm để mở sổ nợ", money, if (ok) 5000L else null, debtId = if (ok) null else id)
                } finally { pr.finish() }
            }
            return
        }
        show(c, nm, id, Fresh.nid(k), "Đang ghi…", "$money · $label", null)
        val pr = goAsync()
        thread {
            try {
                // bấm khi máy chủ chưa kịp nhận khoản này: gửi nốt rồi lấy id thật
                if (id.startsWith(Fresh.L)) body.put("id", Fresh.serverId(c, k) ?: "")
                val j = if (body.optString("id").isEmpty()) null else Net.post(url, body.toString())
                if (j?.optBoolean("ok") == true || j?.optString("err") == "done") {
                    Fresh.done(c, id, false); if (body.optString("id") != id) Fresh.done(c, body.optString("id"), false)
                    j.optJSONObject("row")?.let { Fresh.recorded(c, it) }
                    MainActivity.fresh()
                }
                if (j?.optBoolean("ok") == true) {
                    val row = j.optJSONObject("row")
                    val done = if (row != null) "Đã ghi: ${row.optString("c")}" else "Đã bỏ qua khoản này"
                    show(c, nm, id, Fresh.nid(k), done, "$money · $label", 5000L)
                } else if (j?.optString("err") == "cat") {
                    show(c, nm, id, Fresh.nid(k), "Chưa rõ nhóm, bấm để chọn", "$money · $label", null, open = true)
                } else if (j?.optString("err") == "done") {
                    show(c, nm, id, Fresh.nid(k), "Khoản này đã được ghi rồi", money, 5000L)
                } else {
                    show(c, nm, id, Fresh.nid(k), "Chưa ghi được, bấm để mở sổ", "$money · $label", null, open = true)
                }
            } finally { pr.finish() }
        }
    }

    private fun show(c: Context, nm: NotificationManager, id: String, nid: Int, title: String, text: String, timeout: Long?, open: Boolean = false, debtId: String? = null) {
        val b = NotificationCompat.Builder(c, PendingWorker.CH).setSmallIcon(R.drawable.ic_stat)
            .setContentTitle(title).setContentText(text).setOnlyAlertOnce(true).setSilent(true).setAutoCancel(true)
        if (timeout != null) b.setTimeoutAfter(timeout)
        if (open) b.setContentIntent(PendingWorker.openIntent(c, id))
        if (debtId != null) b.setContentIntent(PendingWorker.debtIntent(c, debtId))
        try { nm.notify(nid, b.build()) } catch (e: SecurityException) { }
    }

    companion object {
        const val ACT_OK = "vn.sotay.app.OK"
        const val ACT_SKIP = "vn.sotay.app.SKIP"
        const val ACT_REPLY = "vn.sotay.app.REPLY"
        const val ACT_DEBT_PAID = "vn.sotay.app.DEBT_PAID"
        const val ACT_DEBT_SNOOZE = "vn.sotay.app.DEBT_SNOOZE"
        const val KEY_TEXT = "text"
        fun intent(c: Context, action: String, id: String, money: String, g: String? = null, k: String = "", mutable: Boolean = false): PendingIntent {
            val i = Intent(c, NotiAction::class.java).setAction(action).putExtra("id", id).putExtra("money", money).putExtra("k", k)
            if (g != null) i.putExtra("g", g)
            val flags = PendingIntent.FLAG_UPDATE_CURRENT or (if (mutable) PendingIntent.FLAG_MUTABLE else PendingIntent.FLAG_IMMUTABLE)
            return PendingIntent.getBroadcast(c, (action + id).hashCode(), i, flags)
        }
    }
}
