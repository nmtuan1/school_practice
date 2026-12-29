"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Eye,
  BellRing,
  List,
  LogOut,
  Settings2,
  Users,
  SquarePen,
  UserRound,
} from "lucide-react";
import { Avatar } from "@/components/ui/bits";
import { useApp } from "@/lib/store";
import { useToast } from "@/lib/toast";

const NAV = [
  { href: "/dashboard", label: "Xem giao diện học sinh", icon: Eye },
  {
    href: "/admin/settings",
    label: "Cài đặt hệ thống",
    icon: Settings2,
    adminOnly: true,
  },
  { href: "/admin/quizzes", label: "Quản lý bộ đề", icon: List },
  { href: "/admin/quiz-builder", label: "Tạo đề luyện tập", icon: SquarePen },
  { href: "/admin/students", label: "Học sinh", icon: Users },
  {
    href: "/admin/users",
    label: "Tài khoản",
    icon: UserRound,
    adminOnly: true,
  },
  {
    href: "/admin/tracking",
    label: "Theo dõi & nhắc nhở",
    icon: BellRing,
  },
  {
    href: "/admin/monitor",
    label: "Dashboard sử dụng",
    icon: Activity,
    adminOnly: true,
  },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const {
    currentUser,
    logout,
    academicYears,
    classSections,
    selectedAcademicYearId,
    selectedClassSectionId,
    selectAcademicContext,
  } = useApp();
  const { showToast } = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const selectedYearSections = classSections.filter(
    (section) => section.academicYearId === selectedAcademicYearId,
  );
  const selectedSection = classSections.find(
    (section) => section.id === selectedClassSectionId,
  );
  const visibleNav = NAV.filter(
    (item) =>
      !currentUser?.mustChangePassword &&
      (!item.adminOnly || currentUser?.role === "admin"),
  );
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
    <div className="min-h-screen bg-page">
      <header className="mx-auto flex h-[72px] w-full max-w-[1320px] items-center justify-between gap-3 px-4 md:h-[88px] md:px-8">
        <Link
          href={currentUser?.mustChangePassword ? "/profile" : "/admin/settings"}
          className="flex items-baseline gap-2"
        >
          <span className="text-[19px] font-black md:text-[21px]">Học Vui</span>
          <span className="text-[12px] font-extrabold text-ink/45">
            {currentUser?.role === "teacher" ? "Giáo viên" : "Quản trị"}
          </span>
        </Link>

        <div className="flex items-center gap-2">
          <span className="hidden items-center gap-2.5 md:flex">
            <Avatar emoji={currentUser?.avatarIcon ?? "🧑‍🏫"} size={36} />
            <span className="text-[14px] font-extrabold">{currentUser?.fullName}</span>
          </span>
          <Link
            href="/profile"
            className="grid size-11 place-items-center rounded-xl border border-ink/8 bg-white text-ink/70 transition-colors hover:border-ink/20 hover:text-ink"
            aria-label="Hồ sơ và đổi mật khẩu"
          >
            <UserRound size={18} strokeWidth={2.25} />
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex h-11 items-center gap-2 rounded-xl px-3 text-[14px] font-extrabold text-ink/70 transition-colors hover:bg-ink/5 hover:text-ink"
          >
            <LogOut size={18} strokeWidth={2.25} />
            <span className="hidden md:inline">Đăng xuất</span>
          </button>
        </div>
      </header>

      {!currentUser?.mustChangePassword ? (
      <div className="mx-auto flex w-full max-w-[1320px] flex-wrap items-center gap-2 px-4 pb-3 md:px-8">
        <span className="text-[12.5px] font-extrabold text-ink/55">
          Đang quản lý
        </span>
        <select
          value={selectedAcademicYearId ?? ""}
          onChange={(event) => {
            const academicYearId = event.target.value || null;
            const firstSection = classSections.find(
              (section) => section.academicYearId === academicYearId,
            );
            selectAcademicContext(academicYearId, firstSection?.id ?? null);
          }}
          className="h-10 rounded-xl border border-ink/10 bg-white px-3 text-[13px] font-extrabold text-ink"
          aria-label="Niên khóa đang quản lý"
        >
          {academicYears.map((year) => (
            <option key={year.id} value={year.id}>
              Niên khóa {year.code}
            </option>
          ))}
        </select>
        <select
          value={selectedClassSectionId ?? ""}
          onChange={(event) =>
            selectAcademicContext(
              selectedAcademicYearId,
              event.target.value || null,
            )
          }
          className="h-10 rounded-xl border border-ink/10 bg-white px-3 text-[13px] font-extrabold text-ink"
          aria-label="Lớp đang quản lý"
        >
          {selectedYearSections.map((section) => (
            <option key={section.id} value={section.id}>
              Lớp {section.className} · Khối {section.grade}
            </option>
          ))}
        </select>
        {selectedSection ? (
          <span className="rounded-lg bg-[#eef4ff] px-2.5 py-1.5 text-[12px] font-extrabold text-[#214ea5]">
            Niên khóa{" "}
            {
              academicYears.find(
                (year) => year.id === selectedSection.academicYearId,
              )?.code
            }
            {" · "}Lớp {selectedSection.className} · Khối{" "}
            {selectedSection.grade}
          </span>
        ) : null}
      </div>
      ) : null}

      <div className="mx-auto flex w-full max-w-[1320px] flex-col px-4 pb-16 md:flex-row md:gap-6 md:px-8">
        <aside className="md:sticky md:top-6 md:self-start md:h-fit md:w-[236px] md:shrink-0">
          <nav className="flex gap-2 overflow-x-auto pb-1 no-scrollbar md:flex-col md:gap-1">
            {visibleNav.map(({ href, label, icon: Icon }) => {
              const active = pathname === href.split("#")[0];
              return (
                <Link
                  key={href}
                  href={href}
                  className={`inline-flex h-12 shrink-0 items-center gap-2.5 rounded-xl px-3.5 text-[14px] font-extrabold whitespace-nowrap transition-colors md:text-[14.5px] ${
                    active
                      ? "border border-ink/8 bg-white text-ink shadow-[0_3px_0_rgba(1,22,39,0.06)]"
                      : "text-ink/60 hover:bg-ink/5 hover:text-ink"
                  }`}
                >
                  <Icon size={18} strokeWidth={2.25} />
                  {label}
                </Link>
              );
            })}
          </nav>
        </aside>

        <main className="mt-4 min-w-0 flex-1 md:mt-0">{children}</main>
      </div>
    </div>
  );
}
