# AquaDocs Frontend — Hồ sơ Nghiệm thu Giao diện Agentic AI (P1–P12)

> **Trạng thái nghiệm thu:** `IMPLEMENTED_VERIFIED (phạm vi local intercepted-fixture & hợp đồng cross-stack)`; **Nghiệm thu full-stack live (DMS + Python + Ollama nội bộ + chuyển đổi danh tính thật + thiết bị thật 1440/390/320 + 12 ảnh/video 5–8 phút) vẫn `PENDING_TEAM_EXECUTION`.**
> **Nhánh bàn giao:** `feature/gaa-integration` (giữ nguyên `/home/agent-analysis` và toàn bộ màn hình DMS hiện hữu).

---

## 1. Danh mục 12 tuyến & quyền truy cập (`/home/agentic/*`)

Tất cả các trang tải lười (`React.lazy` + `<Suspense>`) trong `src/routes/AppRouter.jsx`, submenu `Agentic AI` trong `src/layouts/DashboardLayout/DashboardLayout.jsx` chỉ hiện khi `gaa.enabled === true` và người dùng có ít nhất một quyền tương ứng (`DENY` luôn thắng):

| Tuyến | Component | Bài tập | Quyền yêu cầu tối thiểu | Điểm nhấn an toàn / UX |
|---|---|---|---|---|
| `/home/agentic` | `AgenticPage.jsx` | Hub | Bất kỳ `gaa.search` / `gaa.analytics` / `gaa.view_proposed` / `gaa.ops` | Lọc thẻ theo quyền hiện hành, nút điều hướng không lồng thẻ tương tác |
| `/home/agentic/extraction` | `ExtractionPage.jsx` | P1 | `gaa.search` | Nhập 1–5 DMS Document ID, xem nhật ký kiểm lệ `validation-log` |
| `/home/agentic/documents` | `RagPage.jsx` | P2 | `gaa.search` | Bắt buộc ≥ 1 DMS Document ID khớp `RagInput`, hiển thị trích dẫn trang + claim + revision |
| `/home/agentic/react` | `ReActPage.jsx` | P3 | `gaa.analytics` | Payload chuẩn `{ question }` ≤ 1.000 ký tự, không hiển thị chuỗi suy nghĩ thô |
| `/home/agentic/ward-report` | `WardReportPage.jsx` | P4 | `gaa.analytics` (`tools`: +`gaa.ops`) | Bật/tắt song song & cờ tọa độ hạn chế (MFA), danh mục Tool Registry |
| `/home/agentic/conversation` | `ConversationPage.jsx` | P5 | `gaa.search` | Quản lý phiên & ký ức; tự lấy `expected_epoch` và bung khóa hợp lệ khi gọi `forget` |
| `/home/agentic/approvals` | `ApprovalPage.jsx` | P6 | `gaa.view_proposed` (`scans`: +`gaa.analytics`, `decisions`: +`gaa.approve`) | Thông báo rõ `Reviewed Overlay` (0 ghi bảng nguồn gốc); bắt buộc `proposal_id` cho audit & kiểm tra `edited_value` khác null |
| `/home/agentic/routing-cost` | `RoutingPage.jsx` | P7 | `gaa.search` hoặc `gaa.analytics` (`pricing`: `gaa.search`) | Câu hỏi ≤ 1.000 ký tự; form báo giá `QuoteInput` (`model`, `input_tokens`, `output_tokens`) |
| `/home/agentic/events` | `EventsPage.jsx` | P8 | `gaa.ops` | Thông báo rõ chỉ xem trước nội bộ (`local preview only`); Replay DLQ gửi đúng UUID `event_id` + `expected_version` |
| `/home/agentic/debate` | `DebatePage.jsx` | P9/P10 | `gaa.analytics` (`comparisons`/`metrics`: +`gaa.ops`) | P9 Single mặc định / Multi thử nghiệm (`budget_million`), P10 Writer/Judge + đọc `job_id` metrics |
| `/home/agentic/operations` | `OperationsPage.jsx` + 3 tab | P11 | `gaa.ops` | 4 tab: Tổng quan (`completeness: unknown`), Truy vết & Cây Span (`agent/model/tool/sandbox`), Canary 10% & Rollback 1 nút idempotent, Diễn tập lỗi TTL & Cảnh báo ≤ 120s |
| `/home/agentic/contribution` | `ContributionPage.jsx` | P12 | `gaa.search` | Chỉ đọc (`manifest`, `readme`, `tutorial_vi`, `tutorial_en`, `draft`), gắn nhãn `NOT_AUTHORIZED`, **0 nút publish/PR** |

---

## 2. Hợp đồng an toàn & DESIGN.md đã kiểm chứng

- **Xác thực & phân quyền:** Dùng duy nhất `axiosInstance` + JWT hiện hữu (`src/api/agenticApi.js`), không có tiêu đề/trường quyền giả từ trình duyệt. Khi `gaa.enabled=false` trả `404`; thiếu quyền trả `403` trên truy cập trực tiếp. Khi nhận HTTP `403`, xóa dữ liệu cũ trên state, hiển thị lỗi và gọi `gaa.refresh()` (callback `onDenied` ổn định theo `gaa.identity` tránh vòng lặp 403).
- **Chống race & dữ liệu stale:** Mọi yêu cầu đọc/ghi dùng `AbortController` (hủy khi chuyển trang, unmount hoặc gọi lặp), gắn nút **Hủy chờ**, reset state theo khóa `${gaa.identity}|${JSON.stringify(gaa.capabilities)}`, có thông báo tiếng Việt rõ cho HTTP `409 Conflict`.
- **Bộ kiểm tra dữ liệu an toàn (`projectResults.js`):** Không dùng `dangerouslySetInnerHTML`/`innerHTML`/`localStorage`/`sessionStorage`; chặn tọa độ VN2000 (`20xxxxx`/`58xxxx`/`x_vn2000`), số điện thoại (`0xxxxxxxxx`/`84xxxxxxxxx`), đối tượng lồng sai kiểu trong span metadata, số nguyên > 15 chữ số và phản hồi > 10 MiB.
- **Tuân thủ `DESIGN.md` & A11y:** Giữ bảng màu AquaDocs (`#071b66`, `#0068ff`, `#00b890`, `#f3f8ff`, `#dce8f7`), hỗ trợ `<form onSubmit>`, `aria-live="polite"`, bảng/khối code cuộn ngang không tràn ở 1440/390/320px và `@media (prefers-reduced-motion: reduce)`.

---

## 3. Kết quả kiểm chứng cục bộ mới nhất (08/12/2026 — sau sửa lỗi review Task 13)

| Cổng kiểm tra | Lệnh thực thi | Kết quả thực tế |
|---|---|---|
| Node Unit & Contract Tests | `node --test src/pages/Home/Agentic/projectResults.test.js src/pages/Home/AgentAnalysis/agentResults.test.js` | **13/13 PASS**, 0 fail/skip (bao gồm bộ kiểm tra payload cross-stack P2–P10, DENY-wins, 409, chặn tọa độ/SĐT/nested object/15-digit) |
| Targeted ESLint | `node node_modules/eslint/bin/eslint.js src/api/agenticApi.js src/pages/Home/Agentic src/routes/AppRouter.jsx src/layouts/DashboardLayout/DashboardLayout.jsx` | **PASS, exit 0, 0 errors, 0 warnings** (0 `eslint-disable`) |
| Full Repo Lint (`npm run lint`) | Baseline trước đợt tích hợp | **PRE_EXISTING FAIL (8.099 errors / 431 warnings)**: 8.090 trong `public/webviewer` sinh tự động + 9 lỗi có sẵn ở các tệp `src/` không liên quan. Không tắt rule hay giảm chuẩn. |
| Isolated Vite Production Build | `node node_modules/vite/bin/vite.js build --emptyOutDir --outDir ../docs/audits/2026-12-08-task13-review-handoff/dist-final` | **PASS, exit 0**, 3.552 modules, tách chunk lazy từng trang |
| Headless Chrome DevTools Fixture | `node docs/audits/2026-12-08-task11-agentic-ui/browser.mjs` | **24/24 PASS, 0 failures, 0 lỗi runtime/DOM** trên 1440×900, 390×844, 320×800 (đủ 4 tab P11, cả 11 tuyến P1–P10/P12, không nút publish P12, hủy phản hồi stale, 403 xóa dữ liệu & chặn truy cập trực tiếp) |

> **Lưu ý cảnh báo tồn tại trước:** Cảnh báo console `[antd: Menu] children is deprecated` trong `DashboardLayout.jsx` là pre-existing (không phát sinh từ tác vụ này).

---

## 4. Phạm vi còn lại cần QA / Nhóm thực hiện trên Full-Stack thật

1. Khởi chạy đồng bộ PostgreSQL + Redis + `dms-backend` + `agent-service` + Ollama nội bộ + `dms-frontend` (`VITE_GAA_ENABLED=true`).
2. Kiểm thử đăng nhập / đổi phiên giữa các tài khoản thật khác tổ chức, khác phường (`Đông Sơn` vs `Hạc Thành`), khác quyền (`gaa.search`, `gaa.analytics`, `gaa.view_proposed`, `gaa.approve`, `gaa.ops`, `gaa.restricted` + MFA).
3. Kiểm tra trực tiếp trên thiết bị thật (desktop + điện thoại thật 390px/320px), kiểm toán truy cập bàn phím/screen reader và ghi đủ **12 ảnh chụp màn hình thật + 12 video 5–8 phút** theo mục G4 của đề bài PDF.
