# CLAUDE.md

Đọc `KNOWLEDGE.md` trước khi làm bất cứ việc gì trong repo này: kiến trúc, quyết định đã chốt, bẫy đã gặp, cách thử và lên bản.

Luật cứng:
- Repo công khai. Không đưa vào mã, test, commit, PR, ảnh: dữ liệu chi tiêu thật, số dư, số/đuôi tài khoản, họ tên, nội dung chuyển khoản thật, id Sheet, id Apps Script, địa chỉ web app, khoá, email. Test chỉ dùng dữ liệu giả.
- Sửa `core/parser.js` hoặc `apps-script/` thì chạy `sh scripts/build-gs.sh` rồi `node tests/run.js`. Không sửa tay `dist/Code.gs`, `docs/parser.js`, `apk/`.
- Lên bản web thì đổi `VER` trong `docs/index.html`; đổi `sw.js` thì tăng số bộ đệm.
- Có quyết định hoặc bẫy mới thì cập nhật `KNOWLEDGE.md` trong cùng PR: đủ ý nhưng gọn, sửa dòng cũ thay vì viết thêm, bỏ điều đã lỗi thời. Tài liệu kỹ thuật tự đúc kết thì tự merge, không cần chủ duyệt.
