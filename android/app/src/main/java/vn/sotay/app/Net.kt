package vn.sotay.app

import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

/** Gọi Apps Script; Apps Script trả 302 sang trang kết quả nên đi theo để đọc JSON. */
object Net {
    fun post(u: String, json: String): JSONObject? = try {
        var con = URL(u).openConnection() as HttpURLConnection
        con.requestMethod = "POST"; con.doOutput = true; con.instanceFollowRedirects = false
        con.connectTimeout = 15000; con.readTimeout = 30000
        con.setRequestProperty("Content-Type", "text/plain; charset=utf-8")
        con.outputStream.use { it.write(json.toByteArray(Charsets.UTF_8)) }
        if (con.responseCode in 301..303) {
            val loc = con.getHeaderField("Location"); con.disconnect()
            con = URL(loc).openConnection() as HttpURLConnection
            con.connectTimeout = 15000; con.readTimeout = 30000
        }
        val t = con.inputStream.bufferedReader().readText(); con.disconnect(); JSONObject(t)
    } catch (e: Exception) { null }
}
