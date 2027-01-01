package vn.sotay.app

import java.text.Normalizer

/**
 * Đọc nhanh số tiền ngay trên máy để báo khoản chi cùng lúc với app ngân hàng, không chờ máy chủ.
 * Cùng luật với parseBank / notiStatus trong apps-script/Bank.gs (sửa bên đó thì sửa cả đây). Máy chủ vẫn là bên quyết cuối.
 * Không dùng gì của Android để thử được trên máy tính (tests/banktext).
 */
object BankText {
    data class Tx(val amt: Long, val acct: String, val nd: String)

    private const val NUM = "(\\d{1,3}(?:[.,]\\d{3})+|\\d{4,})(?:[.,]\\d{1,2})?"
    private val I = RegexOption.IGNORE_CASE
    private val TITLE = Regex("^\\s*([+-])\\s*(\\d{1,3}(?:[.,]\\d{3})+|\\d+)(?:[.,]\\d{1,2})?\\s*(?:vnd|d)\\s*(?:\\n|$)", I) // cả tiêu đề là số tiền có dấu, kể cả dưới 1.000 đ
    private val SIGNED = Regex("([+-])\\s?$NUM\\s*(?:vnd|d\\b)", I)
    private val WORDED = Regex("(ghi no|tru|giam|chi|thanh toan|chuyen di|debit|ghi co|cong|tang|nhan|credit)[^\\d\\n]{0,25}$NUM", I)
    private val OUT = Regex("ghi no|tru|giam|chi|thanh toan|chuyen di|debit")
    private val ACCT = Regex("(?:tk|tai khoan|account|the|card)\\s*(?:so)?\\s*[:.]?\\s*([\\dxX*.]{4,})", I)
    private val ND = Regex("(?:^|\\s)(?:nd|noi dung|nội dung|content|desc)\\s*[:.]\\s*", I)
    private val ND_END = Regex("\\n|\\s(?:sd|so du|số dư)\\b", I)
    private val MONEY_LINE = Regex("^[+-]?\\s*[\\d.,]+\\s*(vnd|đ|d)?$", I)
    private val INFO_LINE = Regex("^(tai khoan|tài khoản|tk|so du|số dư|sd|account|balance)\\b", I)

    private fun norm(s: String) = s.replace(Regex("[\\u00a0\\u2007\\u2009\\u202f]"), " ")
        .replace(Regex("[\\u2012\\u2013\\u2014\\u2212\\ufe63\\uff0d]"), "-").replace('₫', 'đ')

    /** Bỏ dấu, chữ thường. */
    private fun un(s: String) = Normalizer.normalize(s.lowercase(), Normalizer.Form.NFD)
        .replace(Regex("[\\u0300-\\u036f]"), "").replace('đ', 'd')

    fun parse(title: String, text: String): Tx? {
        val s = norm(title + "\n" + text); val u = un(s)
        fun num(x: String) = x.replace(Regex("[.,]"), "").toLongOrNull()
        val m1 = TITLE.find(u) ?: SIGNED.find(u); val m2 = if (m1 == null) WORDED.find(u) else null
        val amt = when {
            m1 != null -> num(m1.groupValues[2])?.let { if (m1.groupValues[1] == "-") -it else it }
            m2 != null -> num(m2.groupValues[2])?.let { if (OUT.containsMatchIn(m2.groupValues[1])) -it else it }
            else -> null
        } ?: return null
        val acct = ACCT.find(u)?.groupValues?.get(1)?.replace(Regex("[^\\dxX*]"), "") ?: ""
        val m = ND.find(s)
        val nd = if (m != null) s.substring(m.range.last + 1).split(ND_END)[0].trim()
        else norm(text).split("\n").map { it.trim() }.lastOrNull { it.isNotEmpty() && !MONEY_LINE.matches(it) && !INFO_LINE.containsMatchIn(it) } ?: ""
        return Tx(amt, acct, nd.take(200))
    }

    private fun digits(s: String) = s.filter { it in '0'..'9' }
    private fun list(s: String) = s.split(Regex("[,\\s]+")).map { digits(it) }.filter { it.length >= 2 }
    private fun hit(acct: String, l: List<String>): Boolean {
        val a = digits(acct); return a.isNotEmpty() && l.any { a.endsWith(it.takeLast(4)) || it.endsWith(a.takeLast(4)) }
    }

    /** Tài khoản này có tính vào chi tiêu không (tài khoản công việc thì không). */
    fun mine(acct: String, personal: String, work: String): Boolean {
        val w = list(work); val p = list(personal)
        if (w.isNotEmpty() && hit(acct, w)) return false
        return p.isEmpty() || acct.isEmpty() || hit(acct, p)
    }
}
