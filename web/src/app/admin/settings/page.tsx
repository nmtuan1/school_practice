"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Check, KeyRound, Plus, SquarePen, Users, X } from "lucide-react";
import { RequireUser } from "@/components/layout/require-user";
import { AdminShell } from "@/components/layout/admin-shell";
import { Button } from "@/components/ui/button";
import { Slab } from "@/components/ui/card";
import { Helper, SelectInput, TextInput } from "@/components/ui/field";
import { Switch } from "@/components/ui/toggle";
import { Avatar, Chip } from "@/components/ui/bits";
import { AVATAR_OPTIONS } from "@/data/seed";
import { useToast } from "@/lib/toast";
import { useApp } from "@/lib/store";
import { ALL_GRADES, SUBJECT_LIST } from "@/lib/subjects";

function AdminSettingsContent() {
  const {
    settings,
    updateSettings,
    users,
    quizzes,
    addStudent,
    resetStudentPassword,
  } = useApp();
  const { showToast } = useToast();

  const [studentFormOpen, setStudentFormOpen] = useState(false);
  const [form, setForm] = useState({
    fullName: "",
    username: "",
    className: "1A",
    grade: "1",
    avatarIcon: "🐰",
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const students = useMemo(
    () => users.filter((u) => u.role === "student"),
    [users],
  );

  const saveSettings = async (patch: Parameters<typeof updateSettings>[0]) => {
    try {
      await updateSettings(patch);
      return true;
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Không thể lưu cài đặt.",
        "error",
      );
      return false;
    }
  };

  const toggleGrade = async (grade: number) => {
    const enabled = settings.enabledGrades.includes(grade);
    if (!enabled) {
      const hasQuizzes = quizzes.some((q) => q.grade === grade && q.isPublished);
      const saved = await saveSettings({
        enabledGrades: [...settings.enabledGrades, grade].sort((a, b) => a - b),
      });
      if (!saved) return;
      if (!hasQuizzes) {
        showToast(
          `Lớp ${grade} chưa có đề đã phát hành. Học sinh vẫn thấy thông báo sắp ra mắt.`,
          "info",
        );
      }
      return;
    }
    await saveSettings({
      enabledGrades: settings.enabledGrades.filter((g) => g !== grade),
    });
  };

  const submitStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    const error = await addStudent({
      fullName: form.fullName,
      username: form.username,
      className: form.className,
      grade: Number(form.grade),
      avatarIcon: form.avatarIcon,
    });
    if (error) {
      setFormErrors({ username: error });
      return;
    }
    setFormErrors({});
    setStudentFormOpen(false);
    showToast(`Đã thêm học sinh ${form.fullName.trim()}.`, "success");
    setForm({ fullName: "", username: "", className: "1A", grade: "1", avatarIcon: "🐰" });
  };

  return (
    <AdminShell>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-black md:text-[30px]">Cài đặt hệ thống</h1>
          <p className="mt-1 text-[14px] font-semibold text-ink/60">
            Bật tắt nội dung học sinh nhìn thấy và cấu hình chế độ làm bài.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/admin/quiz-builder">
            <Button variant="ghost" size="sm">
              <SquarePen size={16} strokeWidth={2.5} />
              Tạo đề luyện tập
            </Button>
          </Link>
          <Button
              size="sm"
              onClick={async () => {
                if (await saveSettings(settings)) {
                  showToast("Đã lưu cài đặt.", "success");
                }
              }}
            >
            <Check size={16} strokeWidth={3} />
            Lưu thay đổi
          </Button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[1.35fr_1fr]">
        <Slab className="px-5 py-5">
          <h2 className="text-[18px] font-black">Khối lớp đang mở</h2>
          <p className="mt-1 text-[13px] font-semibold text-ink/55">
            Khối chưa có đề đã phát hành vẫn hiện nhưng khoá với học sinh.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {ALL_GRADES.map((grade) => {
              const checked = settings.enabledGrades.includes(grade);
              const hasQuizzes = quizzes.some(
                (q) => q.grade === grade && q.isPublished,
              );
              return (
                <div
                  key={grade}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition-colors ${
                    checked ? "border-ink/20 bg-sheet" : "border-ink/8 bg-white"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-[14px] font-extrabold">Lớp {grade}</p>
                    <p className="truncate text-[11px] font-bold text-ink/45">
                      {hasQuizzes ? "Có đề" : "Chưa có đề"}
                    </p>
                  </div>
                  <Switch
                    checked={checked}
                    onChange={() => toggleGrade(grade)}
                    label={`Mở Lớp ${grade}`}
                  />
                </div>
              );
            })}
          </div>
        </Slab>

        <div className="flex flex-col gap-4">
          <Slab className="px-5 py-5">
            <h2 className="text-[18px] font-black">Môn học Lớp 1</h2>
            <div className="mt-3 divide-y divide-ink/8">
              {SUBJECT_LIST.map((subject) => {
                const checked = settings.grade1Subjects[subject.id];
                const count = quizzes.filter(
                  (q) => q.subject === subject.id && q.grade === 1 && q.isPublished,
                ).length;
                return (
                  <div
                    key={subject.id}
                    className="flex items-center gap-3 py-2.5"
                  >
                    <span
                      className="grid size-9 shrink-0 place-items-center rounded-[10px] text-[18px]"
                      style={{ background: subject.tint }}
                      aria-hidden
                    >
                      {subject.emoji}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] font-extrabold">{subject.name}</p>
                      <p className="num text-[11.5px] font-bold text-ink/45">
                        {count} bài
                      </p>
                    </div>
                    <Switch
                      checked={checked}
                      onChange={(next) =>
                      void saveSettings({
                          grade1Subjects: {
                            ...settings.grade1Subjects,
                            [subject.id]: next,
                          },
                        })
                      }
                      label={`Mở môn ${subject.name}`}
                    />
                  </div>
                );
              })}
            </div>
          </Slab>

          <Slab className="px-5 py-5">
            <h2 className="text-[18px] font-black">Cài đặt khi làm bài</h2>
            <div className="mt-3 divide-y divide-ink/8">
              {[
                {
                  key: "showTimer" as const,
                  label: "Hiện đồng hồ đếm giờ",
                  hint: "Bé thấy thời gian đã làm bài.",
                },
                {
                  key: "allowHint" as const,
                  label: "Cho phép xem gợi ý",
                  hint: "Hiện nút Xem gợi ý trước khi kiểm tra.",
                },
                {
                  key: "enableTts" as const,
                  label: "Đọc câu hỏi bằng giọng nói",
                  hint: "Cần cài giọng đọc phù hợp trên thiết bị: tiếng Việt cho môn tiếng Việt và tiếng Anh cho môn Tiếng Anh.",
                },
              ].map((item) => (
                <div key={item.key} className="flex items-center gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-extrabold">{item.label}</p>
                    <p className="text-[11.5px] font-bold text-ink/45">{item.hint}</p>
                  </div>
                  <Switch
                    checked={settings.quizPlayer[item.key]}
                    onChange={(next) =>
                      void saveSettings({
                        quizPlayer: { ...settings.quizPlayer, [item.key]: next },
                      })
                    }
                    label={item.label}
                  />
                </div>
              ))}
              <div className="flex items-center gap-3 pt-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-extrabold">Độ dài mật khẩu tối thiểu</p>
                  <p className="text-[11.5px] font-bold text-ink/45">
                    Áp dụng cho mọi tài khoản.
                  </p>
                </div>
                <input
                  type="number"
                  min={4}
                  max={12}
                  value={settings.quizPlayer.minPasswordLength}
                  onChange={(e) =>
                    void saveSettings({
                      quizPlayer: {
                        ...settings.quizPlayer,
                        minPasswordLength: Math.min(
                          12,
                          Math.max(4, Number(e.target.value) || 4),
                        ),
                      },
                    })
                  }
                  aria-label="Độ dài mật khẩu tối thiểu"
                  className="num h-10 w-16 rounded-lg border-[1.5px] border-ink/12 bg-sheet px-2 text-center text-[15px] font-bold outline-none focus:border-ink focus:bg-white"
                />
              </div>
            </div>
          </Slab>
        </div>
      </div>

      <Slab className="mt-4 px-5 py-5" id="students">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-ink/5">
              <Users size={18} strokeWidth={2.25} aria-hidden />
            </span>
            <div>
              <h2 className="text-[18px] font-black">Học sinh</h2>
              <p className="num text-[12px] font-bold text-ink/45">
                {students.length} tài khoản
              </p>
            </div>
          </div>
          <Button
            size="sm"
            variant={studentFormOpen ? "ghost" : "ink"}
            onClick={() => setStudentFormOpen((open) => !open)}
          >
            {studentFormOpen ? (
              <>
                <X size={16} strokeWidth={2.75} />
                Đóng
              </>
            ) : (
              <>
                <Plus size={16} strokeWidth={3} />
                Thêm học sinh
              </>
            )}
          </Button>
        </div>

        {studentFormOpen ? (
          <form
            onSubmit={submitStudent}
            className="mt-4 rounded-control border border-ink/8 bg-sheet px-4 py-4"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <TextInput
                label="Họ và tên"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="Ví dụ: Trần Bảo Nam"
                className="text-[15px]"
              />
              <TextInput
                label="Tên đăng nhập"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                placeholder="baonam.1a"
                error={formErrors.username}
                className="num text-[15px]"
              />
              <TextInput
                label="Lớp"
                value={form.className}
                onChange={(e) => setForm({ ...form, className: e.target.value })}
                placeholder="1A"
                className="text-[15px]"
              />
              <SelectInput
                label="Khối"
                value={form.grade}
                onChange={(v) => setForm({ ...form, grade: v })}
                options={ALL_GRADES.map((g) => ({ value: g, label: `Lớp ${g}` }))}
              />
            </div>
            <div className="mt-3">
              <p className="mb-2 text-[14px] font-extrabold">Ảnh đại diện</p>
              <div className="flex flex-wrap gap-2">
                {AVATAR_OPTIONS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setForm({ ...form, avatarIcon: option })}
                    aria-pressed={form.avatarIcon === option}
                    className={`grid size-11 place-items-center rounded-xl border-[1.8px] text-[20px] ${
                      form.avatarIcon === option
                        ? "border-[2.5px] border-ink bg-[#fff3df]"
                        : "border-ink/12 bg-white"
                    }`}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>
            <Button type="submit" size="sm" className="mt-3">
              <Plus size={16} strokeWidth={3} />
              Thêm học sinh
            </Button>
            <Helper>Mật khẩu tạm mặc định là 123456.</Helper>
          </form>
        ) : null}

        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[620px] border-collapse text-left">
            <thead>
              <tr className="text-[11.5px] font-extrabold tracking-wide text-ink/45 uppercase">
                <th className="py-2 pr-3 font-extrabold">Học sinh</th>
                <th className="py-2 pr-3 font-extrabold">Tên đăng nhập</th>
                <th className="py-2 pr-3 font-extrabold">Lớp</th>
                <th className="py-2 pr-3 font-extrabold">Sao</th>
                <th className="py-2 pr-3 font-extrabold">Trạng thái</th>
                <th className="py-2 text-right font-extrabold">Mật khẩu</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink/8 border-t border-ink/8">
              {students.map((student) => (
                <tr key={student.id} className="align-middle">
                  <td className="py-2.5 pr-3">
                    <span className="flex items-center gap-2.5">
                      <Avatar emoji={student.avatarIcon} size={34} />
                      <span className="text-[14px] font-extrabold">
                        {student.fullName}
                      </span>
                    </span>
                  </td>
                  <td className="num py-2.5 pr-3 text-[13px] font-semibold text-ink/60">
                    {student.username}
                  </td>
                  <td className="num py-2.5 pr-3 text-[13px] font-semibold text-ink/60">
                    {student.className}
                  </td>
                  <td className="num py-2.5 pr-3 text-[13px] font-bold">
                    ⭐ {student.totalStars}
                  </td>
                  <td className="py-2.5 pr-3">
                    {student.isActive ? (
                      <Chip tone="good">
                        <Check size={12} strokeWidth={3} />
                        Hoạt động
                      </Chip>
                    ) : (
                      <Chip>Đang khoá</Chip>
                    )}
                  </td>
                  <td className="py-2.5 text-right">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const temp = await resetStudentPassword(student.id);
                        showToast(
                          `Đã cấp mật khẩu tạm cho ${student.fullName}: ${temp}`,
                          "success",
                        );
                        } catch (error) {
                          showToast(
                            error instanceof Error
                              ? error.message
                              : "Không thể đặt lại mật khẩu.",
                            "error",
                          );
                        }
                      }}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[12.5px] font-extrabold text-ink/70 transition-colors hover:bg-ink/5 hover:text-ink"
                    >
                      <KeyRound size={14} strokeWidth={2.25} />
                      Cấp lại
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Slab>
    </AdminShell>
  );
}

export default function AdminSettingsPage() {
  return (
    <RequireUser role="admin" allowStaff>
      <AdminSettingsContent />
    </RequireUser>
  );
}
