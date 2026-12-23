import org.json.JSONArray
import vn.sotay.app.BankText
import java.io.File

fun main() {
    val a = JSONArray(File("build/mau.json").readText()); var bad = 0
    for (i in 0 until a.length()) {
        val x = a.getJSONObject(i); val p = BankText.parse(x.getString("title"), x.getString("text"))
        val got = if (p == null) "null" else "${p.amt}|${p.acct}|${p.nd}|" + BankText.mine(p.acct, "42", "31")
        if (got != x.getString("want")) { bad++; println("SAI  ${x.getString("title")} / ${x.getString("text")}\n  máy chủ: ${x.getString("want")}\n  trên máy: $got") }
    }
    println("${a.length() - bad}/${a.length()} mẫu khớp"); if (bad > 0) System.exit(1)
}
