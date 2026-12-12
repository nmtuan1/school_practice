# Học Vui Mỗi Ngày

## Cấu trúc dự án

```text
Backend/   Next.js API-only service, auth, Supabase client, seed command
Datable/   PostgreSQL schema, shared contracts/defaults, quiz seed data
web/       Next.js frontend; proxy API calls to Backend
```

## Thiết lập và chạy

1. Tạo Supabase project; làm theo [`Datable/README.md`](./Datable/README.md)
   để chạy schema và tạo tài khoản admin.
2. Tạo `Backend/.env.local` từ [`Backend/.env.example`](./Backend/.env.example).
   Chỉ đặt service-role key trong file này; không chia sẻ hoặc commit secret.
3. Nạp đề mẫu từ `Backend/`:

   ```powershell
   npm install
   npm run db:seed
   ```

4. Mở terminal thứ nhất, chạy backend:

   ```powershell
   cd Backend
   npm run dev
   ```

5. Mở terminal thứ hai, chạy frontend:

   ```powershell
   cd web
   npm install
   npm run dev
   ```

Mở http://localhost:3000. Frontend mặc định proxy `/api/*` đến
`http://127.0.0.1:3001`. Đặt `BACKEND_URL` trong `web/.env.local` nếu backend
chạy ở host/port khác. Đặt URL này khi build frontend cho môi trường production.

## Deploy trên Netlify

Deploy frontend và backend thành hai Netlify site từ cùng repository:

- Frontend dùng package/base directory `web/`; cấu hình ở `netlify.toml`.
- Backend dùng base directory `Backend/`; cấu hình ở `Backend/netlify.toml`.
- Trên site Backend, đặt `SUPABASE_URL`, `SUPABASE_SECRET_KEY` và
  `SESSION_SECRET` (ít nhất 32 byte) trong environment variables của Netlify.
- Nếu dùng tính năng tải ảnh cho bộ đề, đặt thêm `SUPABASE_STORAGE_BUCKET` trên
  site Backend; bucket cần bật đọc công khai để học sinh xem ảnh.
- Trên site frontend, đặt `BACKEND_URL` thành URL HTTPS của site Backend, không
  có dấu `/` ở cuối. Sau khi thay đổi biến này, redeploy frontend.
- Khởi tạo Supabase theo [`Datable/README.md`](./Datable/README.md) trước khi
  đăng nhập hoặc dùng API.

## Xuất đề PDF

Trong danh sách bài luyện tập của từng môn, chọn **Tải PDF** để tải toàn bộ câu
hỏi trong một file A4. Tài khoản học sinh chỉ nhận đề; tài khoản quản trị nhận
thêm trang đáp án dành cho giáo viên.
