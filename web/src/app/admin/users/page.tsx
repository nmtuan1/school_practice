"use client";

import { useMemo, useState } from "react";
import { UserRoundPlus } from "lucide-react";
import { AdminShell } from "@/components/layout/admin-shell";
import { RequireUser } from "@/components/layout/require-user";
import { Button } from "@/components/ui/button";
import { Slab } from "@/components/ui/card";
import { SelectInput, TextInput } from "@/components/ui/field";
import { Avatar, Chip } from "@/components/ui/bits";
import { AVATAR_OPTIONS } from "@/data/seed";
import { useApp } from "@/lib/store";
import { useToast } from "@/lib/toast";
import type { User } from "@/lib/types";

type ManagedRole = User["role"];

const ROLE_LABELS: Record<ManagedRole, string> = {
  student: "Học sinh",
  teacher: "Giáo viên",
  admin: "Admin",
};

export default function AdminUsersPage() {
  const {
    users,
    academicYears,
    classSections,
    selectedAcademicYearId,
    refresh,
  } = useApp();
  const { showToast } = useToast();
  const [role, setRole] = useState<ManagedRole>("student");
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [academicYearId, setAcademicYearId] = useState(
    selectedAcademicYearId ?? "",
  );
  const [classSectionId, setClassSectionId] = useState("");
  const [teacherClassSectionIds, setTeacherClassSectionIds] = useState<
    string[]
  >([]);
  const [avatarIcon, setAvatarIcon] = useState(AVATAR_OPTIONS[0]);
  const [temporaryPassword, setTemporaryPassword] = useState<string | null>(
    null,
  );
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const yearSections = useMemo(
    () =>
      classSections.filter(
        (section) => section.academicYearId === academicYearId,
      ),
    [academicYearId, classSections],
  );

  const students = users.filter((user) => user.role === "student");
  const teachers = users.filter((user) => user.role === "teacher");
  const admins = users.filter((user) => user.role === "admin");
  const accountCounts = [
    { label: "Học sinh", count: students.length },
    { label: "Giáo viên", count: teachers.length },
    { label: "Admin", count: admins.length },
  ];

  const changeRole = (nextRole: ManagedRole) => {
    setRole(nextRole);
    setErrorMessage(null);
    setTemporaryPassword(null);
    setClassSectionId("");
    setTeacherClassSectionIds([]);
  };

  const toggleTeacherSection = (sectionId: string) => {
    setTeacherClassSectionIds((current) =>
      current.includes(sectionId)
        ? current.filter((id) => id !== sectionId)
        : [...current, sectionId],
    );
  };

  const createUser = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSaving(true);
    setErrorMessage(null);
    setTemporaryPassword(null);
    try {
      const response = await fetch("/api/admin/users", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role,
          fullName,
          username,
          avatarIcon,
          ...(role === "student" ? { classSectionId } : {}),
          ...(role === "teacher" ? { teacherClassSectionIds } : {}),
        }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { user?: User; temporaryPassword?: string; error?: string }
        | null;
      if (!response.ok || !payload?.user || !payload.temporaryPassword) {
        throw new Error(payload?.error ?? "Không thể tạo tài khoản.");
      }

      setTemporaryPassword(payload.temporaryPassword);
      setFullName("");
      setUsername("");
      setClassSectionId("");
      setTeacherClassSectionIds([]);
      await refresh();
      showToast(`Đã tạo tài khoản ${ROLE_LABELS[role]}.`, "success");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Không thể tạo tài khoản.";
      setErrorMessage(message);
      showToast(message, "error");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <RequireUser role="admin">
      <AdminShell>
        <div>
          <h1 className="text-[26px] font-black md:text-[30px]">
            Quản lý tài khoản
          </h1>
          <p className="mt-1 text-[14px] font-semibold text-ink/60">
            Tạo học sinh, giáo viên theo lớp được phân công hoặc Admin mới.
          </p>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(320px,0.9fr)]">
          <Slab className="px-5 py-5">
            <form onSubmit={createUser} className="space-y-4">
              <div>
                <label
                  htmlFor="managed-role"
                  className="mb-2 block text-[14px] font-extrabold"
                >
                  Loại tài khoản
                </label>
                <select
                  id="managed-role"
                  value={role}
                  onChange={(event) =>
                    changeRole(event.target.value as ManagedRole)
                  }
                  className="h-12 w-full rounded-xl border border-ink/12 bg-white px-3 text-[15px] font-bold"
                >
                  {Object.entries(ROLE_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <TextInput
                  label="Họ và tên"
                  name="fullName"
                  autoComplete="name"
                  maxLength={120}
                  required
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                />
                <TextInput
                  label="Tên đăng nhập"
                  name="username"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  minLength={3}
                  maxLength={50}
                  pattern="[a-zA-Z0-9._-]+"
                  required
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  helper="3–50 ký tự: chữ, số, dấu chấm, gạch dưới hoặc gạch ngang."
                />
              </div>

              {role !== "admin" ? (
                <>
                  <SelectInput
                    label="Niên khóa"
                    value={academicYearId}
                    onChange={(value) => {
                      setAcademicYearId(value);
                      setClassSectionId("");
                      setTeacherClassSectionIds([]);
                    }}
                    options={academicYears.map((year) => ({
                      value: year.id,
                      label: year.code,
                    }))}
                  />
                  {role === "student" ? (
                    <SelectInput
                      label="Lớp học"
                      value={classSectionId}
                      onChange={setClassSectionId}
                      options={yearSections.map((section) => ({
                        value: section.id,
                        label: `Khối ${section.grade} · Lớp ${section.className}`,
                      }))}
                    />
                  ) : (
                    <fieldset>
                      <legend className="mb-2 text-[14px] font-extrabold">
                        Lớp được phân công
                      </legend>
                      {yearSections.length ? (
                        <div className="grid gap-2 sm:grid-cols-2">
                          {yearSections.map((section) => (
                            <label
                              key={section.id}
                              className="flex min-h-11 items-center gap-2 rounded-xl border border-ink/10 bg-white px-3 text-[14px] font-bold"
                            >
                              <input
                                type="checkbox"
                                checked={teacherClassSectionIds.includes(
                                  section.id,
                                )}
                                onChange={() =>
                                  toggleTeacherSection(section.id)
                                }
                                className="size-4 accent-ink"
                              />
                              Khối {section.grade} · Lớp {section.className}
                            </label>
                          ))}
                        </div>
                      ) : (
                        <p className="rounded-xl bg-sheet px-3 py-2 text-[13px] font-semibold text-ink/55">
                          Niên khóa này chưa có lớp để phân công.
                        </p>
                      )}
                    </fieldset>
                  )}
                </>
              ) : null}

              <fieldset>
                <legend className="mb-2 text-[14px] font-extrabold">
                  Ảnh đại diện
                </legend>
                <div className="flex flex-wrap gap-2">
                  {AVATAR_OPTIONS.map((avatar) => (
                    <button
                      key={avatar}
                      type="button"
                      onClick={() => setAvatarIcon(avatar)}
                      aria-label={`Chọn ảnh đại diện ${avatar}`}
                      aria-pressed={avatarIcon === avatar}
                      className={`grid size-11 place-items-center rounded-xl border text-[20px] ${
                        avatarIcon === avatar
                          ? "border-2 border-ink bg-[#fff3df]"
                          : "border-ink/12 bg-white"
                      }`}
                    >
                      {avatar}
                    </button>
                  ))}
                </div>
              </fieldset>

              {errorMessage ? (
                <p role="alert" className="rounded-xl bg-err/8 px-3 py-2 text-sm font-bold text-err">
                  {errorMessage}
                </p>
              ) : null}

              <Button
                type="submit"
                disabled={
                  isSaving ||
                  (role === "student" && !classSectionId) ||
                  (role === "teacher" && teacherClassSectionIds.length === 0)
                }
              >
                <UserRoundPlus size={17} aria-hidden />
                {isSaving ? "Đang tạo…" : "Tạo tài khoản"}
              </Button>
            </form>

            {temporaryPassword ? (
              <div
                className="mt-4 rounded-xl border border-[#b8d7c0] bg-[#f0faf2] p-4"
                role="status"
              >
                <h2 className="font-black">Mật khẩu tạm — chỉ hiển thị lần này</h2>
                <p className="mt-1 text-[13px] font-semibold text-ink/60">
                  Hãy gửi riêng cho người dùng. Họ sẽ phải đổi mật khẩu khi đăng nhập.
                </p>
                <p className="mt-3 select-all rounded-lg bg-white px-3 py-2 font-mono text-lg font-bold tracking-wider">
                  {temporaryPassword}
                </p>
              </div>
            ) : null}
          </Slab>

          <Slab className="px-5 py-5">
            <h2 className="text-[18px] font-black">Tài khoản hiện có</h2>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {accountCounts.map(({ label, count }) => (
                <div
                  key={label}
                  className="rounded-xl bg-sheet px-3 py-2 text-center"
                >
                  <p className="text-[11px] font-bold text-ink/55">
                    {label}
                  </p>
                  <p className="num text-xl font-black">
                    {count}
                  </p>
                </div>
              ))}
            </div>
            <div className="mt-4 max-h-[560px] space-y-2 overflow-y-auto">
              {users.map((user) => (
                <div
                  key={user.id}
                  className="flex items-center gap-3 rounded-xl border border-ink/8 bg-white p-3"
                >
                  <Avatar emoji={user.avatarIcon} size={38} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-extrabold">
                      {user.fullName}
                    </p>
                    <p className="truncate text-[12px] font-semibold text-ink/55">
                      {user.username}
                    </p>
                  </div>
                  <Chip>{ROLE_LABELS[user.role]}</Chip>
                </div>
              ))}
            </div>
            <p className="mt-3 text-[12px] font-semibold text-ink/50">
              {users.length} tài khoản được hiển thị theo quyền hiện tại.
            </p>
          </Slab>
        </div>
      </AdminShell>
    </RequireUser>
  );
}
