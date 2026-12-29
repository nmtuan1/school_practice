"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useApp } from "@/lib/store";
import { isStaffRole, type User } from "@/lib/types";

function LoadingShell() {
  return (
    <div className="grid min-h-screen place-items-center bg-page">
      <div className="flex flex-col items-center gap-3">
        <span className="size-8 animate-spin rounded-full border-[3px] border-ink/15 border-t-ink" />
        <p className="text-sm font-bold text-ink/55">Đang mở bài học…</p>
      </div>
    </div>
  );
}

export function RequireUser({
  role,
  allowStaff = false,
  children,
}: {
  role?: User["role"];
  allowStaff?: boolean;
  children: React.ReactNode;
}) {
  const { currentUser, hydrated } = useApp();
  const router = useRouter();
  const pathname = usePathname();
  const mustChangePassword =
    Boolean(currentUser?.mustChangePassword) && pathname !== "/profile";
  const wrongRole =
    !!role &&
    !!currentUser &&
    currentUser.role !== role &&
    !(allowStaff && isStaffRole(currentUser.role));

  useEffect(() => {
    if (!hydrated) return;
    if (!currentUser) {
      router.replace("/login");
      return;
    }
    if (mustChangePassword) {
      router.replace("/profile");
      return;
    }
    if (wrongRole) {
      router.replace(
        currentUser.role === "teacher"
          ? "/admin/tracking"
          : isStaffRole(currentUser.role)
            ? "/admin/settings"
            : "/dashboard",
      );
    }
  }, [hydrated, currentUser, mustChangePassword, wrongRole, router]);

  if (!hydrated || !currentUser || wrongRole || mustChangePassword) {
    return <LoadingShell />;
  }
  return <>{children}</>;
}
