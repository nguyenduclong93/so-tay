# Sổ tay: kiến thức tích luỹ

Kiến thức và yêu cầu kỹ thuật của riêng Sổ tay: kiến trúc, quyết định sản phẩm đã chốt, bẫy đã gặp, cách thử và lên bản. Cách làm việc và sở thích chung của chủ (áp cho mọi app) không nằm ở repo. Cập nhật tệp này trong cùng PR mỗi khi có quyết định hoặc bẫy mới.

> Repo công khai. Tệp này chỉ ghi kiến thức kỹ thuật và quyết định sản phẩm. Không ghi ở đây (và ở bất cứ đâu trong repo): dữ liệu chi tiêu, số dư, số hay đuôi tài khoản, họ tên, nội dung chuyển khoản thật, id Sheet, id Apps Script, địa chỉ web app, khoá, email. Những thứ đó nằm ở Script Properties, GitHub Secrets hoặc ghi chú riêng của chủ.

## 1. Sản phẩm

- Một app duy nhất để ghi **chi tiêu** bằng giọng nói hoặc gõ, xem báo cáo. **Chỉ quản lý chi**: không thu. Thông báo tiền vào bị bỏ (trạng thái `tienvao`). Nợ nằm ở **Sổ nợ** tách riêng (20/12/2026), không bao giờ vào báo cáo chi.
- Thiết kế tối giản: ít nhóm, ít trường, không bắt ghi chú.
- **9 nhóm chi** (thứ tự và màu ở `CATS` trong `core/parser.js`): Ăn uống; Di chuyển; Gia đình (vợ, con, bố mẹ); Quan hệ & Quà; Mua sắm (gồm thời trang); Sức khỏe & Cá nhân; Giải trí & Du lịch; Hoá đơn & Công việc (cước, phần mềm, học, sách, phí phạt); Others.
- **Others** là nhóm chủ dùng có chủ đích. Giữ nguyên tên, không gộp, không đề xuất xử lý, không hỏi về nó.
- Không đoán được nhóm thì **để trống và hỏi chủ chọn**, không tự xếp vào Others.
- Thông báo ngân hàng là **lưới an toàn, không tự ghi**: khoản chưa được nhập tay thì app hỏi lại (thông báo không cho biết mua gì).
- **Treo khoản chờ** (19/12/2026): khoản chủ chưa muốn ghi thì bấm Treo, kèm một việc cần nhắc (vd đòi lại tiền). Khoản vẫn ở khay chờ, xếp sau khoản chưa xử lý, không đếm vào số đỏ; chỉ còn khoản treo thì khay thu thành một dòng nhắc, chạm để mở. Vẫn ghi nhóm hoặc Không tính được bất cứ lúc nào; nhập tay trùng số tiền thì tự khớp như khoản chờ thường. APK không nhắc khoản treo.
- **Sổ nợ** (20/12/2026): hai chiều, "Người ta nợ anh" (`cho`) và "Anh nợ người ta" (`no`); tên, số tiền, hạn (không bắt buộc), ghi chú; trả từng phần, app tự tính phần còn lại. Mở từ nút sổ cạnh bánh răng hoặc thẻ Sổ nợ ở Hôm nay. Khay khoản chờ có nút **Ghi nợ**: khoản chuyển đi thành khoản cho vay mới hoặc trả bớt một khoản anh đang nợ, không thành khoản chi. **Nhắc**: chỉ khoản có hạn; nhắc từ 9h ngày đến hạn, quá hạn thì cứ 3 ngày nhắc lại tới khi xong; "Nhắc sau 3 ngày" hoãn. Không hạn thì không nhắc. App chỉ nhắc chủ, **không tự nhắn cho người nợ**. Mở app mà có khoản đến hạn thì hiện bảng nhắc một lần mỗi ngày; APK hiện thông báo kể cả khi không mở app, có nút Đã trả đủ / Nhắc sau 3 ngày.
- Không gọi AI trong vòng dùng hằng ngày. Bóc tách và phân loại bằng luật (`core/parser.js`), học thêm từ cách chủ sửa (tab `Hoc`, `Luat`).
- **Widget heo đất** (20/12/2026, APK 1.7+): ô ngoài màn hình chính, heo đất đổi mặt + câu nói ngắn, số chi sinh hoạt tháng (cùng cách tính thẻ chính: không Gia đình, Others), tổng hôm nay, nút mic mở app nghe luôn. Chủ chỉ muốn nhân vật trên màn hình chính, **không** làm nhân vật nổi đè app khác. Mặt heo theo thứ tự: 23h–6h ngủ; web không đưa số quá 3 ngày ngủ; có khoản chờ (không tính khoản treo) thì hỏi; còn lại so dự phóng tháng với TB 3 tháng: <0,9 vui, ≤1,1 bình thường, ≤1,25 lo, hơn nữa hoảng. Chưa đủ 3 ngày hoặc chưa có TB thì bình thường.
- Telegram bot đã **bỏ** (11/12/2026). Mọi tham chiếu Telegram còn sót là lỗi thời.

## 2. Kiến trúc

```
Điện thoại                                  Google (của chủ)
┌─────────────────────────────┐            ┌──────────────────────────┐
│ APK vn.sotay.app (vỏ mỏng)  │  noti      │ Apps Script (web app)    │
│  - đọc thông báo ngân hàng ─┼──────────▶ │  Main/Bank/Api + parser  │
│  - lọc OTP ngay trên máy    │            │  khoá APP_KEY / WEB_KEY  │
│  - nhắc khoản sót           │            │          │               │
│  - WebView nạp web app ─────┼──┐         │          ▼               │
└─────────────────────────────┘  │  API    │ Google Sheet "Sổ tay"    │
┌─────────────────────────────┐  │  có khoá│  GiaoDich, ThongBao, Hoc,│
│ Web app (GitHub Pages docs/)├──┴───────▶ │  Luat, NhatKy, LuuTru,Xoa│
└─────────────────────────────┘            └──────────────────────────┘
```

| Thư mục | Vai trò |
|---|---|
| `core/parser.js` | Lõi bóc tách câu tiếng Việt (số tiền, nhóm, ngày), không mạng. Dùng chung cho máy chủ và web |
| `apps-script/` | `Main.gs` (Sheet, tiện ích, cài đặt, migrate), `Bank.gs` (đọc thông báo ngân hàng), `Api.gs` (các `act`) |
| `scripts/build-gs.sh` | Gộp `core/parser.js` + `apps-script/*.gs` thành `dist/Code.gs`, đồng thời chép `core/parser.js` sang `docs/parser.js`. **Sửa parser thì chạy lại script này**, đừng sửa tay `docs/parser.js` hay `dist/Code.gs` |
| `docs/` | Web app trên GitHub Pages: `index.html` (toàn bộ giao diện), `sw.js` (service worker), `parser.js` (bản chép) |
| `android/` | APK Kotlin: `BankListener` (đọc noti), `SendWorker` (gửi nền), `Fresh` (báo khoản mới ngay, giữ khoản tạm), `BankText` (đọc số tiền trên máy), `PendingWorker` (nhắc khoản sót), `NotiAction` (nút trên thông báo), `Updater` (tự cập nhật từ `apk/`), `MainActivity` (WebView) |
| `scripts/mascot.py` | Vẽ heo đất của widget: sinh `android/.../drawable/heo_*.xml` (đừng sửa tay) và SVG xem trước |
| `apk/` | APK đã ký + `version.json` (do GitHub Actions ghi, đừng sửa tay) |
| `tests/` | `run.js` (máy chủ với Google giả lập), `web.js` (Playwright, chụp ảnh), `speed.js` (đo tốc độ mở) |

### Máy chủ (Apps Script)

- API là một cổng `doPost` với `act`: `boot` (meta + list + pending trong một lượt), `meta`, `list`, `parse`, `add`, `update`, `delete`, `restore`, `rules`, `pending` (`held: 1` thì kèm khoản treo, chỉ web gửi), `resolve`, `hold` (treo kèm `n`, `off` để bỏ treo), `config`, sổ nợ (`apps-script/Debt.gs`): `debts`, `debtSave` (ghi đè nguyên bản ghi; `tb` = ghi nợ từ khoản chờ, `untb` = mở lại khoản chờ khi hoàn tác), `debtDel`, `debtAct` (nút trên thông báo APK: `paid`, `snooze`); `boot` kèm `no`, `pending` có `no: 1` thì kèm khoản nợ có hạn và `today` (APK tự tính lúc nhắc), cùng `t: 'noti'` cho APK.
- `doGet` là trang Cài đặt: nút "Tạo khoá kết nối" sinh QR `sotay://connect?c=...` (địa chỉ máy chủ + `APP_KEY` + `WEB_KEY`) cho APK và link `...?a=<id>#k=<WEB_KEY>` cho máy tính. Trang tự khoá sau khi chủ nhận (`OWNER_SET`).
- Script Properties (chỉ tên, giá trị không bao giờ vào repo): `APP_KEY`, `WEB_KEY`, `OWNER_SET`, `BANK_APPS`, `ASK_AFTER_MIN`, `PERSONAL_ACCT`, `WORK_ACCT`, `WEB_URL`, `FB_URL`, `FB_KEY`, cờ chạy một lần `MIG_SPEND`, `FIX_DAY`.
- Chỉ tính thông báo của tài khoản cá nhân (`PERSONAL_ACCT`, khớp theo 2 số cuối vì VPBank chỉ hiện 2 số). Thông báo tài khoản công việc (`WORK_ACCT`) không vào sổ; tuỳ chọn chuyển tiếp sang máy chủ khác khi có `FB_URL` + `FB_KEY` (xem README).
- `setupApp` chạy `migrateSpend` một lần (cờ `MIG_SPEND`): gộp nhóm cũ sang 9 nhóm qua `ViCore.remap`, dòng thu/vay dời sang tab `LuuTru`.
- Khoản xoá chuyển sang tab `Xoa` để khôi phục được.
- Trạng thái thông báo (`ThongBao.trangthai`): `moi`, `dahoi`, `khongdoc` (đang chờ), `treo` (chờ, có việc nhắc ở cột `nhac`; Sheet cũ được thêm tiêu đề cột khi treo lần đầu), `khop`, `boqua`, `khongtinh`, `tienvao`, `congviec`, `sono` (đã ghi vào Sổ nợ, `giaodich` = id khoản nợ).
- Tab `SoNo`: `id, chieu, ten, sotien, datra, han, ghichu, taoluc, xong, nhac, thongbao, lichsu`. Cột ngày (`han`, `xong`, `nhac`) định dạng chữ trước khi ghi (bẫy 1). Xoá khoản nợ để lại bản ghi trong `NhatKy` (`xoa-no`).

### Web app

- Mở là hiện ngay từ bộ đệm `localStorage` (`st.cache.v1`), đồng bộ ngầm. Ghi/sửa/xoá hiện ngay trên máy, gửi nền qua hàng đợi `st.out.v1`; id do web tạo (tiền tố `w`). Xoá và resolve giữ 6,5 giây để Hoàn tác.
- Khoá `localStorage` đang dùng: `st.a`, `st.k`, `st.cache.v1`, `st.out.v1`, `st.rules`, `st.dnLv`, `st.showO`, `st.noboot`, `st.wHide` (widget ẩn số tiền), `st.hold` (khoản treo lưu cả trên máy, để máy chủ chưa lên bản vẫn giữ được; `null` = vừa bỏ treo), `st.no.v1` (sổ nợ trên máy), `st.notb` (khoản chờ đã ghi nợ, giấu tới khi máy chủ thôi trả về), `st.noSeen` (ngày đã hiện bảng nhắc nợ). Thao tác sổ nợ máy chủ chưa hiểu (`err: act`) thì giữ trong hàng đợi, 10 phút thử lại, không chặn thao tác khác. Đổi cấu trúc phải giữ tương thích hoặc có bước chuyển.
- Biến `VER` trong `docs/index.html` là nhãn phiên bản hiển thị trong app: **đổi mỗi lần lên bản** để chủ tự kiểm máy đã nhận bản mới.
- Service worker `docs/sw.js` (tên bộ đệm `sotay-vN`): lưu khung app và font, kiểm bản mới mỗi lần mở; dữ liệu Apps Script không bao giờ lưu đệm. Đổi `sw.js` thì tăng số `N`.
- Tự đồng bộ khi phát hiện mở lại (focus, đồng hồ hụt) (APK trước bản có `Fresh` không báo web khi resume); đang dùng 45 giây/lần, để yên 3 phút thì dừng (tiết kiệm pin). Có bản web mới mà chủ chưa chạm trong 5 giây thì tự nạp lại.

### APK

- Gói `vn.sotay.app`, minSdk 26. Địa chỉ web và nơi tự cập nhật lấy từ repo lúc build (`BuildConfig.WEB_URL`, `UPDATE_BASE`, theo `GITHUB_REPOSITORY`; build trên máy thêm `-PstRepo=chu/so-tay`), nên fork tự trỏ về repo của mình. Máy chủ: thiếu Script Property `WEB_URL` thì dùng web của repo gốc. Lọc OTP trên máy, gửi nguyên văn thông báo của các app trong `BANK_APPS` (mặc định VPBank NEO `com.vnpay.vpbankonline`).
- Nhắc nợ (đang chờ ra APK cùng widget): `PendingWorker` (15 phút/lần) hỏi `pending` kèm `no: 1`; khoản có ngày nhắc `nx` ≤ hôm nay, từ 9h, lần nhắc trước cách ≥ 3 ngày (lưu trong `Store`) thì hiện thông báo kênh `no1`; chạm mở `?d=<id>` / `openDebt(id)`.
- **Báo khoản chi hai lần** (23/12/2026): lần đầu ngay khi app ngân hàng báo (`Fresh.add`, máy tự đọc bằng `BankText`, không chờ mạng; 23h đến 7h vẫn hiện nhưng im lặng); lần hai sau `ASK_AFTER_MIN` phút nếu vẫn chưa ghi (`PendingWorker`, không nhắc từ 23h đến 7h). Mỗi khoản một thông báo, thay nhau tại chỗ; nút "Ghi: <nhóm đoán>" có sau khi máy chủ nhận, cùng ô Nói/Gõ (RemoteInput) và "Không tính". Ghi ở đâu thì thông báo cũng tự dọn.
- **Khoản tạm**: khoá chung giữa máy và máy chủ là `luc|số tiền` (giờ của thông báo ngân hàng, tới giây). Chưa được máy chủ xác nhận thì id là `L:<khoá>`; web lấy qua `SoTayNative.pend()` nên mở app là thấy ngay, sau mỗi lần đồng bộ web trả lại danh sách qua `synced()`, xử lý xong gọi `done()`. Có thay đổi lúc sổ đang mở thì APK gọi `window.nativeFresh`. Trước khi gửi thao tác lên máy chủ, `realId()` đổi id tạm sang id thật. Ghi từ nút trên thông báo thì `NotiAction` giữ dòng máy chủ trả về (`Fresh.recorded`, trường `wrote`) để mở app là thấy đã ghi, tới khi web đồng bộ xong.
- Dòng dưới tên app ghi giờ **cập nhật gần nhất** (`st.syncAt`), đồng bộ ngầm chỉ nháy chấm; chữ "đang đồng bộ" chỉ hiện khi máy chưa có dữ liệu. APK cũ không có `pend()` thì web nhắc cập nhật mỗi ngày một lần (`st.apkAsk`).
- `BankText.kt` phải cùng luật với `parseBank`/`notiStatus` trong `apps-script/Bank.gs`: sửa một bên thì sửa cả hai rồi chạy phép thử ở mục 5. Số tài khoản cá nhân/công việc do web đưa sang; chưa có thì chờ máy chủ xác nhận mới báo.
- Widget `HeoWidget` không tự gọi mạng: web gọi `SoTayNative.widget(json)` trong `saveCache` (giãn 400 ms) với `{m, cur, avg, d, today, pend, h, hide, t}` (`hide` = chủ tắt "Hiện số tiền trên widget" ở Cài đặt, thẻ này chỉ hiện trong APK); `PendingWorker` (15 phút) cập nhật số khoản chờ (trừ id treo `h` web gửi) và vẽ lại. Android 12+ chọn bố cục theo cỡ ô (`widget_heo` rộng, `widget_heo_small` từ 2×2). Nút mic mở `MainActivity` với extra `mic`, trang gọi `window.nativeMic`.
- Hạn chế đổi APK: cài ngoài cửa hàng hay bị Play Protect chặn. Tính năng mới ưu tiên làm ở web.

## 3. Giao diện đã chốt

- Tối ưu 3 khổ: điện thoại thường (~390 CSS px), máy gập khi gập (~344) và khi mở (~690). Từ 600px: thanh trái + 2 cột, không chỉ kéo giãn. Dưới 370px: thu gọn.
- Nút mic tròn lớn giữa thanh dưới, lớp "Đang nghe"; nói xong có nút **Lưu ngay**. Không đặt ô gõ cạnh nút nói: có nút **Gõ tay** riêng ở góc thanh dưới (nền xanh nhạt để không lẫn với tab) và trong lớp "Đang nghe" (giữ chữ đã nghe để sửa tiếp).
- **Tầm ngón cái**: khay khoản ngân hàng chờ nổi ở đáy (Fold mở: góc dưới phải), lưới 9 nhóm vị trí cố định, nhóm đoán tô viền, "Không tính" ở góc. Bảng sửa trượt từ đáy, Huỷ/Lưu ở đáy. Cài đặt là nút bánh răng nhỏ, không chiếm tab.
- **Lọc ở Giao dịch**: lưới 5×2 (9 nhóm + Ngân hàng), cùng vị trí và tên ngắn (`SHORT`) với khay khoản chờ; chạm lần nữa hoặc "Bỏ lọc" là về đủ. Không dùng dải chip kéo ngang cho nhóm.
- Dòng giao dịch: nhóm là chữ chính (to), nội dung là chữ phụ (nhỏ). Nội dung ngân hàng bỏ tiền tố kiểu "TÊN IN HOA chuyen khoan" khi hiển thị, Sheet giữ nguyên văn.
- Báo cáo tháng: bánh rỗng tâm + danh sách, 3 nấc Sinh hoạt / + Gia đình / + Others. Không viết nhận xét chữ: bố cục tự cho thấy vấn đề. Chạm mục là xổ chi tiết, chạm ngày là xổ danh sách. Lịch chi: tô đậm nhạt theo mức chi và hiện số tiền sinh hoạt trong từng ô, rút gọn theo nghìn (`680k`, `1.250k`; mọi ô cùng một cỡ chữ, số dài nhất không vừa thì cả lịch cùng thu, `fit` trong `drawCal`); danh sách của ngày tách khoản Gia đình/Others xuống mục "Ngoài sinh hoạt" để tổng khớp số trên ô.
- Một kiểu số tiền: đủ số, dấu chấm ngăn cách (ví dụ `70.000đ`). Riêng ô ngày của lịch chi dùng `k`.
- Font Be Vietnam Pro, thẻ chính mực xanh đậm. Logo "Sóng giọng" (icon APK chưa đổi theo).
- Chạm có phản hồi co nhẹ rồi bật lại, chuyển tab trượt, vuốt ngang đổi tab. Không có mục "Mấy ngày trước" ở màn Hôm nay.
- Tham khảo cách làm của Copilot Money, Cashew; không chép mã (Cashew là GPL-3.0).

## 4. Bẫy đã gặp

1. **Ngày giờ trong Sheet**: Sheets tự đổi ô thành kiểu Date, và nếu múi giờ Sheet khác giờ VN thì `String(Date)` ra chuỗi hỏng, khoản bị lọc mất. Luôn đọc ô ngày giờ bằng `stamp()` / `normDay()` theo múi giờ Sheet. `repairDays` (cờ `FIX_DAY`) đã sửa dữ liệu cũ.
2. **Trùng tên lớp CSS**: `.mini` đã dùng cho thanh chia nhóm (cao 12px), lớp mới của khay phải đặt tên riêng (`.pmini`). Thêm lớp mới thì `grep` trước.
3. **Chuỗi thành công thức**: nội dung bắt đầu bằng `= + - @` (ví dụ số tiền VPBank "- 70,000 đ") bị Sheets hiểu là công thức → `#ERROR!`, ghi 0đ. Mọi chuỗi ghi vào Sheet phải qua `txt()`.
4. **Thông báo VPBank NEO**: số tiền nằm ở tiêu đề, dạng `- 70,000 đ` (khoản chi luôn có dấu trừ đầu, đây là dạng chuẩn); thân có Tài khoản / Số dư / nội dung. Không đọc được số tiền thì không ghi khoản 0đ. Cả tiêu đề là số tiền có dấu thì lấy luôn, kể cả dưới 1.000đ: trước đây số dưới 1.000đ bị bỏ qua nên bộ đọc dò xuống thân và lấy nhầm số tài khoản trong nội dung (tin lãi cuối tháng).
5. **Service worker kẹt bản cũ** (sw v5): clone bản lưu sau khi đã trả cho trang làm lỗi bị nuốt nên không bao giờ cập nhật. Bản v6 sửa và nạp lại trang khi thay v5. Thử service worker phải chạy trên `http://localhost` thật, vì route của Playwright không bắt yêu cầu do service worker gửi.
6. **Ghép hai nguồn**: khoản từ thông báo và khoản nói/gõ phải được ghép, không ghi đôi; `resolve` chặn ghi lại; ghép sai thì sửa/xoá là tách ra.
7. **APK cũ** phải mở lại 2 lần mới nhận bản web mới (trước PR 13). Web hiện nút Cập nhật khi có bản mới.
8. **Play Protect** (chế độ chống lừa đảo nâng cao) chặn APK ngoài cửa hàng xin quyền đọc thông báo: tắt quét tạm thời hoặc cài qua `adb install`.
9. **Máy chủ của Claude** bị chặn `github.io` và `dl.google.com`: build APK bằng GitHub Actions; kiểm Pages qua `gh api repos/.../actions/runs`, không mở trực tiếp.
10. **Workflow APK bị từ chối push** nếu `main` có commit mới trong lúc build (bước "Ghi bản mới vào apk/" đỏ, APK đã build xong): chạy lại job lỗi một lần là xong. Tránh merge PR khác trong ~2 phút sau khi merge thay đổi `android/`.
11. **Dữ liệu thật lọt vào test** (15/12/2026) đã buộc phải viết lại toàn bộ lịch sử git và force-push. Bản sao cũ phải fetch lại và reset theo `origin`, không bao giờ push lại commit cũ. Commit cũ vẫn mở được theo SHA qua `refs/pull` của PR 1–13.
12. **Id đổi sau khi máy chủ nhận** (`remap`, khoản từ ngân hàng): dòng đang hiện phải đổi `data-id` theo, nếu không chạm vào không mở cho tới lần đồng bộ sau.

## 5. Thử và lên bản

```sh
sh scripts/build-gs.sh                 # gộp dist/Code.gs + chép docs/parser.js
node tests/run.js                      # máy chủ với Google giả lập
node tests/web.js /tmp                 # Playwright, chụp ảnh (VP=400x860 mặc định)
VP=690x829 node tests/web.js /tmp      # khổ máy gập khi mở; 344x... cho khi gập
node tests/speed.js                    # đo tốc độ mở
node tests/fresh.js /tmp               # khoản mới hiện ngay, không ghi đôi (cầu nối APK giả lập)
node tests/banktext/mau.js && gradle -p tests/banktext run -q   # bộ đọc trên máy khớp máy chủ
```

- **Dữ liệu test luôn là dữ liệu giả** (tài khoản, tên, số dư, nội dung). Không bao giờ dán thông báo hay ảnh chụp thật vào test, commit, PR, ảnh minh hoạ.
- Lên bản web: merge vào `main` là Pages tự build từ `docs/`. Nhớ đổi `VER` (và `sw.js` nếu đụng tới).
- Lên bản máy chủ: workflow `apps-script.yml` tự chạy khi `main` đổi `apps-script/`, `core/`, `scripts/build-gs.sh`: gộp, chạy thử, đẩy bằng clasp, cập nhật đúng bản triển khai đang dùng (giữ URL), kiểm web app, hỏng thì quay về bản cũ. Cần secret `CLASPRC_JSON`, `ST_SCRIPT_ID` (tuỳ chọn `ST_DEPLOY_ID`); thiếu thì chỉ chạy thử. Cách dự phòng: trong trình soạn Apps Script thay nội dung bằng `dist/Code.gs`, Lưu, rồi Triển khai › Quản lý triển khai › bút chì › Phiên bản mới (giữ URL).
- Lên bản APK: workflow `android.yml` chạy khi `main` đổi `android/`. Có secret `ST_KEYSTORE_B64`, `ST_PASS` thì build bản ký, ghi `apk/sotay.apk` + `version.json` (APK tự cập nhật đọc tệp này). Thiếu thì chỉ `assembleDebug` để kiểm biên dịch. PR đụng `android/` cũng chỉ chạy `assembleDebug` (không phát hành), dùng để kiểm biên dịch trước khi merge vì máy chủ Claude không build Android được. Keystore không bao giờ vào repo.

## 6. Ý tưởng đang để ngỏ

- Nhập sao kê ngân hàng để đối chiếu khoản sót (tính năng "chia sẻ biến động số dư" của VPBank chỉ là web push, không thay được APK).
- Đổi icon APK theo logo "Sóng giọng" (cần build APK mới).
- Widget: chưa có hoạt ảnh (heo chớp mắt bằng `ViewFlipper`).
