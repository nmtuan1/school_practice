# Backend API

Next.js API-only service. Chạy riêng ở cổng `3001`; frontend proxy `/api/*` sang
service này để giữ cookie phiên trên cùng origin.

## Cấu hình và chạy

1. Tạo `.env.local` từ `.env.example` và điền `SUPABASE_URL`,
   `SUPABASE_SECRET_KEY`, `SUPABASE_STORAGE_BUCKET` (bucket public để hiển thị
   ảnh), cùng `SESSION_SECRET` ngẫu nhiên dài tối thiểu 32 byte.
   `SUPABASE_PUBLISHABLE_KEY` và `SUPABASE_JWKS_URL` không cần cho ứng dụng này:
   trình duyệt không gọi Supabase trực tiếp và phiên đăng nhập do Backend ký.
2. Cài và chạy:

   ```powershell
   npm install
   npm run dev
   ```

3. Trong terminal khác, chạy frontend từ `web/`. Mặc định frontend gọi backend ở
   `http://127.0.0.1:3001`; nếu khác, đặt `BACKEND_URL` trong `web/.env.local`.

Chạy `npm run db:seed` trong thư mục backend để nạp bộ đề mẫu sau khi đã chạy schema
và tạo admin. Xem [`../Datable/README.md`](../Datable/README.md) để khởi tạo DB.

## Route

`/health` kiểm tra service; các route `/api/*` xử lý đăng nhập, bootstrap, hồ sơ,
kết quả làm bài, cài đặt admin, học sinh và bộ đề. Các thao tác DB chỉ chạy ở server; không trả `password_hash` hoặc secret key về
frontend. Có thể giữ các biến publishable/JWKS đã có trong `.env`; Backend không
đọc chúng.

Ảnh câu hỏi được tải lên qua Backend khi xuất bản đề; chỉ tài khoản giáo viên hoặc
quản trị viên được phép tải ảnh JPEG, PNG hoặc WebP có dung lượng tối đa 2 MB
mỗi ảnh và 20 MB cho mỗi bộ đề. Không cần thêm khóa Supabase vào frontend.
