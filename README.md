# so-tay

Sổ tay chi tiêu cá nhân: ghi nhanh bằng giọng nói hoặc gõ, xem báo cáo trên web, dữ liệu nằm trong Google Sheet của chủ. Kiến trúc, quyết định và cách lên bản: xem `KNOWLEDGE.md`.

- `core/` lõi bóc tách câu tiếng Việt (không mạng, không AI)
- `apps-script/` phần chạy trên Google Apps Script; `scripts/build-gs.sh` gộp thành `dist/Code.gs`. Mỗi lần main đổi phần này, GitHub Actions (`apps-script.yml`) tự đẩy lên và cập nhật bản triển khai đang dùng (giữ URL), hỏng thì tự quay về bản cũ
- `docs/` web app (GitHub Pages), APK mở web app này trong WebView
- `android/` app Android nhỏ: đọc thông báo ngân hàng, nhắc khoản sót, mở web app; build bằng GitHub Actions, bản mới ở `apk/`
- `tests/` chạy thử với Google giả lập: `node tests/run.js`

Repo không chứa dữ liệu hay khoá. Mọi khoá nằm trong Script Properties của chủ.

## Tài khoản công việc (tuỳ chọn)

Thông báo của tài khoản khai ở ô "tài khoản công việc" không vào sổ cá nhân. Nếu đặt thêm hai thuộc tính tập lệnh `FB_URL` (địa chỉ máy chủ nhận) và `FB_KEY` (khoá do máy chủ đó cấp), Apps Script chuyển riêng các thông báo khớp đúng số tài khoản đó sang máy chủ, cả tiền vào lẫn tiền ra; gửi lỗi thì lần sau gửi bù, máy chủ nhận theo id nên không ghi đôi. Thông báo của tài khoản cá nhân, tài khoản lạ hay không đọc được số tài khoản không bao giờ được gửi. Thiếu một trong hai thuộc tính thì không gửi gì.
