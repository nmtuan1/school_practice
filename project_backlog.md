# Project Backlog

Backlog này theo dõi các action items từ project review. Mỗi work item có trạng thái, mô tả và Definition of Done (DoD). Cập nhật trạng thái và ghi chú/PR sau khi hoàn thành từng item.

## Quy ước theo dõi

- **Status:** `Not started` / `In progress` / `Blocked` / `Done`
- **Owner:** Chưa phân công (`TBD`) cho đến khi nhóm chỉ định.
- **PR:** Ghi số/link PR sau khi mở; các nhóm bên dưới là thứ tự triển khai đã thống nhất, không hàm ý PR đã tồn tại.
- Chỉ đánh dấu `Done` khi toàn bộ DoD của item đạt và có bằng chứng kiểm tra phù hợp.
- Khi quyết định phạm vi hoặc hành vi chưa được chốt, giữ item ở `Blocked` hoặc ghi rõ phần cần quyết định; không tự chọn hành vi mặc định.

## Các quyết định đã chốt

- Giáo viên được tạo, sửa và phát hành đề do chính mình sở hữu; không được reset mật khẩu hoặc chuyển niên khóa.
- Admin có toàn quyền quản trị đề.
- Frontend và Backend production tiếp tục deploy tách biệt; cần xác minh URL backend, proxy và cookie trên môi trường thực tế.
- Trong MVP, đề mới tiếp tục được tự động gán theo cơ chế hiện tại. Quy trình Draft → Review → Approve → Published thuộc phase sau.
- Social được giữ trong pilot, có công tắc bật/tắt theo lớp và mặc định fail-closed nếu không đọc được cấu hình.
- Idempotency dùng cột `submission_id` và UNIQUE key trong database, là nguồn chân lý dùng chung cho submit đơn và batch; không dùng cache API làm nguồn chân lý.
- Idempotency unique scope là `(user_id, submission_id)`. Tái sử dụng key cho quiz khác của cùng học sinh phải bị từ chối.
- Với request trùng, trả lại attempt đã có; không cộng lại sao/tiến độ. Vẫn đồng bộ trạng thái tracking và reminder.

---

# PR 1 — RBAC & Rollover Guard (P0)

## RBAC-01 — Tách quyền admin khỏi staff

- **Status:** Done
- **Owner:** TBD
- **PR:** TBD
- **Description:** Thêm guard `adminUser()` riêng bên cạnh `staffUser()`. Dùng đúng guard tại các API cấp trường/hệ thống; giáo viên chỉ được phép gọi các thao tác dành cho staff.
- **DoD:**
  - `adminUser()` chỉ cho phép role `admin`, trả 403 với `teacher` và `student`.
  - `staffUser()` tiếp tục cho phép `admin` và `teacher`.
  - Các route cấu hình hệ thống, rollover và reset mật khẩu chỉ cho phép Admin.
  - Các route theo dõi/trao đổi mà giáo viên được phép sử dụng vẫn cho phép Teacher.
  - Có test cho phép/từ chối theo từng vai trò ở guard và các route nhạy cảm.
  - **Implementation note:** Guard đã được áp dụng cho settings, rollover, reset mật khẩu và tạo/cập nhật niên khóa; UI settings chỉ dành cho Admin và UI reset mật khẩu bị ẩn với Teacher.
  - **Completion evidence:** Backend tests 12 files / 36 tests passed; targeted ESLint passed for changed files; backend và frontend `tsc --noEmit` passed. Đã kiểm tra các route nhạy cảm gọi `adminUser()` và các route theo dõi/trao đổi vẫn dùng `staffUser()`.

## RBAC-02 — Giới hạn rollover cho Admin và yêu cầu opt-in rõ ràng

- **Status:** In progress
- **Owner:** TBD
- **PR:** TBD
- **Description:** Bảo vệ API rollover khỏi Teacher; thay mặc định phá hủy/ảnh hưởng rộng thành opt-in. Hành vi database RPC và API phải nhất quán.
- **DoD:**
  - `academic-year-rollover` yêu cầu `adminUser()`.
  - Thiếu `updateUserGrade` được hiểu là `false`; chỉ `true` mới đồng bộ `users.grade`/`class_name`.
  - Thiếu `setTargetCurrent` được hiểu là `false`; chỉ `true` mới đổi niên khóa hiện tại.
  - RPC có default `false` hoặc caller bắt buộc truyền giá trị tường minh, theo cách bảo đảm không còn default `true`.
  - UI gửi lựa chọn tường minh và mô tả rõ tác động trước khi thực hiện.
  - **Implementation note:** API và migration rollover hiện hiểu thiếu hai cờ là `false`; còn cần cập nhật lựa chọn mặc định ở UI để hoàn tất opt-in xuyên suốt.
  - Có test API/RPC cho giá trị thiếu, `false`, `true` và quyền Teacher.

## RBAC-03 — Enforce ownership đề của Teacher

- **Status:** Not started
- **Owner:** TBD
- **PR:** TBD
- **Description:** Dùng `created_by` để giới hạn Teacher chỉ xem/sửa/xóa/phát hành/gán những đề do chính họ tạo. Admin giữ toàn quyền. Không tin quyền sở hữu do client khai báo.
- **DoD:**
  - Mọi API đọc chi tiết, sửa và xóa đề xác thực ownership phía server.
  - Mọi thao tác publish/assignment liên quan đề xác thực ownership phía server.
  - Teacher không thể truy cập hoặc thay đổi đề của Teacher khác bằng cách sửa URL/body.
  - Admin có thể thao tác với mọi đề.
  - Có test cho owner Teacher, non-owner Teacher, Admin và trường hợp `created_by` null.
  - Các route/danh sách hiển thị đề cho Teacher không vô tình cấp quyền thông qua dữ liệu frontend.

---

# PR 2 — Deploy Topology & Config Audit (P0)

## DEPLOY-01 — Xác minh cấu hình Frontend proxy tới Backend production

- **Status:** Not started
- **Owner:** TBD
- **PR:** TBD
- **Description:** Giữ frontend và backend deploy tách biệt như đã thống nhất. Xác minh `BACKEND_URL`, cách proxy `/api/*`, khả năng khởi động backend và cấu hình phiên/cookie trong production. Không ghi secret hoặc giá trị môi trường nhạy cảm vào tài liệu/repository.
- **DoD:**
  - Xác nhận `BACKEND_URL` production trỏ tới backend đang hoạt động, đúng HTTPS và không dùng localhost.
  - Có kiểm tra health/readiness và một luồng API xác thực qua frontend proxy trên môi trường phù hợp.
  - Xác nhận cookie được đặt và gửi lại qua proxy với `HttpOnly`, `Secure`, `SameSite` và `Path` phù hợp topology thực tế.
  - Xác nhận domain/origin/cookie không làm mất phiên giữa frontend và backend.
  - Ghi kết quả kiểm chứng và cấu hình cần thiết ở nơi vận hành phù hợp, không commit secret.
  - Xác định timeout/cold-start failure behavior và có lỗi dễ chẩn đoán khi backend không khả dụng.

## DEPLOY-02 — Audit cấu hình Next.js phụ và rewrite

- **Status:** Not started
- **Owner:** TBD
- **PR:** TBD
- **Description:** Audit các file `next.config` và cấu hình build/deploy trước khi xóa hoặc gộp file nào. Giữ nguyên cấu hình cho tới khi xác nhận file không được tham chiếu và hiểu khác biệt giữa web/backend.
- **DoD:**
  - Xác định chính xác các file cấu hình Next.js đang được từng app sử dụng.
  - Xác định file phụ có nằm trong phạm vi build, tooling hoặc tham chiếu của CI/deploy không.
  - Xác minh rewrite `/api/:path*` của frontend dùng đúng `BACKEND_URL` trong local/preview/production.
  - Chỉ xóa/gộp file sau khi có bằng chứng không còn consumer; nếu không cần chỉnh sửa thì ghi kết luận và giữ nguyên file.
  - Build frontend và backend thành công sau mọi thay đổi cấu hình.

---

# PR 3 — Idempotency, Fail-Closed & SQL Hardening (P0)

## DATA-01 — Thêm idempotency cho submit một đề

- **Status:** In progress
- **Owner:** TBD
- **PR:** TBD
- **Description:** Thêm `submission_id` vào `quiz_attempts` và submit API đơn. Dùng unique scope `(user_id, submission_id)` để retry sau timeout/mất mạng không tạo lượt làm hoặc cộng sao lần nữa.
- **DoD:**
  - Có migration thêm cột `submission_id` nullable cho dữ liệu cũ và tạo unique index/constraint phù hợp trên `(user_id, submission_id)`.
  - Submit mới bắt buộc có `submission_id` hợp lệ; frontend giữ khóa qua lần tải lại để retry sau timeout; các bản ghi cũ vẫn đọc được.
  - RPC nhận và lưu `submission_id`.
  - Submit lần đầu tạo đúng một attempt và cập nhật điểm/sao/progress đúng một lần.
  - Retry cùng user/key/quiz trả lại attempt đã lưu mà không cộng điểm/sao/progress lần nữa.
  - Tái sử dụng cùng key cho quiz khác của cùng user bị từ chối rõ ràng.
  - Có test migration/RPC/API cho lần đầu, retry, xung đột quiz và dữ liệu cũ.
  - Phần code/API đã triển khai; lần kiểm tra gần nhất toàn backend đạt 16 files / 57 tests, TypeScript backend/frontend và ESLint các file liên quan đều pass.
  - **Đã xác nhận:** người dùng chạy migration; cột `submission_id` và unique index hiện diện trên database.
  - **Đã xác nhận thủ công trên local:** retry submit đơn không tăng lượt làm/sao; dùng lại key cho quiz khác trả `409 Conflict`.
  - **Còn lại:** chưa xác nhận trực tiếp việc đọc các attempt cũ không có `submission_id`.

## DATA-02 — Bảo đảm idempotency khi submit đồng thời và retry trong batch

- **Status:** In progress
- **Owner:** TBD
- **PR:** TBD
- **Description:** Dùng cùng cơ chế `submission_id` cho `record_quiz_attempt_batch`. Mỗi item có key riêng. Xử lý race condition ở database và đảm bảo response có đúng attempt mới hoặc cũ theo từng item.
- **DoD:**
  - Mỗi item batch bắt buộc có `submission_id` riêng; key trùng trong cùng batch bị từ chối trước khi ghi.
  - Concurrent request với cùng `(user_id, submission_id)` không tạo hai attempt.
  - Chỉ transaction tạo attempt mới được cộng sao/cập nhật tiến độ.
  - Retry batch hỗn hợp (một số item đã tồn tại, một số item mới) trả đúng kết quả từng item và không nhân đôi side effect.
  - Nếu item dùng key cũ cho quiz khác, request bị từ chối theo quy tắc đã chốt.
  - API vẫn đồng bộ `quiz_tracking_sessions` và `quiz_reminders` cho các attempt cũ được trả về do idempotent hit.
  - Có test cho batch mới, retry toàn batch, retry hỗn hợp, key trùng trong batch và concurrent retry.
  - Phần API/frontend/schema đã triển khai; backend 16 files / 57 tests, TypeScript backend/frontend và ESLint các file liên quan đều pass.
  - **Đã xác nhận:** cả `submission_id` column, unique index và batch RPC đều hiện diện trên database.
  - **Đã xác nhận thủ công trên local:** retry batch không tăng lượt làm/sao; key trùng trong cùng batch bị từ chối `400 Bad Request`.
  - **Còn lại:** chưa kiểm tra retry batch hỗn hợp và concurrent retry; người dùng đồng ý tạm chốt kiểm thử tuần tự.

## DATA-03 — Fail-closed cho assignment và visibility

- **Status:** Done
- **Owner:** TBD
- **PR:** TBD
- **Description:** Không được coi thiếu schema/query assignment là cho phép xem hoặc submit mọi đề. Kiểm tra nhất quán cả khối và lớp/niên khóa; không bỏ qua assignment khi quiz grade khác current grade.
- **DoD:**
  - Lỗi thiếu bảng/cột assignment không dẫn tới mở toàn bộ nội dung cho học sinh.
  - `assignedQuizGrades()` phân biệt rõ trường hợp schema không khả dụng với danh sách assignment hợp lệ rỗng.
  - Assignment chỉ cấp quyền với quiz có grade trùng grade của assignment; assignment theo lớp còn phải khớp lớp và grade ghi nhận của lớp đó.
  - Quy tắc visibility chỉ trả về quiz đang được gán trong niên khóa hiện tại, không dựa riêng vào danh sách grade/môn được bật.
  - API bootstrap, submit đơn và submit batch áp dụng cùng nguyên tắc fail-closed.
  - Thiếu cấu hình/schema trả về lỗi API tường minh, không giả dạng thành trạng thái thành công hoặc assignment rỗng hợp lệ.
  - Có test cho assignment hợp lệ, không có assignment, thiếu schema, sai khối, sai lớp và ngoài thời gian phát hành.
  - `npm test` (14 files / 48 tests) và ESLint các file liên quan pass.
  - `tsc --noEmit` vẫn bị chặn bởi lỗi route validator dưới `.next/types` và signature của route xóa quiz đang thay đổi trong worktree; cần xác minh lại sau khi hoàn tất work item xóa quiz.

## DATA-04 — SQL hardening cho RPC nhạy cảm

- **Status:** In progress — migration và schema baseline đã cập nhật; cần áp dụng/xác minh trên Supabase.
- **Owner:** TBD
- **PR:** TBD
- **Description:** Thêm migration hardening cho RPC nhạy cảm, đặc biệt rollover và các hàm `SECURITY DEFINER`. Chỉ cấp execute cho `service_role`, dùng `search_path` tường minh.
- **DoD:**
  - Các function nhạy cảm được rà soát và liệt kê trong migration.
  - Có `REVOKE ALL ... FROM PUBLIC, anon, authenticated` tương ứng với đúng signature.
  - Chỉ grant quyền cần thiết cho `service_role`.
  - Mọi function `SECURITY DEFINER` có `SET search_path` an toàn và tham chiếu schema rõ ràng khi cần.
  - Migration chạy được trên schema hiện tại và có thể áp dụng lặp theo chuẩn migration của dự án.
  - Migration có khối kiểm tra quyền thực thi, `search_path` và quyền của `service_role`; cần xác nhận khối này chạy thành công trên Supabase.
  - Chưa xác nhận lời gọi hợp lệ từ backend sau khi áp dụng migration.
  - **Dependency note:** `rollover_student_enrollments` phải được tạo trước; nếu chưa có, chạy `20261216_academic_year_rollover.sql` rồi chạy lại migration hardening.

---

# PR 4 — Tracking, Snapshot & Scoring Accuracy (P0/P1)

## TRACK-01 — Giữ đúng thời điểm bắt đầu phiên làm bài

- **Status:** Not started
- **Owner:** TBD
- **PR:** TBD
- **Description:** Khi ghi nhận hoàn tất, không ghi `started_at` bằng thời điểm nộp bài. Giữ thời điểm bắt đầu đã lưu; chỉ cập nhật trạng thái, heartbeat, tiến độ và hoàn tất.
- **DoD:**
  - Submit đơn và batch không ghi đè `started_at` của phiên đang tồn tại.
  - `last_seen_at`, `progress_pct`, `status` và `completed_at` được cập nhật theo đúng luồng.
  - Trường hợp không tồn tại phiên trước có hành vi fallback được xác định và kiểm thử.
  - Có test đảm bảo thời lượng/tracking không dùng nhầm thời điểm hoàn tất làm thời điểm bắt đầu.
  - Tài liệu nêu rõ bảng hiện tại lưu phiên mới nhất theo `(user_id, quiz_id)`; không tuyên bố có lịch sử từng lần làm nếu chưa có session model riêng.

## TRACK-02 — Chuẩn hóa snapshot đáp án có cấu trúc

- **Status:** Not started
- **Owner:** TBD
- **PR:** TBD
- **Description:** Bảo toàn đáp án của `multiple_select` và `matching` trong `answers_snapshot`, tránh ép mọi giá trị về string. Đồng bộ type, parser, validator, scorer và UI hiển thị.
- **DoD:**
  - Có kiểu dữ liệu answer snapshot rõ ràng cho từng loại câu hỏi.
  - API đơn và batch validate cấu trúc answer đúng theo câu hỏi/ID câu.
  - Multiple-select lưu đủ option IDs đã chọn.
  - Matching lưu ánh xạ ghép cặp có cấu trúc.
  - Scoring server xác thực đáp án đúng từ snapshot đã chuẩn hóa.
  - Lịch sử/tracking/result có thể đọc và hiển thị dữ liệu mới; xử lý tương thích các snapshot dạng string cũ.
  - Có test round-trip FE → API → DB mapping → result cho các loại câu hỏi liên quan.

## TRACK-03 — Bảo toàn option ID trong multiple choice

- **Status:** Not started
- **Owner:** TBD
- **PR:** TBD
- **Description:** Lưu `option.id` cùng label trong JSONB cho `multiple_choice`; không phụ thuộc việc suy ngược ID bằng so khớp văn bản.
- **DoD:**
  - `questionToDatabase()` giữ nguyên `id` và `label` của từng lựa chọn.
  - `toQuiz()` đọc được format mới và format cũ đang lưu chỉ có label/correctAnswer.
  - Hai lựa chọn trùng label vẫn chấm đúng theo ID.
  - Chỉnh sửa label không làm đổi đáp án đúng đã chọn theo ID.
  - Có test tương thích dữ liệu cũ và test hai option trùng nội dung.

## TRACK-04 — Xử lý nhất quán lỗi hậu xử lý submit

- **Status:** Not started
- **Owner:** TBD
- **PR:** TBD
- **Description:** Rà soát lỗi cập nhật tracking/reminder sau khi RPC đã lưu attempt. Không trả success-shaped response khi side effect cần thiết thất bại; thiết kế cách retry/reconcile phù hợp để tránh báo lỗi làm client nộp lại tạo trạng thái lệch.
- **DoD:**
  - Phân loại rõ side effect nào bắt buộc đồng bộ và side effect nào có thể reconcile sau.
  - API không âm thầm bỏ qua lỗi hậu xử lý.
  - Retry cùng `submission_id` vẫn an toàn nếu attempt đã commit nhưng side effect thất bại.
  - Có log/response phù hợp để hỗ trợ xử lý mà không làm lộ dữ liệu nhạy cảm.
  - Có test cho lỗi tracking, lỗi dismiss reminder, retry sau partial success và đồng bộ lại.

---

# PR 5 — Learning Loop, Social Flag & Analytics (P1)

## LEARN-01 — Chốt quy tắc gỡ câu khỏi danh sách câu yếu

- **Status:** Blocked — cần Product chốt chính sách trước khi implement
- **Owner:** TBD
- **PR:** TBD
- **Description:** Hiện câu sai được cộng dồn vào danh sách câu yếu và chưa có quy tắc đáng tin cậy để gỡ khi học sinh đã nắm được câu đó. Cần chọn ngưỡng thành công trước khi thay đổi thuật toán.
- **Quyết định cần chốt:** Gỡ câu sau một lần trả lời đúng, sau N lần đúng liên tiếp, hay theo ngưỡng đúng trong chế độ ôn; xác định có phân biệt đúng lần đầu với đúng sau khi xem đáp án hay không.
- **DoD:**
  - Product chốt quy tắc và ghi rõ các trường hợp đúng/sai/thử lại.
  - Dữ liệu tiến độ cũ được xử lý tương thích.
  - Câu yếu được thêm/gỡ đúng theo quy tắc đã duyệt.
  - UI số lượng câu cần ôn khớp với thuật toán.
  - Có test cho chuyển trạng thái yếu → đã nắm và trường hợp tiếp tục sai.

## SOCIAL-01 — Thêm công tắc social theo lớp, mặc định fail-closed

- **Status:** Not started
- **Owner:** TBD
- **PR:** TBD
- **Description:** Cho phép nhân viên bật/tắt tin nhắn học sinh theo lớp. Nếu cấu hình thiếu hoặc lỗi truy vấn, tính năng bị tắt. Áp dụng đồng nhất cho presence, gửi, nhận/consume và chế độ xem thử.
- **DoD:**
  - Có cấu hình bật/tắt theo phạm vi lớp/niên khóa đã xác định.
  - Mặc định tắt khi chưa có cấu hình; lỗi đọc cấu hình cũng tắt, không cho gửi/nhận.
  - Backend enforce flag cho mọi API liên quan; ẩn UI không phải lớp bảo vệ duy nhất.
  - Chế độ staff xem thử chỉ hoạt động khi flag của lớp mục tiêu bật và không vượt quyền/mạo danh ngoài quy tắc cho phép.
  - Có test flag bật/tắt, cấu hình lỗi/thiếu, lớp khác, học sinh đang làm bài và staff preview.
  - Có cách vận hành để nhân viên tắt social nhanh khi cần.

## SOCIAL-02 — Giảm nguy cơ mất tin nhắn khi consume

- **Status:** Not started
- **Owner:** TBD
- **PR:** TBD
- **Description:** Hiện RPC claim xóa tin nhắn trước khi client xác nhận đã nhận/render. Đánh giá và thay bằng lease/ack hoặc cơ chế tương đương để lỗi mạng/tab crash không làm mất tin trước TTL.
- **DoD:**
  - Chốt semantics giao nhận, thời hạn lease, retry và acknowledgement.
  - Message không bị xóa vĩnh viễn chỉ vì response consume bị mất trước khi client nhận.
  - Claim đồng thời không trả trùng ngoài chính sách đã chốt.
  - Tin nhắn hết TTL vẫn được dọn.
  - Có migration hardening, test concurrency/retry/ack/expiry và cập nhật API client.

## ANALYTICS-01 — Đánh giá khả năng mở rộng analytics

- **Status:** Not started
- **Owner:** TBD
- **PR:** TBD
- **Description:** Đo chi phí hiện tại của `buildUsageAnalytics()` ở quy mô pilot và xác định ngưỡng cần chuyển aggregation sang database. Chưa tối ưu hóa sớm nếu chưa có số đo.
- **DoD:**
  - Có benchmark hoặc phép đo có thể lặp lại cho khoảng thời gian 30/90/365 ngày với dữ liệu đại diện.
  - Ghi nhận quy mô dữ liệu, thời gian xử lý và bộ nhớ.
  - Có ngưỡng/điều kiện cụ thể để chuyển aggregation sang SQL/view.
  - Nếu ngưỡng đã vượt hoặc latency không đạt yêu cầu, triển khai DB aggregation và xác minh kết quả khớp logic hiện tại.
  - Nếu chưa cần chuyển, ghi quyết định và cách theo dõi ngưỡng trong tương lai.

## SECURITY-01 — Bổ sung bảo vệ đăng nhập và thu hồi session

- **Status:** Not started — xác nhận lại phạm vi trong planning PR 5
- **Owner:** TBD
- **PR:** TBD
- **Description:** Các review ban đầu ghi nhận login chưa có rate limit, session HMAC chưa bị thu hồi khi đổi/reset mật khẩu, và mật khẩu tối thiểu mặc định là 4 ký tự. Các mục này chưa được liệt kê cụ thể trong checklist PR cuối; cần xác nhận đưa vào PR 5 hay backlog bảo mật riêng trước khi triển khai.
- **DoD:**
  - Product/Security chốt chính sách giới hạn đăng nhập theo IP/username và phản hồi khi bị giới hạn.
  - Chốt cơ chế thu hồi session sau đổi/reset mật khẩu (ví dụ `token_version` hoặc kiểm tra `password_changed_at`).
  - Chốt min password length cho pilot và cách xử lý tài khoản/mật khẩu hiện hữu.
  - Có test chống brute-force cơ bản, session cũ sau password change/reset và validation mật khẩu.
  - Rate-limit không tạo khóa tài khoản dễ bị lạm dụng từ chối dịch vụ.

## PEDAGOGY-01 — Bổ sung telemetry sư phạm

- **Status:** Not started — roadmap
- **Owner:** TBD
- **PR:** TBD
- **Description:** Đánh giá nhu cầu theo dõi thời gian trung bình mỗi câu, tỷ lệ bỏ dở và câu hỏi có tỷ lệ sai bất thường để giúp giáo viên phát hiện đề lỗi.
- **DoD:**
  - Product chốt định nghĩa từng chỉ số, cửa sổ thời gian và nhóm dữ liệu.
  - Dữ liệu đầu vào được thu thập tối thiểu và có mục đích sử dụng rõ ràng.
  - Báo cáo phân biệt đủ mẫu và mẫu nhỏ để tránh kết luận sai.
  - Có test cho phép tính và tài liệu giải thích chỉ số.

---

# PR 6 — Documentation Sync (P2)

## DOC-01 — Đồng bộ Overview với hiện trạng MVP và roadmap

- **Status:** Not started
- **Owner:** TBD
- **PR:** TBD
- **Description:** Cập nhật `project_overview.md` sau khi các thay đổi P0/P1 được chốt, phân biệt tính năng đã chạy với khả năng cấu hình/roadmap. Không mô tả Lớp 1–12 và 19 môn như phạm vi MVP đang hoạt động đồng nhất.
- **DoD:**
  - Có mục riêng cho hiện trạng MVP: Lớp 1 và các môn pilot thực tế theo cấu hình triển khai.
  - Tách rõ roadmap Lớp 2–12/19 môn và không mô tả roadmap như tính năng đã phát hành.
  - Ghi rõ cơ chế gán đề MVP hiện tại và quy trình Draft → Review → Approve → Published là phase sau.
  - Mô tả đúng quyền Admin/Teacher, social kill-switch, assignment fail-closed và idempotency sau khi được triển khai.
  - Mọi khẳng định về tính năng được đối chiếu với code/schema đã merge; không đưa thông tin môi trường nhạy cảm vào tài liệu.

---

## Các câu hỏi quyết định còn mở

1. **Weak review:** Cần chốt quy tắc gỡ câu yếu trước `LEARN-01`.
2. **Login/session security:** Cần xác nhận `SECURITY-01` thuộc PR 5 hay mở thành backlog security riêng.
3. **Analytics scale threshold:** Cần thống nhất ngưỡng latency/quy mô dữ liệu cho `ANALYTICS-01`.
4. **Social flag scope:** Cần chốt key/config model cụ thể theo lớp và niên khóa khi thiết kế `SOCIAL-01`.

---

# PR 7 — Admin User Management & Teacher Class Scope

## USER-01 — Tạo tài khoản Admin và giới hạn Teacher theo lớp

- **Status:** In progress — cần áp dụng migration database trước khi bật sử dụng.
- **Owner:** TBD
- **PR:** TBD
- **Description:** Thêm giao diện Admin tạo học sinh, giáo viên và Admin. Tài khoản học sinh được ghi danh vào lớp; giáo viên được gán vào một hoặc nhiều lớp/niên khóa và chỉ có thể xem dữ liệu trong phạm vi đó. Mật khẩu tạm được sinh ngẫu nhiên và bắt buộc đổi ở lần đăng nhập đầu.
- **DoD:**
  - Trang và API tạo user chỉ cho phép Admin; có thể tạo đủ ba vai trò.
  - Tạo tài khoản cùng ghi danh/gán lớp là một transaction; lỗi lớp không để lại tài khoản một phần.
  - Teacher chỉ nhận bootstrap, lớp, học sinh, tracking, comment, social preview và leaderboard thuộc lớp đã phân công.
  - Teacher chỉ được tạo đề cho khối có lớp được phân công; thao tác sửa/xóa/gán đề chỉ hợp lệ với đề do chính Teacher sở hữu và lớp được phân công.
  - Teacher không được tự tạo lớp, đổi niên khóa hệ thống, reset mật khẩu hoặc cấp quyền tài khoản.
  - Mật khẩu tạm không hard-code, chỉ trả về một lần và `must_change_password` được bật; password hash không xuất hiện trong response.
  - Có kiểm tra tự động cho quyền Admin/Teacher, giới hạn lớp và các trường hợp ngoài phạm vi.
  - Migration `20261228_teacher_class_assignments.sql` đã áp dụng thành công trên Supabase trước khi triển khai.
  - **Implementation note:** Đã thêm API/UI và phạm vi teacher ở backend, bảng gán lớp cùng RPC atomic trong schema/migration; cập nhật `project_overview.md`. Chưa có quyền truy cập database để áp dụng migration hoặc xác minh luồng end-to-end.
  - **Validation so far:** Backend/frontend TypeScript checks và ESLint các file thay đổi đạt; backend unit tests đạt 13 files / 40 tests; production builds của backend và frontend đạt. Có test cho phép giao lớp của quiz theo khối, lớp và niên khóa; vẫn cần áp dụng/xác minh migration trên Supabase trước khi đánh dấu hoàn tất.
