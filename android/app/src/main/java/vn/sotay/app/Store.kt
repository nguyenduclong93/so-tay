package vn.sotay.app

import android.content.Context
import android.util.Base64
import org.json.JSONArray
import org.json.JSONObject

/** Cấu hình + hàng đợi gửi, lưu trong SharedPreferences (không sao lưu lên mây). */
object Store {
    private const val P = "sotay"
    const val DEFAULT_APPS = "com.vnpay.vpbankonline"
    private const val MAX_QUEUE = 500
    private const val MAX_LOG = 30

    private fun sp(c: Context) = c.getSharedPreferences(P, Context.MODE_PRIVATE)

    fun endpoint(c: Context): String = sp(c).getString("u", "") ?: ""
    fun key(c: Context): String = sp(c).getString("k", "") ?: ""
    fun webKey(c: Context): String = sp(c).getString("w", "") ?: ""
    fun apiId(c: Context): String = Regex("/s/([\\w-]+)/exec").find(endpoint(c))?.groupValues?.get(1) ?: ""
    fun apps(c: Context): Set<String> =
        (sp(c).getString("apps", DEFAULT_APPS) ?: DEFAULT_APPS).split(',', ' ', '\n').map { it.trim() }.filter { it.isNotEmpty() }.toSet()

    fun setApps(c: Context, s: String) = sp(c).edit().putString("apps", s).apply()

    /** Mã cấu hình bot gửi: base64(JSON {u: địa chỉ Apps Script, k: khoá}). Chỉ nhận địa chỉ script.google.com. */
    fun applyConfigCode(c: Context, code: String): Boolean = try {
        val j = JSONObject(String(Base64.decode(code.trim(), Base64.URL_SAFE or Base64.NO_WRAP or Base64.NO_PADDING)))
        val u = j.getString("u"); val k = j.getString("k"); val w = j.optString("w")
        if (!Regex("^https://script\\.google\\.com/macros/s/[\\w-]+/exec$").matches(u) || k.length < 20 || w.length < 20) false
        else { sp(c).edit().putString("u", u).putString("k", k).putString("w", w).apply(); true }
    } catch (e: Exception) { false }

    @Synchronized fun enqueue(c: Context, item: JSONObject) {
        val q = JSONArray(sp(c).getString("q", "[]"))
        q.put(item)
        while (q.length() > MAX_QUEUE) q.remove(0)
        sp(c).edit().putString("q", q.toString()).apply()
    }
    @Synchronized fun peekAll(c: Context): List<JSONObject> {
        val q = JSONArray(sp(c).getString("q", "[]"))
        return (0 until q.length()).map { q.getJSONObject(it) }
    }
    @Synchronized fun removeIds(c: Context, ids: Set<String>) {
        val q = JSONArray(sp(c).getString("q", "[]")); val out = JSONArray()
        for (i in 0 until q.length()) { val o = q.getJSONObject(i); if (o.optString("nid") !in ids) out.put(o) }
        sp(c).edit().putString("q", out.toString()).apply()
    }
    fun queueSize(c: Context) = JSONArray(sp(c).getString("q", "[]")).length()

    /** Nhật ký ngắn để anh xem app có chạy không. Không ghi nội dung thông báo, chỉ ghi số tiền nếu thấy. */
    @Synchronized fun log(c: Context, line: String) {
        val a = JSONArray(sp(c).getString("log", "[]"))
        a.put(java.text.SimpleDateFormat("dd/MM HH:mm", java.util.Locale.US).format(java.util.Date()) + "  " + line)
        while (a.length() > MAX_LOG) a.remove(0)
        sp(c).edit().putString("log", a.toString()).apply()
    }
    fun logs(c: Context): List<String> { val a = JSONArray(sp(c).getString("log", "[]")); return (0 until a.length()).map { a.getString(it) }.reversed() }

    // khoản ngân hàng đã nhắc rồi, khỏi nhắc lại
    @Synchronized fun wasNotified(c: Context, id: String) = (sp(c).getStringSet("nt", emptySet()) ?: emptySet()).contains(id)
    @Synchronized fun markNotified(c: Context, id: String) {
        val s = (sp(c).getStringSet("nt", emptySet()) ?: emptySet()).toMutableList(); s.add(id)
        sp(c).edit().putStringSet("nt", s.takeLast(300).toSet()).apply()
    }

    // nhắc nợ: ngày đã nhắc gần nhất của từng khoản, để quá hạn thì 3 ngày mới nhắc lại
    @Synchronized fun debtNotified(c: Context, id: String): String = JSONObject(sp(c).getString("nn", "{}") ?: "{}").optString(id)
    @Synchronized fun markDebt(c: Context, id: String, day: String) {
        val o = JSONObject(sp(c).getString("nn", "{}") ?: "{}"); o.put(id, day)
        if (o.length() > 200) o.keys().asSequence().toList().take(o.length() - 200).forEach { o.remove(it) }
        sp(c).edit().putString("nn", o.toString()).apply()
    }

    // Lọc OTP ngay trên máy: tin nào dính các từ này không bao giờ rời điện thoại
    private val OTP = Regex(
        "\\b(otp|smart\\s?otp|passcode|verification)\\b|m[aã]\\s*x[aá]c\\s*(th[uự]c|nh[aậ]n)|m[aậ]t\\s*kh[aẩ]u|kh[oô]ng\\s*(chia\\s*s[eẻ]|cung\\s*c[aấ]p)|ma xac (thuc|nhan)|mat khau",
        RegexOption.IGNORE_CASE
    )
    fun isOtp(s: String) = OTP.containsMatchIn(s)
}
