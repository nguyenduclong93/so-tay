package vn.sotay.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.pm.PackageManager
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.view.inputmethod.InputMethodManager
import android.content.ClipboardManager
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

/**
 * Mở app: nếu đã kết nối và đã cho phép đọc thông báo thì vào thẳng sổ (web app nạp trong WebView,
 * sửa web là app đổi theo, không phải cài lại). Chưa xong thì hiện màn hình cài đặt.
 */
class MainActivity : Activity() {
    companion object {
        val WEB: String = BuildConfig.WEB_URL
        @Volatile private var live: MainActivity? = null
        /** Có khoản mới hoặc khoản vừa xử lý từ thông báo: sổ đang mở thì vẽ lại ngay. */
        fun fresh() { live?.let { a -> a.runOnUiThread { a.js("window.nativeFresh&&nativeFresh()") } } }
    }
    private lateinit var box: LinearLayout
    private val green = Color.parseColor("#1A7F5A")
    private var web: WebView? = null
    private var showSetup = false
    private var speech: SpeechRecognizer? = null

    override fun onCreate(s: Bundle?) {
        super.onCreate(s)
        box = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(18), dp(28), dp(18), dp(28)) }
        Updater.schedule(this); PendingWorker.schedule(this)
        if (Build.VERSION.SDK_INT >= 33) requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)
        handleIntent(intent)
    }

    override fun onNewIntent(i: Intent) { super.onNewIntent(i); setIntent(i); handleIntent(i) }

    private fun handleIntent(i: Intent?) {
        // quét QR: sotay://connect?c=<mã>
        i?.data?.takeIf { it.scheme == "sotay" }?.getQueryParameter("c")?.let {
            if (Store.applyConfigCode(this, it)) { toast("Đã kết nối với sổ"); SendWorker.kick(this) } else toast("Mã không đúng")
        }
        if (i?.getBooleanExtra("update", false) == true) checkUpdate(true)
        i?.getStringExtra("p")?.let { id -> web?.evaluateJavascript("window.openPending&&openPending(" + JSONObject.quote(id) + ")", null) }
        i?.getStringExtra("d")?.let { id -> web?.evaluateJavascript("window.openDebt&&openDebt(" + JSONObject.quote(id) + ")", null) }
        // nút mic trên widget: trang đã mở thì nghe luôn, chưa mở thì chờ trang nạp xong (onPageFinished)
        if (i?.getBooleanExtra("mic", false) == true && web != null) { i.removeExtra("mic"); js("window.nativeMic&&nativeMic()") }
    }

    override fun onResume() { super.onResume(); live = this; route(); fresh() }
    override fun onPause() { live = null; super.onPause() }

    private fun ready() = Store.endpoint(this).isNotEmpty() && Store.webKey(this).isNotEmpty() && listenerOn()

    private fun route() {
        if (!ready() || showSetup) { web = null; (box.parent as? android.view.ViewGroup)?.removeView(box); setContentView(ScrollView(this).apply { addView(box) }); render(); return }
        if (web == null) openWeb()
    }

    @SuppressLint("SetJavaScriptEnabled", "JavascriptInterface")
    private fun openWeb() {
        val w = WebView(this)
        w.settings.javaScriptEnabled = true
        w.settings.domStorageEnabled = true
        w.settings.allowFileAccess = false
        w.settings.allowContentAccess = false
        w.addJavascriptInterface(Bridge(), "SoTayNative")
        w.webViewClient = object : WebViewClient() {
            // chỉ nạp trang của sổ; link khác mở ra trình duyệt
            override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest): Boolean {
                if (r.url.toString().startsWith(WEB)) return false
                try { startActivity(Intent(Intent.ACTION_VIEW, r.url)) } catch (e: Exception) { }
                return true
            }
            override fun onPageFinished(v: WebView, url: String) {
                v.requestFocus()
                if (intent?.getBooleanExtra("mic", false) == true) { intent.removeExtra("mic"); v.evaluateJavascript("window.nativeMic&&nativeMic()", null); return }
                if (intent?.getStringExtra("p") == null && intent?.getStringExtra("d") == null) v.postDelayed({ getSystemService(InputMethodManager::class.java).showSoftInput(v, 0) }, 300)
            }
        }
        val p = intent?.getStringExtra("p")
        val dId = intent?.getStringExtra("d")
        w.loadUrl(WEB + (if (p != null) "?p=" + Uri.encode(p) else if (dId != null) "?d=" + Uri.encode(dId) else ""))
        web = w
        setContentView(w)
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() { val w = web; if (w != null && w.canGoBack()) w.goBack() else @Suppress("DEPRECATION") super.onBackPressed() }

    /** Cầu nối cho web: đưa khoá (không lưu trên web), nghe giọng nói, mở cài đặt app. */
    inner class Bridge {
        @JavascriptInterface fun api(): String = Store.apiId(this@MainActivity)
        @JavascriptInterface fun key(): String = Store.webKey(this@MainActivity)
        @JavascriptInterface fun listen() { runOnUiThread { startListening() } }
        @JavascriptInterface fun openSetup() { runOnUiThread { showSetup = true; route() } }
        /** Khoản ngân hàng chưa ghi mà máy đã biết, để mở app là thấy ngay (xem Fresh). */
        @JavascriptInterface fun pend(): String = Fresh.forWeb(this@MainActivity)
        @JavascriptInterface fun synced(json: String) = Fresh.fromWeb(this@MainActivity, json)
        @JavascriptInterface fun done(id: String) = Fresh.done(this@MainActivity, id, true)
        @JavascriptInterface fun notiSettings() { runOnUiThread {
            startActivity(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, packageName))
        } }
        /** Số tóm tắt cho widget heo đất ngoài màn hình chính. */
        @JavascriptInterface fun widget(json: String) { HeoWidget.save(this@MainActivity, json) }
    }

    private fun js(code: String) = web?.evaluateJavascript(code, null)

    private fun startListening() {
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), 2); js("onNativeSpeechError()"); return
        }
        if (!SpeechRecognizer.isRecognitionAvailable(this)) { toast("Máy không có nhận dạng giọng nói, dùng mic bàn phím nhé"); js("onNativeSpeechError()"); return }
        speech?.destroy()
        val sr = SpeechRecognizer.createSpeechRecognizer(this); speech = sr
        sr.setRecognitionListener(object : RecognitionListener {
            override fun onPartialResults(b: Bundle) { b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()?.let { js("onNativeSpeech(" + JSONObject.quote(it) + ",false)") } }
            override fun onResults(b: Bundle) { val t = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull() ?: ""; js("onNativeSpeech(" + JSONObject.quote(t) + ",true)") }
            override fun onError(e: Int) { js("onNativeSpeechError()") }
            override fun onReadyForSpeech(p: Bundle?) {}
            override fun onBeginningOfSpeech() {}
            override fun onRmsChanged(v: Float) {}
            override fun onBufferReceived(b: ByteArray?) {}
            override fun onEndOfSpeech() {}
            override fun onEvent(t: Int, p: Bundle?) {}
        })
        sr.startListening(Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "vi-VN")
            .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true))
    }

    override fun onDestroy() { speech?.destroy(); super.onDestroy() }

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
        step(configured, "1. Kết nối với sổ", "Dùng camera quét mã QR ở trang cài đặt Apps Script. Hoặc sao chép mã ở đó rồi bấm nút dưới.", "Dán mã từ bộ nhớ tạm") {
            val clip = getSystemService(ClipboardManager::class.java).primaryClip?.getItemAt(0)?.text?.toString() ?: ""
            if (Store.applyConfigCode(this, clip)) { toast("Đã kết nối"); SendWorker.kick(this) } else toast("Mã không đúng. Sao chép lại từ trang cài đặt.")
            route()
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
        if (ready()) box.addView(button("Mở sổ", true) { showSetup = false; route() })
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
