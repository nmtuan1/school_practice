"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { History, Home, LogOut, Settings2, User } from "lucide-react";
import { Avatar } from "@/components/ui/bits";
import { useApp } from "@/lib/store";
import { useToast } from "@/lib/toast";
import { isStaffRole, type User as AppUser } from "@/lib/types";
import { ALL_GRADES } from "@/lib/subjects";

const NAV = [
  { href: "/dashboard", label: "Trang chủ", icon: Home },
  { href: "/history", label: "Lịch sử", icon: History },
  { href: "/profile", label: "Hồ sơ", icon: User },
];

export function StudentShell({
  children,
  maxWidth = "1120px",
  displayUser,
  academicYearCode,
}: {
  children: React.ReactNode;
  maxWidth?: string;
  displayUser?: Pick<
    AppUser,
    "fullName" | "avatarIcon" | "className" | "grade" | "role" | "totalStars"
  >;
  academicYearCode?: string;
}) {
  const {
    currentUser,
    logout,
    academicYears,
    currentAcademicYearId,
    staffSelectedGrade,
    selectStaffGrade,
  } = useApp();
  const { showToast } = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const viewer = displayUser ?? currentUser;
  const contextYearCode =
    academicYearCode ??
    academicYears.find((year) => year.id === currentAcademicYearId)?.code;

  const handleLogout = async () => {
    try {
      await logout();
      router.push("/login");
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Không thể đăng xuất.",
        "error",
      );
    }
  };

  return (
    <div className="min-h-screen bg-page pb-28 md:pb-14">
      <header className="mx-auto flex w-full max-w-[1184px] flex-wrap items-center justify-between gap-3 px-4 pt-4 pb-3 md:h-28 md:px-8 md:py-0">
        <div className="flex items-center gap-3.5">
          <Avatar emoji={viewer?.avatarIcon ?? "🦁"} size={46} className="md:size-[52px]" />
          <div>
            <p className="text-[16px] leading-tight font-extrabold md:text-[18px]">
              {viewer?.fullName ?? "Học sinh"}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-[13px] font-bold text-ink/55">
              <span>
                {contextYearCode ? `Niên khóa ${contextYearCode} · ` : ""}
                {isStaffRole(viewer?.role)
                  ? `Khối ${staffSelectedGrade}`
                  : `Lớp ${viewer?.className} · Khối ${
                      staffSelectedGrade === viewer?.grade
                        ? viewer?.grade ?? 1
                        : `${staffSelectedGrade} · Đang làm thử`
                    }`}
              </span>
              <span className="size-[3px] rounded-full bg-ink/25" aria-hidden />
              <span>
                {viewer?.role === "teacher"
                  ? "Giáo viên"
                  : isStaffRole(viewer?.role)
                    ? "Quản trị"
                    : "Học sinh"}
              </span>
            </p>
          </div>
          {viewer?.role === "student" ? (
            <span className="tab-notch ml-1 inline-flex items-center gap-1.5 bg-star px-2.5 py-1 text-[13px] font-extrabold text-ink">
              <span aria-hidden>⭐</span>
              <span className="num">{viewer.totalStars}</span>
              <span className="hidden sm:inline">Sao</span>
            </span>
          ) : null}
        </div>

        <nav className="flex items-center gap-1.5 md:gap-2">
          {isStaffRole(currentUser?.role) && !displayUser ? (
            <select
              value={staffSelectedGrade}
              onChange={(event) =>
                selectStaffGrade(Number(event.target.value))
              }
              className="h-12 rounded-xl border border-ink/10 bg-white px-3 text-[14px] font-extrabold text-ink"
              aria-label="Khối lớp đang xem"
            >
              {ALL_GRADES.map((grade) => (
                <option key={grade} value={grade}>
                  Xem Lớp {grade}
                </option>
              ))}
            </select>
          ) : null}
          <Link
            href="/history"
            className="inline-flex h-12 items-center gap-2 rounded-xl border border-ink/8 bg-white px-3 text-[14.5px] font-extrabold transition-[transform,border-color] hover:-translate-y-px hover:border-ink/20"
          >
            <History size={18} strokeWidth={2.25} className="text-ink/70" />
            <span className="hidden sm:inline">Lịch sử học tập</span>
          </Link>
          <Link
            href="/profile"
            className="inline-flex h-12 items-center gap-2 rounded-xl border border-ink/8 bg-white px-3 text-[14.5px] font-extrabold transition-[transform,border-color] hover:-translate-y-px hover:border-ink/20"
          >
            <User size={18} strokeWidth={2.25} className="text-ink/70" />
            <span className="hidden sm:inline">Hồ sơ &amp; đổi mật khẩu</span>
          </Link>
          {isStaffRole(currentUser?.role) ? (
            <Link
              href="/admin/settings"
              aria-label="Quay lại quản trị"
              className="inline-flex h-12 items-center gap-2 rounded-xl border border-ink/8 bg-white px-3 text-[14.5px] font-extrabold transition-[transform,border-color] hover:-translate-y-px hover:border-ink/20"
            >
              <Settings2 size={18} strokeWidth={2.25} />
              <span className="hidden sm:inline">Quản trị</span>
            </Link>
          ) : null}
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex h-12 items-center gap-2 rounded-xl px-3 text-[14.5px] font-extrabold text-ink/70 transition-colors hover:bg-ink/5 hover:text-ink"
          >
            <LogOut size={18} strokeWidth={2.25} />
            <span className="hidden sm:inline">Đăng xuất</span>
          </button>
        </nav>
      </header>

      <main
        className="mx-auto w-full px-4 md:px-8"
        style={{ maxWidth: `calc(${maxWidth} + 64px)` }}
      >
        {children}
      </main>

      <nav className="fixed inset-x-3.5 bottom-3.5 z-40 flex h-16 items-center justify-around rounded-[20px] border border-ink/8 bg-white/92 backdrop-blur-[14px] shadow-[0_14px_34px_-16px_rgba(1,22,39,0.4)] md:hidden">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              className={`flex flex-col items-center gap-1 rounded-xl px-5 py-2 text-[11px] font-extrabold ${
                active ? "text-ink" : "text-ink/55"
              }`}
            >
              <Icon size={21} strokeWidth={active ? 2.6 : 2.25} />
              {label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
