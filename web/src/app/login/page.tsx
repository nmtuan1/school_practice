"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { GraduationCap, Rocket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slab } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/toggle";
import { PasswordInput, TextInput, Helper } from "@/components/ui/field";
import { useToast } from "@/lib/toast";
import { useApp } from "@/lib/store";
import { isStaffRole } from "@/lib/types";

export default function LoginPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const { login, backendError } = useApp();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const result = await login(username, password, remember);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      const isStaff = isStaffRole(result.role);
      showToast(
        result.role === "teacher"
          ? "Đăng nhập giáo viên thành công."
          : isStaff
            ? "Đăng nhập quản trị thành công."
            : "Chào bé, vào học thôi!",
        "success",
      );
      router.push(
        result.mustChangePassword
          ? "/profile"
          : isStaff
            ? "/admin/settings"
            : "/dashboard",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-page px-4 py-10 md:py-14">
      <main className="w-full max-w-[480px]">
        <div className="mb-7 flex flex-col items-center text-center">
          <Image
            src="/owl-mascot.svg"
            alt="Cú mèo Học Vui"
            width={104}
            height={104}
            unoptimized
            className="mb-2.5 size-[88px] md:size-[104px]"
          />
          <h1 className="text-[31px] leading-tight font-black md:text-[38px]">
            Học Vui Mỗi Ngày
          </h1>
          <p className="mt-2 text-[15.5px] font-semibold text-ink/70 md:text-[17px]">
            Đăng nhập bằng tài khoản lớp của bé
          </p>
        </div>

        <Slab className="relative px-5 pt-6 pb-5 md:px-8 md:pt-7 md:pb-6">
          <span className="tab-notch absolute -top-[13px] right-5 inline-flex items-center gap-1.5 bg-star px-3 py-1 text-[12px] font-extrabold text-ink md:right-6">
            <GraduationCap size={13} strokeWidth={2.5} aria-hidden />
            Lớp 1 · Năm học 2026–2027
          </span>

          <form onSubmit={submit} noValidate>
            <TextInput
              label="Tên đăng nhập"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              spellCheck={false}
              className="num"
              placeholder="minhkhang.1a"
            />

            <div className="mt-4">
              <PasswordInput
                label="Mật khẩu"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                placeholder="Nhập mật khẩu"
              />
            </div>

            <div className="mt-4 mb-5">
              <Checkbox checked={remember} onChange={setRemember}>
                Ghi nhớ đăng nhập trên thiết bị này
              </Checkbox>
            </div>

            {error ? (
              <div className="mb-4 rounded-xl border border-err/30 bg-[#fdeeef] px-3.5 py-2.5">
                <Helper tone="error">{error}</Helper>
              </div>
            ) : null}
            {backendError ? (
              <div className="mb-4 rounded-xl border border-err/30 bg-[#fdeeef] px-3.5 py-2.5">
                <Helper tone="error">{backendError}</Helper>
              </div>
            ) : null}

            <Button
              type="submit"
              size="lg"
              fullWidth
              disabled={submitting}
              className="text-[19px]"
            >
              {submitting ? "Đang đăng nhập…" : "Vào Học Ngay"}
              <Rocket size={19} strokeWidth={2.5} aria-hidden />
            </Button>
          </form>
        </Slab>

        <p className="mt-5 text-center text-[14px] font-semibold text-ink/55">
          Quên mật khẩu? Nhờ phụ huynh hoặc thầy cô đặt lại mật khẩu cho bé.
        </p>
      </main>
    </div>
  );
}
