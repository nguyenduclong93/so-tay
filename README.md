# Sổ tay

Sổ tay chi tiêu cá nhân: nói hoặc gõ một câu ("ăn trưa 45k") là ghi; app Android đọc thông báo biến động số dư để nhắc khoản quên ghi; báo cáo trên web. Dữ liệu nằm trong Google Sheet của chính bạn, không qua máy chủ nào khác, không dùng AI.

Chỉ quản lý **chi** (không thu, không vay/nợ), 9 nhóm chi cố định trong `core/parser.js`.

Kiến thức kỹ thuật cho người phát triển (kiến trúc chi tiết, quyết định, bẫy đã gặp): `KNOWLEDGE.md`.

## Kiến trúc

```
Điện thoại (APK)                 GitHub Pages (docs/)          Google (của bạn)
 ├─ đọc thông báo ngân hàng ───────────────────────────────▶  Apps Script web app ──▶ Google Sheet
 └─ WebView nạp web app ───────▶  web app ── gọi API có khoá ─▶  (apps-script/ + core/)
```

| Thư mục | Vai trò |
|---|---|
| `core/parser.js` | Lõi bóc tách câu tiếng Việt và thông báo ngân hàng (luật, không mạng). `scripts/build-gs.sh` chép sang `docs/parser.js` |
| `apps-script/` | Máy chủ chạy trên Google Apps Script, gắn với Google Sheet. `scripts/build-gs.sh` gộp cùng `core/` thành `dist/Code.gs` |
| `docs/` | Web app tĩnh, phát qua GitHub Pages |
| `android/` | App Android mỏng (Kotlin): WebView + đọc thông báo + nhắc khoản sót + tự cập nhật từ `apk/` của repo |
| `.github/workflows/` | `android.yml` build APK ký bằng khoá của bạn; `apps-script.yml` tự đẩy Apps Script khi main đổi (tuỳ chọn) |
| `tests/` | `node tests/run.js` chạy thử máy chủ với Google giả lập; `tests/web.js` chụp giao diện bằng Playwright |

Repo không chứa dữ liệu hay khoá. Khoá kết nối nằm trong Thuộc tính tập lệnh (Script Properties) của Apps Script; khoá ký APK nằm trong GitHub Secrets.

## Tự triển khai từ đầu (khoảng 30 phút)

Cần: tài khoản Google, tài khoản GitHub, điện thoại Android. Không cần cài gì trên máy tính.

### 1. Tạo repo của bạn

- Có link repo gốc: bấm **Fork**, rồi vào tab **Actions** bấm bật workflow (GitHub tắt sẵn ở fork).
- Nhận tệp zip: tạo repo mới tên `so-tay` trên GitHub (để Riêng tư cũng được, nhưng GitHub Pages miễn phí chỉ chạy với repo Công khai), giải nén, rồi đẩy toàn bộ lên nhánh `main` (Add file › Upload files, kéo cả các thư mục, kể cả `.github`).

Mọi bước sau làm trên repo của bạn (gọi là `<ban>/so-tay`).

> Đừng cài APK có sẵn trong `apk/` của repo gốc: nó tự cập nhật từ repo gốc và ký bằng khoá của người khác. Hãy build bản của bạn ở bước 4.

### 2. Bật web app (GitHub Pages)

Settings › Pages › Source: **Deploy from a branch**, nhánh `main`, thư mục `/docs` › Save.
Sau 1–2 phút web ở `https://<ban>.github.io/so-tay/`.

### 3. Tạo Google Sheet + Apps Script

1. Tạo một Google Sheet trống (tên tuỳ ý). Đặt múi giờ: Tệp › Cài đặt › Múi giờ **(GMT+07:00) Bangkok/Hà Nội**.
2. Trong Sheet: Tiện ích mở rộng › **Apps Script**.
3. Xoá nội dung `Code.gs`, dán toàn bộ [`dist/Code.gs`](dist/Code.gs), lưu.
4. Cài đặt dự án (bánh răng) › bật **Hiển thị tệp kê khai "appsscript.json"**; mở `appsscript.json`, thay bằng nội dung [`apps-script/appsscript.json`](apps-script/appsscript.json), lưu.
5. Cài đặt dự án › **Thuộc tính tập lệnh** › thêm `WEB_URL` = `https://<ban>.github.io/so-tay/` (bắt buộc, để link máy tính trỏ về web của bạn chứ không phải web của repo gốc).
6. **Triển khai › Bản triển khai mới** › loại **Ứng dụng web**; Thực thi với tư cách: **Tôi**; Ai có quyền truy cập: **Bất kỳ ai** › Triển khai › cấp quyền Google (màn hình "Google chưa xác minh ứng dụng" là bình thường vì đây là script của chính bạn: Nâng cao › Đi tới…).
7. Mở ngay **URL ứng dụng web** (đuôi `/exec`) vừa nhận, bấm **Tạo khoá kết nối**. Trang này chỉ dùng được một lần rồi tự khoá, nên làm liền sau khi triển khai. Giữ trang này mở để quét QR ở bước 5.

Trang cài đặt sinh: mã QR cho điện thoại và link cho máy tính (`...?a=<id>#k=<khoá>`). **Link và QR là chìa khoá đọc sổ của bạn: không gửi cho ai.**

Mỗi lần sửa mã sau này: dán lại `dist/Code.gs`, rồi Triển khai › Quản lý bản triển khai › bút chì › Phiên bản: **Phiên bản mới** › Triển khai (giữ nguyên URL). Muốn tự động thì xem mục "Tự đẩy Apps Script" bên dưới.

### 4. Build APK với khoá ký của riêng bạn

Khoá ký là bằng chứng bản cập nhật do bạn phát hành. Mất khoá thì phải gỡ app cài lại; lộ khoá thì người khác có thể đẩy bản giả. Tạo một lần, cất kỹ, không đưa vào repo (`.gitignore` đã chặn `*.jks`).

1. Tạo khoá (cần Java, hoặc dùng Google Cloud Shell miễn phí trong trình duyệt):
   ```
   keytool -genkeypair -v -keystore sotay.jks -alias sotay -keyalg RSA -keysize 2048 -validity 10000
   ```
   Alias phải là `sotay`. Dùng cùng một mật khẩu cho kho khoá và khoá.
2. Lấy base64: `base64 -w0 sotay.jks` (macOS: `base64 -i sotay.jks`).
3. Repo của bạn › Settings › Secrets and variables › Actions › **New repository secret**:
   - `ST_KEYSTORE_B64` = chuỗi base64 ở trên
   - `ST_PASS` = mật khẩu
4. Actions › **Build APK** › Run workflow. Xong thì `apk/sotay.apk` và `apk/version.json` được commit vào repo của bạn.

App build ra tự trỏ về repo của bạn (lấy từ tên repo lúc build): nạp web `https://<ban>.github.io/so-tay/`, tìm bản cập nhật ở `apk/` của bạn. Dùng tên miền riêng cho web thì thêm biến `ST_WEB_URL` trong workflow; build trên máy thì `gradle -p android assembleRelease -PstRepo=<ban>/so-tay`.

### 5. Cài app và kết nối

1. Tải `apk/sotay.apk` từ repo của bạn về điện thoại, cài. Play Protect có thể chặn vì app xin quyền đọc thông báo: tạm tắt quét Play Protect khi cài, hoặc cài bằng `adb install`.
2. Quét mã QR ở trang cài đặt (bước 3.7) bằng camera, app tự kết nối.
3. Cho phép app **đọc thông báo** khi được hỏi.
4. Trong app › Cài đặt (bánh răng): khai **số tài khoản cá nhân** (thông báo ngân hàng thường chỉ hiện vài số cuối, khai đúng phần hiện ra). Tài khoản công việc (nếu có) khai riêng để không bị tính vào sổ.

### 6. Kiểm tra

- Nói hoặc gõ "cafe 30k" trong app: dòng mới xuất hiện ở tab GiaoDich của Sheet.
- Chuyển khoản nhỏ từ tài khoản cá nhân: khoản chờ hiện trong app; quá thời gian hỏi (mặc định 30 phút) app tự nhắc.

## Cấu hình (Thuộc tính tập lệnh)

| Khoá | Ý nghĩa | Ai đặt |
|---|---|---|
| `APP_KEY`, `WEB_KEY`, `OWNER_SET` | Khoá kết nối app/web; cờ đã cài | Trang cài đặt tự sinh. Muốn tạo khoá mới (lộ link, đổi máy): xoá `OWNER_SET` rồi mở lại URL `/exec` |
| `WEB_URL` | Địa chỉ web app của bạn | Bạn, ở bước 3.5 |
| `BANK_APPS` | Gói app ngân hàng được đọc, cách nhau dấu phẩy. Mặc định `com.vnpay.vpbankonline` (VPBank NEO) | Bạn, nếu dùng ngân hàng khác (xem tên gói trên Google Play, phần `id=` trong link) |
| `PERSONAL_ACCT`, `WORK_ACCT` | Số tài khoản cá nhân / công việc | Màn Cài đặt trong app |
| `ASK_AFTER_MIN` | Bao lâu sau thì nhắc khoản chưa ghi | Màn Cài đặt trong app |
| `FB_URL`, `FB_KEY` | Tuỳ chọn: chuyển thông báo tài khoản công việc sang một máy chủ khác. Thiếu một trong hai thì không gửi gì | Bỏ qua nếu không cần |
| `MIG_SPEND`, `FIX_DAY` | Cờ nội bộ cho việc chuyển đổi dữ liệu một lần | Tự đặt, đừng sửa |

Bóc tách thông báo hiện viết theo mẫu VPBank. Ngân hàng khác có thể đọc được phần lớn nhờ luật chung trong `core/parser.js`; nếu không, thêm mẫu vào đó và vào `tests/run.js`.

## Tự đẩy Apps Script (tuỳ chọn)

Workflow `apps-script.yml` tự gộp, chạy thử, đẩy mã và cập nhật bản triển khai đang dùng (giữ URL) mỗi khi `main` đổi `apps-script/` hoặc `core/`; lỗi thì quay về bản cũ. Thiếu secret thì chỉ chạy thử. Cần:

1. Bật Google Apps Script API: https://script.google.com/home/usersettings
2. Trên máy có Node: `npx @google/clasp@3.4.1 login`, rồi lấy nội dung `~/.clasprc.json` làm secret `CLASPRC_JSON` (đây là quyền vào tài khoản Google của bạn: chỉ để ở repo của chính bạn).
3. Secret `ST_SCRIPT_ID` = Mã tập lệnh (Apps Script › Cài đặt dự án). Có nhiều bản triển khai thì thêm `ST_DEPLOY_ID`.

## Phát triển

```
sh scripts/build-gs.sh      # gộp dist/Code.gs, chép parser cho web
node tests/run.js           # thử máy chủ
node tests/web.js /tmp      # chụp giao diện (Playwright)
```

Đổi web: sửa `docs/index.html`, tăng biến `VER` để app nhận bản mới. Đổi `core/parser.js` thì chạy lại `build-gs.sh` trước khi commit.

## Bảo mật

- Web app Apps Script mở cho "Bất kỳ ai" nhưng mọi lệnh đọc/ghi đều cần khoá (`APP_KEY` cho app gửi thông báo, `WEB_KEY` cho web). Khoá nằm sau dấu `#` của link nên không gửi lên GitHub Pages.
- App lọc mã OTP ngay trên máy, không gửi đi.
- Không commit: khoá ký `.jks`, mật khẩu, `.clasprc.json`, dữ liệu Sheet, ảnh chụp có số dư thật.
