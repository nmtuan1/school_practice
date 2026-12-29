# Project Overview - Hệ thống luyện thi và ôn tập

## 1. Tổng quan ứng dụng

Ứng dụng là một nền tảng web để học sinh Lớp 1 đến Lớp 12 luyện tập theo khối lớp, môn học, niên khóa và lớp học. Mỗi học sinh đăng nhập bằng tài khoản do nhà trường cấp, chọn đề luyện tập, làm bài, xem kết quả, ôn lại câu sai và theo dõi tiến độ. Giáo viên/quản trị có thể quản lý học sinh, niên khóa, lớp học, đề thi, trạng thái làm bài, trao đổi với học sinh và xem thống kê sử dụng.

Ứng dụng có ba trải nghiệm chính:

- Học sinh: làm bài, xem lịch sử, xem tiến độ, nhận sao, trao đổi với thầy cô và tương tác với bạn cùng lớp.
- Giáo viên: xem giao diện luyện tập của học sinh, theo dõi đề, gửi lời nhắc, bình luận và xem phân tích lớp.
- Quản trị: cấu hình hệ thống, quản lý người dùng và dữ liệu học tập, tạo/sửa đề, gắn đề cho niên khóa/lớp và chuyển niên khóa.

Ứng dụng hỗ trợ giao diện tiếng Việt cho phần điều hướng và phản hồi học tập, đồng thời giữ tiếng Anh trong nội dung và giao diện luyện tập môn Tiếng Anh.

---

## 2. Công nghệ và kiến trúc

### 2.1. Frontend

- Next.js 15 sử dụng App Router.
- React 19 và TypeScript.
- Tailwind CSS cho bố cục và giao diện.
- Lucide React cho biểu tượng.
- Quản lý phiên và dữ liệu ứng dụng qua React Context trong `web/src/lib/store.tsx`.
- Gọi API Next.js qua các đường dẫn `/api/*`; frontend không truy cập trực tiếp Supabase để đọc hoặc ghi dữ liệu nhạy cảm.
- PDF được tạo trên trình duyệt bằng `pdfmake`.
- Tiến độ bài làm được lưu tạm trên `localStorage` để có thể tiếp tục sau khi mở lại trang.

### 2.2. Backend

- Backend là một Next.js API service chạy riêng trên cổng 3001.
- Xác thực dùng tài khoản `username + password` tự quản lý, không yêu cầu email.
- Phiên đăng nhập lưu trong HttpOnly Cookie.
- Mật khẩu được băm bằng bcrypt hoặc `pgcrypto`.
- API kiểm tra phiên và phân quyền học sinh, giáo viên, quản trị.
- Next.js frontend proxy `/api/*` tới backend để cookie và phiên dùng cùng origin.
- Dữ liệu vận hành được truy xuất hoặc ghi qua Supabase server client bằng `SUPABASE_SECRET_KEY`; khóa bí mật không đưa xuống browser.

### 2.3. Cơ sở dữ liệu

- Supabase PostgreSQL.
- Supabase Schema chính nằm trong `Datable/DB_schema.sql`.
- Các migration nằm trong `Datable/migrations/`.
- Row Level Security được bật cho toàn bộ bảng dữ liệu.
- Các hàm PostgreSQL dùng cho thao tác ghi kết quả theo từng lượt hoặc theo lô.
- Kiểu dữ liệu dùng chung được đặt trong `@hocvui/datatable`.

---

## 3. Danh mục môn học

Ứng dụng hỗ trợ 19 mã môn trong hệ thống:

1. `toan` - Toán
2. `tieng-viet` - Tiếng Việt
3. `van-hoc` - Văn học
4. `tieng-anh` - Tiếng Anh
5. `am-nhac` - Âm nhạc
6. `my-thuat` - Mỹ thuật
7. `dao-duc` - Đạo đức
8. `gdcd` - Giáo dục công dân
9. `ai-digital` - AI & Digital
10. `lich-su` - Lịch sử
11. `dia-li` - Địa lý
12. `vat-li` - Vật lý
13. `hoa-hoc` - Hóa học
14. `sinh-hoc` - Sinh học
15. `cong-nghe` - Công nghệ
16. `ky-thuat` - Kỹ thuật
17. `giao-duc-the-chat` - Giáo dục thể chất
18. `hoat-dong-trai-nghiem` - Hoạt động trải nghiệm
19. `kien-thuc-chung` - Kiến thức chung

Admin có thể cấu hình bật/tắt từng môn theo từng khối lớp. Một môn chỉ hiển thị hoặc có thể làm bài khi khối lớp và môn đó đang được bật.

---

## 4. Tính năng xác thực và tài khoản

### 4.1. Đăng nhập

- Đăng nhập bằng `username` và `password`.
- Hỗ trợ nút hiện/ẩn mật khẩu.
- Hỗ trợ tùy chọn ghi nhớ phiên đăng nhập.
- Kiểm tra tài khoản tồn tại, đang hoạt động và mật khẩu đúng.
- Tài khoản sai hoặc bị khóa không được đăng nhập.
- Ghi nhận thời điểm đăng nhập gần nhất.
- Sau khi đăng nhập, ứng dụng tự tải bootstrap dữ liệu theo vai trò:
  - Học sinh: dữ liệu cá nhân, niên khóa/lớp, đề được gán, lượt làm bài và thông tin tương tác.
  - Giáo viên/quản trị: danh sách người dùng, lớp, niên khóa và dữ liệu quản trị.

### 4.2. Đăng xuất

- Xóa phiên đăng nhập ở backend.
- Xóa trạng thái người dùng trên frontend.
- Điều hướng về trang đăng nhập.

### 4.3. Hồ sơ cá nhân

Tài khoản có trang `/profile` với các chức năng:

- Xem họ tên, tên đăng nhập, khối, lớp và vai trò.
- Xem tổng số sao dành cho tài khoản học sinh.
- Chọn và lưu ảnh đại diện emoji.
- Thay đổi mật khẩu bằng mật khẩu hiện tại và mật khẩu mới.
- Kiểm tra độ dài tối thiểu mật khẩu theo cấu hình hệ thống.
- Kiểm tra mật khẩu xác nhận phải khớp mật khẩu mới.
- Hiển thị cảnh báo nếu tài khoản đang bắt buộc đổi mật khẩu tạm.

### 4.4. Tài khoản tạm và đổi mật khẩu bắt buộc

- Tài khoản được tạo mới nhận mật khẩu tạm ngẫu nhiên do backend sinh.
- Trường `must_change_password` cho biết tài khoản đang bắt buộc đổi mật khẩu.
- Người dùng phải đổi mật khẩu tạm khi đăng nhập lần đầu.
- Trong thời gian này, backend chỉ cho phép bootstrap tối thiểu, đăng xuất và đổi mật khẩu; các API khác bị từ chối.
- Admin có thể cấp lại mật khẩu tạm cho học sinh; mật khẩu chỉ được trả về để hiển thị một lần.
- Mật khẩu được hash và lưu phía backend; API không trả `password_hash` cho browser.

### 4.5. Quản lý tài khoản bởi Admin

Trang `/admin/users` chỉ dành cho Admin và hỗ trợ tạo:

- Học sinh, gắn vào một lớp/niên khóa hiện có.
- Giáo viên, gán một hoặc nhiều lớp/niên khóa; phạm vi dữ liệu và thao tác của giáo viên được giới hạn theo các lớp này.
- Admin mới; chỉ Admin hiện hữu mới có thể tạo thêm Admin.

Quá trình tạo tài khoản và ghi danh/gán lớp được thực hiện atomically trong database. Trang hiển thị mật khẩu tạm một lần sau khi tạo thành công. Tên đăng nhập được chuẩn hóa chữ thường và kiểm tra trùng ở database.

---

## 5. Tính năng dành cho học sinh

## 5.1. Trang chủ học tập

Trang `/dashboard` là trung tâm điều hướng của học sinh.

- Chọn khối lớp từ Lớp 1 đến Lớp 12.
- Khối chưa được Admin kích hoạt sẽ bị khóa.
- Chọn môn học trong khối đang được kích hoạt.
- Hiển thị biểu tượng, màu sắc, tên và phần mô tả ngắn cho từng môn.
- Hiển thị tiến độ của từng môn:
  - Số lượt làm bài.
  - Số đề đã hoàn thành.
  - Độ chính xác.
  - Số sao.
- Nút ôn câu hay sai theo môn.
- Hiển thị nút học/làm bài cho đề đã được gán.
- Hỗ trợ chế độ xem thử của Admin/Giáo viên.
- Trong chế độ xem thử, lượt làm bài không được lưu vào kết quả của học sinh.

Nếu tài khoản học sinh được ghi danh trong nhiều ngữ cảnh, ứng dụng sử dụng niên khóa và lớp học hiện tại để lọc đề, lượt làm bài và tiến độ.

## 5.2. Danh sách đề theo môn

Trang `/subjects/[subject]` hiển thị danh sách đề luyện tập thuộc môn và khối hiện tại.

- Lọc đề theo khối lớp.
- Chỉ hiển thị đề đã phát hành và phù hợp gán niên khóa/lớp.
- Hiển thị tên chuyên đề, mô tả, số câu và trạng thái đã làm/chưa làm.
- Hiển thị tổng độ chính xác của môn.
- Hiển thị tổng sao đạt được và số đề đã hoàn thành.
- Hiển thị thông báo nếu đề hoặc môn đang bị khóa.
- Cho phép làm lại đề đã hoàn thành.
- Cho phép vào chế độ ôn câu hay sai.
- Hiển thị dấu hiệu nếu đề đã có phản hồi của thầy cô.
- Học sinh có thể xuất đề thành PDF.
- Giáo viên/quản trị có thể xuất PDF kèm đáp án để làm tài liệu giảng dạy.

## 5.3. Chế độ làm bài

Trang `/quiz/[quizId]` là màn hình làm bài trung tâm.

### Chế độ câu hỏi

Ứng dụng hỗ trợ năm loại câu hỏi:

1. Trắc nghiệm một đáp án (`multiple_choice`)
2. Trắc nghiệm nhiều đáp án (`multiple_select`)
3. Đúng/Sai (`true_false`)
4. Điền trống (`fill_blank`)
5. Nối cặp (`matching`)

Mỗi câu hỏi có thể có:

- Nội dung câu hỏi.
- Giai đoạn minh họa bằng emoji.
- Hình ảnh.
- Các lựa chọn hoặc cặp nối.
- Ngôn ngữ đọc bằng giọng nói.
- Gợi ý.
- Giải thích đáp án.
- Đáp án đúng hoặc danh sách đáp án đúng.

### Trải nghiệm làm bài

- Thanh tiến trình hiển thị câu hiện tại và tổng số câu.
- Hiển thị nội dung câu hỏi theo từng câu để giảm nhiễu.
- Lưu đáp án và thứ tự lựa chọn để hạn chế thay đổi ngẫu nhiên.
- Cung cấp bàn phím số hoặc bàn phím chữ cho câu điền trống.
- Câu nối cặp có khả năng chọn trái rồi chọn phải.
- Có đường nối trực quan giữa cặp đã ghép.
- Tự hạ tầng trạng thái khi ghép sai để học sinh thử lại.
- Trả lời lần đầu được tính vào điểm.
- Vẫn cho phép thử lại sau khi sai để khuyến khích học tập.
- Mỗi câu có thể hiển thị gợi ý nếu được Admin bật.
- Sau khi trả lời, ứng dụng hiển thị phản hồi đúng/sai và giải thích.
- Có thể nghe lại đáp án hoặc nghe nội dung câu hỏi.
- Có hộp thoại xác nhận trước khi thoát bài.

### Text-to-Speech

- Sử dụng Web Speech API của trình duyệt.
- Đọc câu hỏi bằng ngôn ngữ của môn (`vi-VN` hoặc `en-US`).
- Cấu hình `enableTts` cho biết tính năng đọc có được bật hay không.
- Có xử lý khi trình duyệt không hỗ trợ speech synthesis hoặc chưa có giọng đọc phù hợp.
- Có thể đọc gợi ý và phần giải thích theo ngữ cảnh câu hỏi.

### Đồng hồ

- Đồng hồ đếm thời gian có thể được ẩn hoặc hiện theo cấu hình `showTimer`.
- Mặc định không có đồng hồ đếm ngược để tránh tạo áp lực cho học sinh nhỏ tuổi.
- Thời gian làm bài vẫn được ghi lại để thống kê số giây hoàn thành.

### Tiếp tục tiến độ

- Tiến độ làm bài được lưu trong `localStorage` theo tài khoản, đề và chế độ ôn.
- Có thể khôi phục câu hiện tại, đáp án đã nhập và thứ tự lựa chọn.
- Có tùy chọn bắt đầu lại nếu muốn.
- Hiển thị cảnh báo nếu trình duyệt không thể lưu tiến độ.
- Dữ liệu tiến độ trên thiết bị không được xem là kết quả chính thức cho đến khi bài được nộp.

## 5.4. Kết quả bài làm

Trang `/quiz/[quizId]/result` hiển thị sau khi hoàn thành bài.

- Tổng số câu đúng.
- Tổng số câu trong đề.
- Độ chính xác theo phần trăm.
- Số sao đạt được từ 0 đến 3 sao.
- Danh sách câu sai.
- Nút làm lại toàn bộ đề.
- Nút mở chế độ ôn câu hay sai.
- Nút quay lại môn học.
- Hiển thị phần trao đổi với thầy cô nếu đề đã có phản hồi.
- Lưu kết quả thông qua API; không chỉ lưu ở frontend.
- Nộp theo từng đề hoặc theo lô nhiều đề bằng `record_quiz_attempt_batch`.
- Cập nhật:
  - `quiz_attempts`.
  - Tổng sao của học sinh.
  - Tiến độ theo môn.
  - Danh sách câu yếu/câu sai.
  - Phiên theo dõi trạng thái làm bài.

## 5.5. Ôn câu hay sai

- Hệ thống lấy câu hỏi sai từ các lượt làm bài trước.
- Chỉ giữ câu chưa được trả lời đúng trong lịch sử.
- Trang môn học có thể tạo một bộ câu ôn từ nhiều đề của môn.
- Chế độ ôn được mở bằng đường dẫn `?weak=1`.
- Sau khi bài ôn hoàn thành, hệ thống lưu kết quả theo từng đề nguồn.
- Có thể hiển thị câu sai trong màn hình kết quả và lịch sử.

## 5.6. Lịch sử học tập

Trang `/history` cung cấp nhật ký học tập cá nhân.

- Hiển thị tổng số lần làm bài.
- Hiển thị độ chính xác tổng hợp.
- Hiển thị tổng sao.
- Hiển thị môn có độ chính xác cao nhất.
- Lọc lịch sử theo môn.
- Lọc lịch sử theo niên khóa.
- Hiển thị điểm, tỷ lệ đúng, số sao, thời gian hoàn thành và thời lượng làm bài.
- Hiển thị tên đề.
- Hiển thị trạng thái có câu sai.
- Cho phép mở lại kết quả.
- Cho phép làm lại đề.
- Cho phép xem hoặc trả lời cuộc trao đổi riêng theo từng lượt làm bài.
- Hiển thị cuộc trao đổi chung với thầy cô.

## 5.7. Tiến độ và thống kê cá nhân

- Tính độ chính xác có trọng số bằng số câu đúng trên tổng số câu của tất cả lần làm.
- Tính số đề đã hoàn thành.
- Tính số sao đã nhận theo từng môn.
- Lưu `weak_question_ids` để hỗ trợ ôn lại.
- Lưu `last_practiced_at`.
- Hiển thị nhanh trên dashboard và môn học.
- Học sinh có thể xem lịch sử theo từng niên khóa.

## 5.8. Nhắn tin và tương tác xã hội

Ứng dụng có tính năng tương tác nhẹ giữa bạn cùng lớp.

- Hiển thị bạn cùng lớp đang online.
- Phân biệt trạng thái đang online và đang làm bài.
- Gửi lời chào nhanh.
- Mở hộp soạn tin nhắn ngắn.
- Tin nhắn giới hạn tối đa 200 ký tự.
- Chỉ nhắn cho học sinh đang cùng khối và cùng lớp.
- Chỉ tìm người nhận trong cửa sổ online.
- Nếu người nhận đang làm bài, tin nhắn được đánh dấu là sẽ hiện sau khi nộp bài.
- Tin nhắn có thời hạn và tự hết hạn.
- Thông báo trong ứng dụng hiển thị tin nhắn nhận và trạng thái gửi.
- Có giới hạn tần suất gửi để tránh spam.
- Có giới hạn số tin nhắn chờ cho người nhận.
- Thông báo tạm thời có thể bị đóng bằng nút đóng hoặc tự biến mất.
- Phần tương tác hỗ trợ cả chế độ giáo viên/quản trị xem thử hồ sơ học sinh.
- Tài khoản xem thử không sử dụng danh tính người gửi là Admin/Giáo viên khi gửi cho cùng lớp; hệ thống lấy ngữ cảnh học sinh đang xem thử.

## 5.9. Bảng vinh danh trong lớp

- Ba bảng xếp hạng:
  - Nhiều sao nhất.
  - Làm nhiều đề nhất.
  - Tỉ lệ đúng cao nhất.
- Có bảng xếp hạng tổng và bảng xếp hạng theo tuần.
- Đưa học sinh lên các vị trí nhất, nhì, ba.
- Cho phép xem lại hạng một học sinh cụ thể.
- Dữ liệu được tính theo lớp và khối của tài khoản.

## 5.10. Lời nhắc làm bài

- Học sinh nhận lời nhắc do thầy cô/tài khoản quản trị gửi.
- Lời nhắc hiển thị trên dashboard kèm tên đề và thông điệp.
- Học sinh có thể bỏ qua lời nhắc.
- Nhắc lại đề đã gán hoặc chưa hoàn thành.
- Sau khi bỏ qua, lời nhắc không còn hiển thị trong danh sách đang hoạt động.

---

## 6. Tính năng dành cho giáo viên và quản trị

## 6.1. Phân quyền nhân viên

- Vai trò `admin` có toàn quyền quản trị.
- Vai trò `teacher` chỉ truy cập dữ liệu học sinh, lớp, niên khóa và đề được gán trong các lớp được phân công.
- Cả Admin và giáo viên đều vào được các màn hình quản trị.
- Một số API nghiệp vụ chỉ cho phép `admin`; các API xem theo dõi, tra cứu và tương tác nhân viên cho phép cả `admin` và `teacher`.
- Giáo viên chỉ được sửa/xóa/gán đề do chính họ sở hữu; Admin có thể quản lý mọi đề.
- Học sinh không thể truy cập các trang quản trị.

## 6.2. Bảng điều khiển học sinh dưới góc nhìn nhân viên

Giáo viên/quản trị có thể:

- Chọn học sinh để xem dashboard giống học sinh.
- Chọn khối, niên khóa và lớp thuộc phạm vi được phân công để xem thử nội dung.
- Xem tiến độ, đề, lượt làm bài và lời nhắc của học sinh.
- Trao đổi trực tiếp trong từng đề hoặc theo tiến độ chung.
- Làm bài ở chế độ xem thử mà không lưu kết quả học sinh.

## 6.3. Quản lý học sinh

Trang `/admin/students` cung cấp:

- Danh sách học sinh theo niên khóa và lớp.
- Tìm kiếm và sắp xếp học sinh theo thứ hạng/lớp.
- Thêm học sinh mới với:
  - Họ tên.
  - Tên đăng nhập.
  - Khối lớp.
  - Tên lớp.
  - Niên khóa.
  - Avatar.
- Ghi danh học sinh vào lớp thuộc niên khóa.
- Tạo tài khoản học sinh, giáo viên và Admin ở trang `/admin/users`.
- Chọn một hoặc nhiều lớp được phân công khi tạo giáo viên.
- Kiểm tra tên đăng nhập bị trùng.
- Reset mật khẩu học sinh về mật khẩu tạm.
- Đánh dấu tài khoản cần đổi mật khẩu.
- Xem thời điểm đăng nhập gần nhất.
- Xem số lượt làm bài, số đề đã hoàn thành và độ chính xác.
- Xem biểu đồ thống kê học sinh.
- Xem bảng xếp hạng trong lớp.

Trang chi tiết `/admin/students/[userId]` hỗ trợ:

- Xem hồ sơ học sinh.
- Xem lịch sử làm bài.
- Xem tiến độ từng môn.
- Gửi/đọc bình luận theo từng lượt làm bài.
- Gửi/đọc bình luận chung.
- Học sinh có thể trả lời bình luận trong cùng luồng hội thoại.

## 6.4. Giao tiếp thầy cô - học sinh

- Có hai loại cuộc trao đổi:
  - Theo toàn bộ tiến độ học sinh.
  - Theo một lượt làm bài cụ thể.
- Admin/Giáo viên có thể gửi bình luận.
- Học sinh có thể trả lời.
- Tin nhắn lưu trong `student_comment_messages`.
- Có thể dùng trong dashboard học sinh, lịch sử và trang theo dõi đề.
- Nội dung bình luận không ghi đè kết quả bài làm.

## 6.5. Theo dõi trạng thái làm bài

Trang `/admin/tracking` cho phép theo dõi từng bộ đề theo thời gian thực gần đúng.

- Chọn bộ đề đã phát hành theo môn và lớp.
- Tự làm mới dữ liệu khoảng 5 giây/lần.
- Trạng thái học sinh:
  - Chưa làm.
  - Đang làm.
  - Đã làm xong.
- Hiển thị phần trăm tiến độ.
- Hiển thị thời điểm bắt đầu và lần heartbeat gần nhất.
- Hiển thị thời lượng, điểm và số câu khi đã hoàn thành.
- Hiển thị danh sách câu sai.
- Hiển thị chi tiết đáp án đã lưu.
- Lọc học sinh theo niên khóa và lớp.
- Sắp xếp học sinh theo trạng thái và thời gian.
- Gửi lời nhắc cho từng học sinh hoặc nhiều học sinh cùng lúc.
- Tránh hiển thị nút nhắc nếu học sinh đã nhận lời nhắc gần đây.
- Trao đổi với học sinh về kết quả ngay trong màn hình theo dõi.

Phiên theo dõi được lưu trong `quiz_tracking_sessions`. Nếu migration theo dõi chưa được áp dụng, API có cơ chế tạm thời trả về trạng thái không khả dụng thay vì làm sập trang.

## 6.6. Dashboard giám sát sử dụng

Trang `/admin/monitor` là trang phân tích vận hành.

- Chọn niên khóa.
- Chọn khối lớp.
- Chọn lớp cụ thể.
- Chọn khoảng thời gian 30, 90 hoặc 365 ngày.
- Hiển thị số học sinh.
- Hiển thị số học sinh đang hoạt động.
- Hiển thị số lượt làm bài.
- Hiển thị số tài khoản mới.
- Hiển thị độ chính xác trung bình.
- Tính DAU, WAU, MAU theo chuẩn cửa sổ hoạt động.
- Hiển thị biểu đồ xu hướng hoạt động theo ngày.
- Hiển thị phễu hoạt động.
- Hiển thị tỷ lệ retention.
- Hiển thị thống kê theo từng lớp.
- Hiển thị thống kê tham gia theo môn.
- Tính số đề đang gán, số đề có học sinh hoàn thành và tỷ lệ bao phủ.
- Tính mức hoàn thành theo từng bucket:
  - Chưa làm.
  - Làm một phần.
  - Hoàn thành.
- Hiển thị số học sinh từng làm từng đề.
- Hỗ trợ dữ liệu niên khóa đang chạy hoặc niên khóa đã chốt.
- Có thể làm mới dữ liệu thủ công.

## 6.7. Quản lý bộ đề

Trang `/admin/quizzes` cho phép quản lý kho đề.

- Xem bộ đề theo khối, môn và trạng thái phát hành.
- Tạo bộ đề mới.
- Sửa tên đề, chuyên đề, mô tả và câu hỏi.
- Xóa bộ đề chưa có lượt làm; thao tác xóa đồng thời gỡ các phân công đề liên quan.
- Không cho xóa bộ đề đã có lượt làm để bảo toàn lịch sử học tập.
- Xuất PDF đề thi.
- Mở bộ đề trong chế độ xem thử học sinh.
- Quản lý phiên bản đề qua `bank_id` và `version`.
- Giữ mã đề duy nhất và tăng số thứ tự hiển thị.
- Tự gán đề mới vào niên khóa hiện tại ở mức khối lớp.
- Hoàn tác đề vừa tạo nếu bước gán đề thất bại.

Trang `/admin/quiz-builder` cung cấp giao diện tạo đề trực quan:

- Chọn khối lớp và môn.
- Nhập tên đề và chuyên đề.
- Thêm/xóa câu hỏi.
- Chọn giữa năm loại câu hỏi.
- Nhập gợi ý, giải thích và hình ảnh.
- Chọn đáp án đúng.
- Cấu hình bàn phím số hoặc chữ cho điền trống.
- Cấu hình ngân hàng từ cho điền trống.
- Tạo nhiều cặp nối.
- Xem trước câu hỏi.
- Kiểm tra dữ liệu trước khi lưu.

### Kiểm tra dữ liệu bộ đề

- Đề phải có từ 1 đến 50 câu.
- Tên đề phải đủ ký tự.
- Chuyên đề không được trống.
- Nội dung câu hỏi không được trống.
- Mỗi câu trắc nghiệm cần ít nhất hai lựa chọn.
- Đáp án đúng phải thuộc danh sách lựa chọn.
- Câu nhiều đáp án phải có ít nhất một đáp án đúng.
- Câu điền trống phải có đáp án.
- Ngân hàng từ không được trùng và phải chứa đáp án đúng.
- Cặp nối phải có cả nội dung trái và phải, không trùng cặp.
- Đường dẫn ảnh phải thuộc danh mục hình ảnh được phép.
- Giải thích có giới hạn độ dài.
- Mã câu không được trùng trong cùng đề.

## 6.8. Gán đề cho niên khóa và lớp

- Gán một bộ đề cho niên khóa hiện tại.
- Gán theo khối lớp.
- Gán theo lớp cụ thể.
- Gán cho toàn bộ khối hoặc một lớp trong khối.
- Bật/tắt phát hành gán đề.
- Thiết lập thời điểm bắt đầu phát hành.
- Thiết lập thời điểm kết thúc phát hành.
- Kiểm tra bộ đề thuộc đúng khối lớp.
- Kiểm tra lớp thuộc đúng niên khóa và khối.
- Kiểm tra thời gian kết thúc lớn hơn thời gian bắt đầu.

## 6.9. Quản lý niên khóa và ghi danh

- Tạo niên khóa theo định dạng `YYYY-YYYY`.
- Thiết lập ngày bắt đầu và ngày kết thúc.
- Có duy nhất một niên khóa hiện tại.
- Tạo lớp học theo khối và tên lớp trong niên khóa.
- Ghi danh học sinh vào lớp.
- Cập nhật ngữ cảnh khối/lớp theo niên khóa.
- Chuyển học sinh sang niên khóa mới.
- Đề xuất khối mới bằng khối nguồn cộng 1, giới hạn tối đa Lớp 12.
- Cho phép Admin xác nhận từng học sinh trước khi ghi danh.
- Có thể lọc học sinh theo lớp nguồn.
- Có thể đồng bộ grade trong hồ sơ người dùng hoặc chỉ cập nhật lớp/ghi danh.
- Sau chuyển niên khóa, niên khóa đích có thể được đặt làm niên khóa hiện tại.

## 6.10. Cấu hình hệ thống

Trang `/admin/settings` quản lý các cấu hình trong `app_settings`.

### Cấu hình khối lớp

- Bật/tắt từng khối từ Lớp 1 đến Lớp 12.
- Chỉ khối đã bật mới xuất hiện trong thanh chọn khối.

### Cấu hình môn học theo khối

- Bật/tắt từng môn cho từng khối.
- Cấu hình môn mặc định theo cấp độ học tập.
- Các đề/đường dẫn môn bị khóa nếu môn hoặc khối bị tắt.

### Cấu hình bộ làm bài

- `showTimer`: hiện/ẩn đồng hồ.
- `allowHint`: cho phép xem gợi ý.
- `enableTts`: cho phép đọc câu hỏi bằng giọng nói.
- `minPasswordLength`: độ dài mật khẩu tối thiểu.

### Cấu hình người dùng

- Xem danh sách học sinh.
- Thêm tài khoản.
- Reset mật khẩu.
- Xem avatar, lớp, khối và lần đăng nhập gần nhất.
- Xem tiến độ học tập.
- Lọc theo niên khóa và lớp.

## 6.11. Analytics và báo cáo

- Thống kê lượt làm bài theo học sinh.
- Thống kê số đề đã hoàn thành.
- Thống kê độ chính xác.
- Sắp xếp học sinh theo thứ hạng trong lớp.
- Biểu đồ hoạt động học sinh.
- Báo cáo tham gia theo môn.
- Báo cáo phễu DAU/WAU/MAU.
- Báo cáo retention.
- Báo cáo bao phủ đề.
- Bộ lọc theo niên khóa, lớp, khối và khoảng thời gian.

---

## 7. Cấu trúc dữ liệu chính

### 7.1. Người dùng

Bảng `public.users` lưu:

- ID và tên đăng nhập.
- Mật khẩu đã băm.
- Họ tên.
- Avatar emoji.
- Khối và tên lớp.
- Vai trò `student`, `teacher` hoặc `admin`.
- Tổng sao.
- Trạng thái hoạt động.
- Trạng thái bắt buộc đổi mật khẩu.
- Thời điểm đổi mật khẩu.
- Thời điểm đăng nhập và tạo/cập nhật.

### 7.2. Niên khóa và lớp

- `academic_years`: mã niên khóa, ngày bắt đầu/kết thúc và niên khóa hiện tại.
- `class_sections`: khối, tên lớp và niên khóa của lớp.
- `student_enrollments`: ghi danh học sinh vào một lớp trong một niên khóa.
- `teacher_class_assignments`: gán giáo viên vào lớp và niên khóa được phụ trách.

### 7.3. Bộ đề

Bảng `public.quizzes` lưu:

- Mã đề.
- Bank ID và phiên bản.
- Khối và môn.
- Chuyên đề.
- Tên, mô tả.
- Mảng câu hỏi JSON.
- Số câu.
- Thứ tự hiển thị.
- Trạng thái phát hành.
- Người tạo.

Bảng `quiz_assignments` lưu gán đề theo niên khóa, khối và lớp, kèm thời gian phát hành.

### 7.4. Lượt làm bài

Bảng `public.quiz_attempts` lưu:

- Học sinh.
- Bộ đề.
- Khối và môn.
- Điểm.
- Tổng câu.
- Tỷ lệ chính xác.
- Số sao.
- Thời lượng.
- Danh sách câu sai.
- Snapshot đáp án.
- Niên khóa, lớp và lần ghi danh.
- Thời gian hoàn thành.

### 7.5. Tiến độ

Bảng `public.user_subject_progress` lưu tiến độ tổng hợp theo học sinh, khối và môn:

- Số lượt.
- Số đề hoàn thành.
- Độ chính xác cao nhất.
- Tổng sao.
- Danh sách câu yếu.
- Lần luyện gần nhất.

### 7.6. Theo dõi và nhắc bài

- `quiz_tracking_sessions`: trạng thái, tiến độ, thời gian bắt đầu và heartbeat.
- `quiz_reminders`: lời nhắc làm bài và thời điểm bị bỏ qua.
- `student_presence_sessions`: trạng thái online, session và trạng thái đang làm bài.

### 7.7. Tương tác

- `student_comment_messages`: trao đổi thầy cô/học sinh.
- `student_social_messages`: tin nhắn ngắn giữa bạn cùng lớp.
- `student_social_rate_limits`: giới hạn tần suất gửi tin nhắn.

### 7.8. Cấu hình

Bảng `public.app_settings` lưu các key theo JSON:

- `enabled_grades`.
- `grade_subjects`.
- `grade_1_subjects` để tương thích cấu hình cũ.
- `quiz_player_config`.
- Cấu hình niên khóa hiện tại nếu được tạo.

---

## 8. Chuẩn dữ liệu câu hỏi

Câu hỏi được lưu trong JSONB và được chuẩn hóa thành các kiểu sau.

### 8.1. Trắc nghiệm một đáp án

- `id`
- `type: "multiple_choice"`
- `prompt`
- `stage`
- `imageUrl`
- `hint`
- `explanation`
- `speechLang`
- `options: [{ id, label }]`
- `correctOptionId`

### 8.2. Trắc nghiệm nhiều đáp án

- `id`
- `type: "multiple_select"`
- `options`
- `correctOptionIds`
- Các trường chung khác.

### 8.3. Đúng/Sai

- `type: "true_false"`
- `correct: boolean`

### 8.4. Điền trống

- `type: "fill_blank"`
- `correctAnswer`
- `keypad: "number" | "letter"`
- `wordBank` tùy chọn.

### 8.5. Nối cặp

- `type: "matching"`
- `pairs: [{ left, right, sentence? }]`
- `subType` tùy chọn.

---

## 9. Luồng nghiệp vụ chính

### 9.1. Luồng học sinh làm bài

1. Đăng nhập.
2. Chọn niên khóa/lớp theo ngữ cảnh tài khoản.
3. Chọn khối lớp.
4. Chọn môn.
5. Chọn đề được phát hành.
6. Trang làm bài ghi trạng thái bắt đầu.
7. Trả lời từng câu.
8. Hệ thống lưu heartbeat mỗi 15 giây.
9. Tiến độ được lưu tạm trên trình duyệt.
10. Hoàn thành bài.
11. Ghi kết quả qua API batch hoặc API từng lượt.
12. Cập nhật điểm, sao, câu sai và tiến độ.
13. Chuyển tới trang kết quả.
14. Có thể ôn câu sai hoặc làm lại.

### 9.2. Luồng giáo viên theo dõi

1. Chọn lớp và bộ đề.
2. Hệ thống tải danh sách học sinh.
3. Cộng dồn phiên làm bài và lượt làm hoàn thành.
4. Tự làm mới trạng thái mỗi 5 giây.
5. Gửi lời nhắc cho học sinh cần làm.
6. Đọc đáp án và câu sai.
7. Gửi phản hồi hoặc trao đổi.

### 9.3. Luồng tạo đề

1. Giáo viên/quản trị mở Quiz Builder.
2. Chọn khối và môn.
3. Nhập tiêu đề/chuyên đề/mô tả.
4. Thêm câu theo dạng mong muốn.
5. Xem trước và kiểm tra dữ liệu.
6. Lưu đề phát hành.
7. Tự gán đề vào niên khóa hiện tại ở mức khối.
8. Học sinh thấy đề trong danh sách nếu đề phù hợp và được gán.

### 9.4. Luồng chuyển niên khóa

1. Admin chọn niên khóa nguồn.
2. Tạo hoặc chọn niên khóa đích.
3. Chọn học sinh cần chuyển.
4. Xác nhận khối/lớp đích.
5. Ghi danh vào lớp đích.
6. Cập nhật grade/lớp trong hồ sơ người dùng nếu được chọn.
7. Đặt niên khóa đích làm niên khóa hiện tại.
8. Các lần làm mới lưu vào ngữ cảnh niên khóa mới.

---

## 10. Bảo mật và kiểm soát truy cập

- Dữ liệu nhạy cảm không truy cập trực tiếp từ browser bằng Supabase anon key.
- API kiểm tra phiên trước khi trả dữ liệu.
- Học sinh chỉ truy cập dữ liệu và lượt làm của chính mình.
- Admin truy cập dữ liệu quản trị; giáo viên chỉ truy cập các lớp được phân công. Quy tắc này được kiểm tra ở API, không chỉ ở UI.
- Giáo viên không thể sửa/xóa/gán đề do giáo viên khác sở hữu.
- Không trả `password_hash` trong API response.
- Mật khẩu reset hoặc đổi đều qua backend.
- Mật khẩu mặc định tạm phải đổi khi đăng nhập lần đầu.
- API ghi kết quả kiểm tra:
  - Vai trò học sinh.
  - Khối lớp.
  - Đề đã phát hành.
  - Đề được gán cho niên khóa/lớp.
  - Môn và khối đang bật.
- Gán đề, update settings và reset mật khẩu đều được thực hiện qua API.
- Row Level Security được bật cho các bảng chính.
- Một số RPC ghi dữ liệu bị khóa khỏi `PUBLIC`, `anon` và `authenticated`; chỉ backend/service_role được phép thực thi.
- API nhập JSON có kiểm tra kiểu dữ liệu, độ dài và giá trị hợp lệ.

---

## 11. Giao diện và trải nghiệm người dùng

- Thiết kế thân thiện trẻ em với emoji, màu sắc và bố cục rõ ràng.
- Nút chức năng lớn và dễ chạm.
- Bố cục thích ứng màn hình điện thoại, máy tính bảng và desktop.
- Thanh điều hướng riêng cho học sinh và nhân viên.
- Phản hồi đúng/sai, sao và lời khích lệ trực quan.
- Hộp thoại xác nhận thoát bài.
- Nút lớn cho trẻ Lớp 1.
- Nội dung Tiếng Anh được đọc bằng giọng tiếng Anh.
- Nội dung tiếng Việt dùng ngôn ngữ ngắn gọn, thân thiện.
- Có trạng thái loading, empty state và lỗi khi API thất bại.
- Bảng và biểu đồ hỗ trợ cuộn ngang trên màn hình nhỏ.
- Không dùng đồng hồ đếm ngược mặc định.

---

## 12. Test và xác minh

Dự án có unit test với Vitest ở cả frontend và backend.

### Frontend test

- Chuẩn hóa và kiểm tra đáp án.
- Lọc môn và đề.
- Ôn câu hay sai.
- Sắp xếp tracking.
- Xếp hạng học sinh.
- Định dạng thời gian đăng nhập.
- Kiểm tra URL hình ảnh câu hỏi.
- Tính điểm và sao.

### Backend test

- Academic year.
- Validation câu hỏi.
- Validation hình ảnh câu hỏi.
- Scoring.
- Quiz participation.
- Tracking đề.
- Theo dõi hoạt động học sinh.
- Leaderboard.
- Student activity.
- Student social và presence.
- Xác nhận quy tắc xuất bản và gán đề.

### Lệnh kiểm tra

- Frontend: `npm test`, `npm run lint`, `npm run build`.
- Backend: `npm test`, `npm run lint`, `npm run build`.

---

## 13. Cấu trúc thư mục chính

### Frontend

- `web/src/app`: route và trang Next.js.
- `web/src/components`: shell, UI và các component chức năng.
- `web/src/lib`: store, scoring, types, validation và helper.
- `web/src/data`: seed và dữ liệu khởi tạo.
- `web/public/images`: hình ảnh nội dung đề.

### Backend

- `Backend/src/app/api`: các route API.
- `Backend/src/lib/server`: auth, Supabase, validation, analytics và nghiệp vụ.
- `Backend/src/data`: seed backend.
- `Backend/scripts`: script seed.

### Data

- `Datable/src/types.ts`: kiểu dữ liệu dùng chung.
- `Datable/src/defaults.ts`: cấu hình mặc định.
- `Datable/src/mockQuizzes.ts`: dữ liệu bộ đề mock.
- `Datable/DB_schema.sql`: schema chính.
- `Datable/migrations`: migration tăng dần.

---

## 14. Quy tắc phát triển

- Giữ đồng bộ kiểu dữ liệu trong `Datable/`, UI trong `web/` và schema trong `Backend`/`Datable/`.
- Không đặt secret Supabase hoặc session secret trong frontend.
- Không gọi trực tiếp bảng nhạy cảm bằng anon key.
- Mọi thay đổi schema phải đi kèm migration hoặc cập nhật `DB_schema.sql`.
- Mọi API ghi dữ liệu phải kiểm tra phiên và phân quyền.
- Mọi thay đổi cấu hình bài làm phải đồng bộ `AppSettings`, API và UI.
- Mọi câu hỏi mới phải tuân theo năm kiểu dữ liệu chuẩn.
- Mọi text dành cho học sinh nên dùng tiếng Việt thân thiện, trừ nội dung Tiếng Anh.
- Cần kiểm tra build, lint và test sau khi thay đổi luồng làm bài hoặc dữ liệu.
