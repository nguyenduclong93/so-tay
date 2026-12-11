package vn.sotay.app

import android.Manifest
import android.app.Activity
import android.content.ClipboardManager
import android.content.ComponentName
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.widget.*
import androidx.core.app.NotificationManagerCompat
import org.json.JSONObject

/** Một màn hình duy nhất: trạng thái, các bước cài, nhật ký ngắn. Giao diện bằng code để app thật nhẹ. */
class MainActivity : Activity() {
    private lateinit var box: LinearLayout
    private val green = Color.parseColor("#1A7F5A")

    override fun onCreate(s: Bundle?) {
        super.onCreate(s)
        box = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(18), dp(28), dp(18), dp(28)) }
        setContentView(ScrollView(this).apply { addView(box) })
        Updater.schedule(this)
        if (Build.VERSION.SDK_INT >= 33) requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)
        if (intent?.getBooleanExtra("update", false) == true) checkUpdate(true)
    }

    override fun onResume() { super.onResume(); render() }

    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()
    private fun text(t: String, size: Float = 15f, bold: Boolean = false, color: Int = Color.parseColor("#1D2327")) =
        TextView(this).apply { this.text = t; textSize = size; setTextColor(color); if (bold) setTypeface(null, Typeface.BOLD); setPadding(0, dp(4), 0, dp(4)) }
    private fun button(t: String, primary: Boolean = false, f: () -> Unit) = Button(this).apply {
        this.text = t; isAllCaps = false; setOnClickListener { f() }
        if (primary) { setBackgroundColor(green); setTextColor(Color.WHITE) }
    }
    private fun step(ok: Boolean, title: String, hint: String, action: String?, f: (() -> Unit)?) {
        box.addView(text((if (ok) "✓ " else "○ ") + title, 16f, true, if (ok) green else Color.parseColor("#C23B2A")))
        if (!ok) { box.addView(text(hint, 14f, color = Color.GRAY)); if (action != null && f != null) box.addView(button(action, true, f)) }
    }

    private fun listenerOn(): Boolean = NotificationManagerCompat.getEnabledListenerPackages(this).contains(packageName)
    private fun batteryOk(): Boolean = getSystemService(PowerManager::class.java).isIgnoringBatteryOptimizations(packageName)

    private fun render() {
        box.removeAllViews()
        box.addView(text("Sổ tay", 26f, true))
        box.addView(text("Nghe thông báo ngân hàng và gửi lên sổ. Tin OTP bị bỏ ngay trên máy.", 14f, color = Color.GRAY))
        box.addView(View(this).apply { minimumHeight = dp(12) })

        val configured = Store.endpoint(this).isNotEmpty()
        step(configured, "1. Kết nối với sổ", "Trong bot Telegram gõ /khoa, sao chép mã, rồi bấm nút dưới.", "Dán mã từ bộ nhớ tạm") {
            val clip = getSystemService(ClipboardManager::class.java).primaryClip?.getItemAt(0)?.text?.toString() ?: ""
            if (Store.applyConfigCode(this, clip)) { toast("Đã kết nối"); SendWorker.kick(this) } else toast("Mã không đúng. Sao chép lại từ bot.")
            render()
        }
        step(listenerOn(), "2. Cho phép đọc thông báo", "Mở cài đặt, tìm Sổ tay và bật.", "Mở cài đặt") {
            startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
        }
        step(batteryOk(), "3. Không cho máy tắt app để tiết kiệm pin", "Cần trên một số máy Xiaomi, Oppo, Samsung.", "Bỏ tối ưu pin") {
            try { startActivity(Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:$packageName"))) }
            catch (e: Exception) { startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)) }
        }

        box.addView(View(this).apply { minimumHeight = dp(16) })
        box.addView(text("App ngân hàng được nghe", 15f, true))
        val apps = EditText(this).apply { setText(Store.apps(this@MainActivity).joinToString(", ")); textSize = 14f; inputType = InputType.TYPE_CLASS_TEXT }
        box.addView(apps)
        box.addView(button("Lưu danh sách") { Store.setApps(this, apps.text.toString()); toast("Đã lưu"); render() })

        box.addView(View(this).apply { minimumHeight = dp(16) })
        val q = Store.queueSize(this)
        box.addView(text(if (q > 0) "Đang chờ gửi: $q tin" else "Không có tin chờ gửi", 14f))
        box.addView(button("Gửi thử một tin lên sổ") {
            Store.enqueue(this, JSONObject().put("nid", "test:" + System.currentTimeMillis()).put("app", "vn.sotay.test").put("title", "Thử").put("text", "Tin thử từ app").put("ts", System.currentTimeMillis()))
            SendWorker.kick(this); toast("Đã xếp hàng gửi"); box.postDelayed({ render() }, 4000)
        })

        box.addView(View(this).apply { minimumHeight = dp(16) })
        box.addView(text("Nhật ký", 15f, true))
        val logs = Store.logs(this)
        box.addView(text(if (logs.isEmpty()) "Chưa có gì." else logs.joinToString("\n"), 13f, color = Color.DKGRAY))

        box.addView(View(this).apply { minimumHeight = dp(16) })
        box.addView(text("Phiên bản " + Updater.current(this), 13f, color = Color.GRAY).apply { gravity = Gravity.START })
        box.addView(button("Kiểm tra cập nhật") { checkUpdate(true) })
    }

    private fun checkUpdate(install: Boolean) {
        toast("Đang kiểm tra…")
        Thread {
            val i = Updater.fetch()
            runOnUiThread {
                when {
                    i == null -> toast("Không kiểm tra được, thử lại sau")
                    i.code <= Updater.current(this) -> toast("Đang là bản mới nhất")
                    !install -> Updater.notifyNew(this, i)
                    Build.VERSION.SDK_INT >= 26 && !packageManager.canRequestPackageInstalls() -> {
                        toast("Cho phép Sổ tay cài bản cập nhật, rồi bấm lại")
                        startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:$packageName")))
                    }
                    else -> {
                        toast("Đang tải bản ${i.name}…")
                        Thread {
                            val f = Updater.download(this, i)
                            runOnUiThread { if (f != null) Updater.install(this, f) else toast("Tải lỗi hoặc file không khớp, đã huỷ") }
                        }.start()
                    }
                }
            }
        }.start()
    }

    private fun toast(s: String) = Toast.makeText(this, s, Toast.LENGTH_SHORT).show()
}
