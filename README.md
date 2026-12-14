# so-tay

Sổ tay cá nhân: ghi chép nhanh qua Telegram, xem báo cáo trên web, dữ liệu nằm trong Google Sheet của chủ.

- `core/` lõi bóc tách câu tiếng Việt (không mạng, không AI)
- `apps-script/` phần chạy trên Google Apps Script; `scripts/build-gs.sh` gộp thành `dist/Code.gs`. Mỗi lần main đổi phần này, GitHub Actions (`apps-script.yml`) tự đẩy lên và cập nhật bản triển khai đang dùng (giữ URL), hỏng thì tự quay về bản cũ
- `docs/` web app (GitHub Pages), dùng được như Telegram Mini App
- `android/` app Android nhỏ chuyển tiếp thông báo; build bằng GitHub Actions, bản mới ở `apk/`
- `tests/` chạy thử với Google giả lập: `node tests/run.js`

Repo không chứa dữ liệu hay khoá. Mọi khoá nằm trong Script Properties của chủ.

## Tài khoản công việc (tuỳ chọn)

Thông báo của tài khoản khai ở ô "tài khoản công việc" không vào sổ cá nhân. Nếu đặt thêm hai thuộc tính tập lệnh `FB_URL` (địa chỉ máy chủ nhận) và `FB_KEY` (khoá do máy chủ đó cấp), Apps Script chuyển riêng các thông báo khớp đúng số tài khoản đó sang máy chủ, cả tiền vào lẫn tiền ra; gửi lỗi thì lần sau gửi bù, máy chủ nhận theo id nên không ghi đôi. Thông báo của tài khoản cá nhân, tài khoản lạ hay không đọc được số tài khoản không bao giờ được gửi. Thiếu một trong hai thuộc tính thì không gửi gì.
