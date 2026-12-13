"use client";

import { RequireUser } from "@/components/layout/require-user";
import { AdminSettingsContent } from "@/app/admin/settings/page";

export default function AdminStudentsPage() {
  return (
    <RequireUser role="admin" allowStaff>
      <AdminSettingsContent studentsOnly />
    </RequireUser>
  );
}
