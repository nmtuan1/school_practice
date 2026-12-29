"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, KeyRound, Save } from "lucide-react";
import { RequireUser } from "@/components/layout/require-user";
import { StudentShell } from "@/components/layout/student-shell";
import { AdminShell } from "@/components/layout/admin-shell";
import { Button } from "@/components/ui/button";
import { Slab } from "@/components/ui/card";
import { PasswordInput, Helper } from "@/components/ui/field";
import { Avatar } from "@/components/ui/bits";
import { AVATAR_OPTIONS } from "@/data/seed";
import { useToast } from "@/lib/toast";
import { useApp } from "@/lib/store";
import { isStaffRole } from "@/lib/types";

function ProfileContent() {
  const { currentUser, settings, updateAvatar, changePassword } = useApp();
  const { showToast } = useToast();

  const [avatar, setAvatar] = useState(currentUser?.avatarIcon ?? "🦁");
  const [currentPw, setCurrentPw] = useState("");
  const [nextPw, setNextPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [errors, setErrors] = useState<{
    current?: string;
    next?: string;
    confirm?: string;
  }>({});

  const minLength = settings.quizPlayer.minPasswordLength;
  const isStaff = isStaffRole(currentUser?.role);

  const saveAvatar = async () => {
    try {
      await updateAvatar(avatar);
      showToast("Đã lưu ảnh đại diện.", "success");
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Không thể lưu ảnh đại diện.",
        "error",
      );
    }
  };

  const submitPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};
    if (!currentPw) next.current = "Cần nhập mật khẩu hiện tại.";
    if (nextPw.length < minLength)
      next.next = `Mật khẩu mới cần ít nhất ${minLength} ký tự.`;
    if (confirmPw !== nextPw) next.confirm = "Mật khẩu xác nhận chưa khớp.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const error = await changePassword(currentPw, nextPw);
    if (error) {
      setErrors({
        current: error.includes("hiện tại") ? error : undefined,
        next: error.includes("hiện tại") ? undefined : error,
      });
      return;
    }

    setCurrentPw("");
    setNextPw("");
    setConfirmPw("");
    setErrors({});
    showToast("Đổi mật khẩu thành công!", "success");
  };

  const content = (
    <>
      <Link
        href={isStaff ? "/admin/settings" : "/dashboard"}
        className="mb-3 inline-flex h-10 items-center gap-2 rounded-lg px-2 text-[13px] font-extrabold text-ink/65 transition-colors hover:bg-ink/5 hover:text-ink"
      >
        <ArrowLeft size={16} strokeWidth={2.5} aria-hidden />
        {isStaff ? "Về trang quản trị" : "Về trang chủ"}
      </Link>
      <div className="flex items-end justify-between gap-4">
        <h1 className="text-[27px] font-black md:text-[32px]">
          {isStaff
            ? currentUser?.role === "teacher"
              ? "Hồ sơ giáo viên"
              : "Hồ sơ quản trị"
            : "Hồ sơ của bé"}
        </h1>
        {!isStaff ? (
          <span className="num inline-flex items-center gap-1.5 rounded-lg bg-[#fff3df] px-2.5 py-1 text-[13px] font-bold">
            ⭐ {currentUser?.totalStars ?? 0} Sao
          </span>
        ) : null}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-[420px_1fr] md:gap-6">
        <Slab className="px-5 py-5 md:px-6 md:py-6">
          <div className="flex items-center gap-4">
            <Avatar emoji={avatar} size={72} />
            <div className="min-w-0">
              <p className="text-[21px] leading-tight font-black">
                {currentUser?.fullName}
              </p>
              <p className="num mt-1 text-[13.5px] font-semibold text-ink/55">
                {currentUser?.username}
              </p>
            </div>
          </div>

          <dl className="mt-5 divide-y divide-ink/8 border-t border-ink/8">
            {[
              { k: "Họ và tên", v: currentUser?.fullName ?? "—" },
              { k: "Tên đăng nhập", v: currentUser?.username ?? "—", num: true },
              { k: "Lớp", v: currentUser?.className ?? "—" },
              { k: "Khối", v: `Lớp ${currentUser?.grade ?? 1}` },
              {
                k: "Vai trò",
                v: isStaff ? "Quản trị / Giáo viên" : "Học sinh",
              },
            ].map((row) => (
              <div
                key={row.k}
                className="flex items-center justify-between gap-4 py-2.5"
              >
                <dt className="text-[13px] font-extrabold text-ink/55">{row.k}</dt>
                <dd
                  className={`text-right text-[14.5px] font-extrabold ${row.num ? "num" : ""}`}
                >
                  {row.v}
                </dd>
              </div>
            ))}
          </dl>

          <div className="mt-5">
            <p className="mb-2.5 text-[14px] font-extrabold">Ảnh đại diện</p>
            <div className="grid grid-cols-6 gap-2">
              {AVATAR_OPTIONS.map((option) => {
                const selected = avatar === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setAvatar(option)}
                    aria-pressed={selected}
                    aria-label={`Chọn ảnh ${option}`}
                    className={`grid h-14 place-items-center rounded-control border-[1.8px] text-[24px] transition-[border-color,background,box-shadow] ${
                      selected
                        ? "border-[2.5px] border-ink bg-[#fff3df] shadow-[inset_0_0_0_2px_rgba(255,159,28,0.25)]"
                        : "border-ink/12 bg-white hover:border-ink/28"
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
            <Button
              variant="ghost"
              size="sm"
              fullWidth
              className="mt-3"
              onClick={saveAvatar}
              disabled={
                avatar === currentUser?.avatarIcon ||
                currentUser?.mustChangePassword
              }
            >
              <Save size={16} strokeWidth={2.5} />
              Lưu ảnh đại diện
            </Button>
          </div>
        </Slab>

        <Slab className="px-5 py-5 md:px-7 md:py-6">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-ink/5">
              <KeyRound size={18} strokeWidth={2.25} aria-hidden />
            </span>
            <h2 className="text-[20px] font-black">Đổi mật khẩu</h2>
          </div>
          <p className="mt-2 text-[14px] font-semibold text-ink/60">
            Mật khẩu cần ít nhất {minLength} ký tự và chỉ bé biết.
          </p>

          <form onSubmit={submitPassword} noValidate className="mt-5 flex flex-col gap-4">
            <PasswordInput
              label="Mật khẩu hiện tại"
              value={currentPw}
              onChange={(e) => setCurrentPw(e.target.value)}
              error={errors.current}
              autoComplete="current-password"
              placeholder="Nhập mật khẩu hiện tại"
            />
            <PasswordInput
              label="Mật khẩu mới"
              value={nextPw}
              onChange={(e) => setNextPw(e.target.value)}
              error={errors.next}
              helper={`Từ ${minLength} ký tự trở lên.`}
              autoComplete="new-password"
              placeholder="Nhập mật khẩu mới"
            />
            <PasswordInput
              label="Xác nhận mật khẩu mới"
              value={confirmPw}
              onChange={(e) => setConfirmPw(e.target.value)}
              error={errors.confirm}
              autoComplete="new-password"
              placeholder="Nhập lại mật khẩu mới"
            />

            <Button type="submit" size="md" className="mt-1 md:w-auto">
              <KeyRound size={17} strokeWidth={2.5} />
              Đổi mật khẩu
            </Button>

            {currentUser?.mustChangePassword ? (
              <Helper tone="error">
                Bạn cần đổi mật khẩu tạm do Admin cấp trước khi tiếp tục sử dụng ứng dụng.
              </Helper>
            ) : null}
          </form>
        </Slab>
      </div>
    </>
  );

  return isStaff ? <AdminShell>{content}</AdminShell> : <StudentShell>{content}</StudentShell>;
}

export default function ProfilePage() {
  return (
    <RequireUser>
      <ProfileContent />
    </RequireUser>
  );
}
