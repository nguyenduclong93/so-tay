package vn.sotay.app

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import org.json.JSONObject

/**
 * Android chỉ đánh thức dịch vụ này khi có thông báo mới; không chạy nền liên tục.
 * Chỉ xử lý thông báo của các app ngân hàng trong danh sách, bỏ OTP, xếp hàng rồi giao cho SendWorker gửi.
 */
class BankListener : NotificationListenerService() {
    override fun onNotificationPosted(sbn: StatusBarNotification) {
        try {
            val pkg = sbn.packageName ?: return
            if (pkg !in Store.apps(this)) return
            val n = sbn.notification ?: return
            if (n.flags and Notification.FLAG_GROUP_SUMMARY != 0) return   // bỏ tin gộp nhóm, tránh trùng
            val ex = n.extras
            val title = ex.getCharSequence(Notification.EXTRA_TITLE)?.toString() ?: ""
            val big = ex.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString()
            // VPBank NEO để số tiền ở tiêu đề; một số máy gộp thông báo nên lấy thêm tiêu đề lớn và các dòng phụ
            val titleBig = ex.getCharSequence(Notification.EXTRA_TITLE_BIG)?.toString() ?: ""
            val lines = ex.getCharSequenceArray(Notification.EXTRA_TEXT_LINES)?.joinToString("\n") ?: ""
            val sub = ex.getCharSequence(Notification.EXTRA_SUB_TEXT)?.toString() ?: ""
            val text = listOf(if (titleBig.isNotBlank() && titleBig != title) titleBig else "",
                big ?: ex.getCharSequence(Notification.EXTRA_TEXT)?.toString() ?: "", lines, sub)
                .filter { it.isNotBlank() }.distinct().joinToString("\n")
            if (title.isBlank() && text.isBlank()) return
            if (Store.isOtp("$title $text")) { Store.log(this, "Bỏ 1 tin OTP (không gửi)"); return }
            val nid = "${pkg}:${sbn.postTime}:${(title + text).hashCode()}"
            Store.enqueue(this, JSONObject().put("nid", nid).put("app", pkg).put("title", title).put("text", text).put("ts", sbn.postTime))
            Store.log(this, "Nhận 1 thông báo " + (Regex("[+-]\\s?[\\d.,]{4,}\\s*(VND|đ)", RegexOption.IGNORE_CASE).find(text)?.value ?: ""))
            Fresh.add(this, nid, title, text, sbn.postTime)   // báo ngay trên máy, không chờ máy chủ
            SendWorker.kick(this)
            PendingWorker.checkLater(this)
        } catch (e: Exception) {
            Store.log(this, "Lỗi đọc thông báo: ${e.javaClass.simpleName}")
        }
    }

    override fun onListenerConnected() { SendWorker.kick(this) }
}
