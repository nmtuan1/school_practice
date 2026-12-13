# Frontend — Học Vui Mỗi Ngày

Ứng dụng giao diện Next.js/React. Các yêu cầu `/api/*` được proxy qua `BACKEND_URL`
đến service trong thư mục [`../Backend/`](../Backend); cookie được giữ trên cùng
origin của frontend.

## Chạy

```powershell
npm install
npm run dev       # http://localhost:3000
```

Tạo `.env.local` từ `.env.example` nếu backend chạy ở địa chỉ khác
`http://127.0.0.1:3001`. Xem hướng dẫn thiết lập database và chạy cả hai service
trong [`../README.md`](../README.md).

## Các trang

| Route | Chức năng |
| --- | --- |
| `/login` | Đăng nhập |
| `/dashboard` | Chọn môn học |
| `/subjects/[subject]` | Danh sách đề và câu cần ôn |
| `/quiz/[quizId]` | Làm bài |
| `/quiz/[quizId]/result` | Kết quả và câu sai |
| `/history` | Lịch sử học tập |
| `/profile` | Hồ sơ và đổi mật khẩu |
| `/admin/settings` | Cài đặt hệ thống |
| `/admin/students` | Quản lý học sinh |
| `/admin/tracking` | Theo dõi tiến độ và nhắc nhở làm bài |
| `/admin/quiz-builder` | Soạn và phát hành đề |
