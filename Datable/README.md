# Datable — Supabase và dữ liệu

- `DB_schema.sql`: bảng, index, RLS, trigger và hàm ghi kết quả theo transaction.
- `migrations/20261212_teacher_comments.sql`: schema nhận xét đời đầu.
- `migrations/20261212_teacher_comments_v2.sql`: chuyển nhận xét cũ (nếu có)
  sang luồng trao đổi giữa giáo viên và học sinh.
- `migrations/20261214_academic_years.sql`: thêm niên khóa, lớp học theo niên
  khóa, ghi danh học sinh và gán đề; đồng thời lưu snapshot niên khóa trong
  kết quả làm bài và phiên bản đề trong ngân hàng.
- `migrations/20261227_student_social.sql`: thêm trạng thái online theo phiên
  và hàng đợi tin nhắn tạm cho học sinh cùng lớp; tin nhắn bị xóa khi nhận hoặc
  hết hạn sau 15 phút, không lưu lịch sử chat. Nhân viên có thể gửi thử từ
  giao diện học sinh; người nhận nhìn thấy danh tính tài khoản nhân viên.
- `src/types.ts`: kiểu dữ liệu dùng chung giữa giao diện và backend.
- `src/defaults.ts`: cấu hình mặc định.
- `src/mockQuizzes.ts`: 14 bộ đề mẫu Lớp 1 được dùng bởi seed script.

## Khởi tạo

1. Tạo project Supabase.
2. Chạy toàn bộ [`DB_schema.sql`](./DB_schema.sql) trong Supabase SQL Editor.
3. Tạo tài khoản quản trị đầu tiên (thay mật khẩu mẫu trước khi chạy):

   ```sql
   INSERT INTO public.users
     (username, password_hash, full_name, avatar_icon, grade, class_name, role)
   VALUES
     ('isp_admin',
      crypt('THAY_BANG_MAT_KHAU_MẠNH', gen_salt('bf', 12)),
      'Quản trị viên', '🧑‍🏫', 1, '1A', 'admin')
   ON CONFLICT (username) DO NOTHING;
   ```

4. Cấu hình `Backend/.env.local` theo `Backend/.env.example`.
5. Từ thư mục `Backend`, chạy `npm run db:seed` để nạp đề mẫu. Lệnh có thể
   chạy lại; đề/cài đặt đã tồn tại sẽ không bị ghi đè.

Nếu database đã được khởi tạo trước khi có luồng trao đổi nhận xét, chạy
[`migrations/20261212_teacher_comments_v2.sql`](./migrations/20261212_teacher_comments_v2.sql)
trong Supabase SQL Editor trước khi deploy phiên bản mới. Migration này tạo
bảng hội thoại và chuyển các nhận xét cũ nếu bảng đời đầu đã tồn tại.

Nếu database đã được khởi tạo trước khi có quản lý niên khóa, chạy
[`migrations/20261214_academic_years.sql`](./migrations/20261214_academic_years.sql)
trong Supabase SQL Editor trước khi deploy. Migration tạo niên khóa mặc định
`2026-2027`, chuyển học sinh hiện tại thành ghi danh năm đó và gán các đề hiện
có cho niên khóa này. Khi sửa đề, nội dung được cập nhật trực tiếp; các bản ghi
phiên bản cũ (nếu có) chỉ phục vụ kết quả làm bài trước đây và không xuất hiện
trong danh sách đề đang sử dụng.

Nếu database đã được khởi tạo trước khi có khu vực học sinh online và nhắn tin,
chạy [`migrations/20261227_student_social.sql`](./migrations/20261227_student_social.sql)
trong Supabase SQL Editor trước khi deploy.

## Cấp quyền giáo viên

Role `teacher` có cùng quyền quản trị như `admin`. Sau khi cập nhật ứng dụng,
chạy phần SQL sau trong Supabase để cho phép role này và gán role cho tài khoản
cần cấp quyền:

```sql
ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE public.users
  ADD CONSTRAINT users_role_check CHECK (role IN ('student', 'admin', 'teacher'));

UPDATE public.users
SET role = 'teacher'
WHERE username = 'TEN_DANG_NHAP';
```

Thay `TEN_DANG_NHAP` bằng username thực tế của tài khoản giáo viên.

Nếu Backend báo `permission denied for table users`, chạy các lệnh sau trong
Supabase SQL Editor để cấp quyền cho API server (không cấp quyền cho browser):

```sql
GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;
```
