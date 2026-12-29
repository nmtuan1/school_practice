"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ChevronRight,
  Check,
  KeyRound,
  Plus,
  RefreshCw,
  SquarePen,
  Users,
  X,
} from "lucide-react";
import { RequireUser } from "@/components/layout/require-user";
import { AdminShell } from "@/components/layout/admin-shell";
import { Button } from "@/components/ui/button";
import { Slab } from "@/components/ui/card";
import { SelectInput, TextInput } from "@/components/ui/field";
import { Switch } from "@/components/ui/toggle";
import { Avatar, Chip } from "@/components/ui/bits";
import { AVATAR_OPTIONS } from "@/data/seed";
import {
  StudentAnalyticsCharts,
  type StudentAnalyticsDatum,
} from "@/components/admin/student-analytics-charts";
import { AcademicYearRollover } from "@/components/admin/academic-year-rollover";
import { useToast } from "@/lib/toast";
import { useApp } from "@/lib/store";
import type { AppSettings } from "@/lib/types";
import { formatLastLogin } from "@/lib/format-last-login";
import {
  buildClassRankings,
  sortStudentsByClassRank,
} from "@/lib/student-rankings";
import {
  ALL_GRADES,
  SUBJECT_GROUPS,
  SUBJECT_META,
  isSubjectAvailableForGrade,
} from "@/lib/subjects";

interface StudentActivityRecord {
  userId: string;
  attemptsCount: number;
  completedQuizzesCount: number;
  accuracyPct: number | null;
}

export function AdminSettingsContent({
  studentsOnly = false,
}: {
  studentsOnly?: boolean;
}) {
  const {
    currentUser,
    settings,
    updateSettings,
    users,
    quizzes,
    addStudent,
    resetStudentPassword,
    academicYears,
    classSections,
    enrollments,
    selectedAcademicYearId,
    selectedClassSectionId,
  } = useApp();
  const { showToast } = useToast();

  const [studentFormOpen, setStudentFormOpen] = useState(false);
  const [studentTemporaryPassword, setStudentTemporaryPassword] = useState<
    string | null
  >(null);
  const [studentActivity, setStudentActivity] = useState<
    StudentActivityRecord[]
  >([]);
  const [progressLoading, setProgressLoading] = useState(true);
  const [progressError, setProgressError] = useState<string | null>(null);
  const [draftSettings, setDraftSettings] = useState<AppSettings>(settings);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSucceeded, setSaveSucceeded] = useState(false);
  const [form, setForm] = useState({
    fullName: "",
    username: "",
    className: "1A",
    grade: "1",
    avatarIcon: "🐰",
    academicYearId: selectedAcademicYearId ?? "",
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const students = useMemo(() => {
    const studentUsers = users.filter((u) => u.role === "student");
    if (!selectedAcademicYearId) return studentUsers;

    const selectedSection = classSections.find(
      (section) => section.id === selectedClassSectionId,
    );
    const filteredUsers = studentUsers.filter((student) => {
      const enrollment = enrollments.find(
        (item) =>
          item.userId === student.id &&
          item.academicYearId === selectedAcademicYearId &&
          (!selectedClassSectionId ||
            item.classSectionId === selectedClassSectionId),
      );
      return Boolean(enrollment);
    });

    return filteredUsers.map((student) => {
      if (!selectedSection) return student;
      return {
        ...student,
        grade: selectedSection.grade,
        className: selectedSection.className,
      };
    });
  }, [
    classSections,
    enrollments,
    selectedAcademicYearId,
    selectedClassSectionId,
    users,
  ]);
  const classRankings = useMemo(() => buildClassRankings(students), [students]);
  const orderedStudents = useMemo(
    () => sortStudentsByClassRank(students, classRankings),
    [students, classRankings],
  );
  const activityByStudent = useMemo(
    () => new Map(studentActivity.map((activity) => [activity.userId, activity])),
    [studentActivity],
  );
  const chartStudents = useMemo<StudentAnalyticsDatum[]>(
    () =>
      students.map((student) => {
        const activity = activityByStudent.get(student.id);
        return {
          id: student.id,
          fullName: student.fullName,
          grade: student.grade,
          className: student.className,
          attemptsCount: activity?.attemptsCount ?? 0,
          completedQuizzesCount: activity?.completedQuizzesCount ?? 0,
          accuracyPct: activity?.accuracyPct ?? null,
        };
      }),
    [students, activityByStudent],
  );
  const loadStudentProgress = useCallback(async () => {
    setProgressLoading(true);
    setProgressError(null);
    try {
      const response = await fetch("/api/admin/student-progress", {
        credentials: "same-origin",
      });
      const payload = (await response.json().catch(() => null)) as
        | {
            activity?: StudentActivityRecord[];
            error?: string;
          }
        | null;
      if (!response.ok) {
        throw new Error(payload?.error ?? "Không thể tải tiến độ học tập.");
      }
      if (
        !payload ||
        !Array.isArray(payload.activity)
      ) {
        throw new Error("Máy chủ trả về dữ liệu tiến độ không hợp lệ.");
      }
      setStudentActivity(payload.activity);
    } catch (error) {
      setProgressError(
        error instanceof Error
          ? error.message
          : "Không thể tải tiến độ học tập.",
      );
    } finally {
      setProgressLoading(false);
    }
  }, []);

  useEffect(() => {
    setDraftSettings(settings);
  }, [settings]);

  useEffect(() => {
    setForm((current) =>
      current.academicYearId
        ? current
        : {
            ...current,
            academicYearId: selectedAcademicYearId ?? "",
          },
    );
  }, [selectedAcademicYearId]);

  useEffect(() => {
    if (studentsOnly) {
      void loadStudentProgress();
    }
  }, [studentsOnly, loadStudentProgress]);

  const hasUnsavedChanges = useMemo(
    () => JSON.stringify(draftSettings) !== JSON.stringify(settings),
    [draftSettings, settings],
  );

  useEffect(() => {
    if (hasUnsavedChanges) {
      setSaveSucceeded(false);
    }
  }, [hasUnsavedChanges]);

  const saveSettings = async () => {
    if (!hasUnsavedChanges || isSaving) return;
    setIsSaving(true);
    try {
      await updateSettings(draftSettings);
      setSaveSucceeded(true);
      showToast("Đã lưu cài đặt.", "success");
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Không thể lưu cài đặt.",
        "error",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const toggleGrade = (grade: number) => {
    const enabled = draftSettings.enabledGrades.includes(grade);
    if (
      !enabled &&
      !quizzes.some((quiz) => quiz.grade === grade && quiz.isPublished)
    ) {
      showToast(
        `Lớp ${grade} chưa có đề đã phát hành. Học sinh vẫn thấy thông báo sắp ra mắt.`,
        "info",
      );
    }
    setDraftSettings((current) => {
      return {
        ...current,
        enabledGrades: current.enabledGrades.includes(grade)
          ? current.enabledGrades.filter((g) => g !== grade)
          : [...current.enabledGrades, grade].sort((a, b) => a - b),
      };
    });
  };

  const submitStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = await addStudent({
      fullName: form.fullName,
      username: form.username,
      className: form.className,
      grade: Number(form.grade),
      avatarIcon: form.avatarIcon,
      academicYearId: form.academicYearId,
    });
    if (result.error) {
      setFormErrors({ username: result.error });
      return;
    }
    setStudentTemporaryPassword(result.temporaryPassword ?? null);
    setFormErrors({});
    showToast(`Đã thêm học sinh ${form.fullName.trim()}.`, "success");
    setForm({
      fullName: "",
      username: "",
      className: "1A",
      grade: "1",
      avatarIcon: "🐰",
      academicYearId: selectedAcademicYearId ?? "",
    });
  };

  const settingsGrade =
    classSections.find((section) => section.id === selectedClassSectionId)
      ?.grade ?? 1;

  return (
    <AdminShell>
      {studentsOnly ? (
        <div>
          <h1 className="text-[26px] font-black md:text-[30px]">Học sinh</h1>
          <p className="mt-1 text-[14px] font-semibold text-ink/60">
            Quản lý tài khoản, tiến độ học tập và tương tác với học sinh.
          </p>
        </div>
      ) : (
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-[26px] font-black md:text-[30px]">Cài đặt hệ thống</h1>
            <p className="mt-1 text-[14px] font-semibold text-ink/60">
              Bật tắt nội dung học sinh nhìn thấy và cấu hình chế độ làm bài.
            </p>
            <p
              role="status"
              className={`mt-2 text-[12px] font-bold ${
                hasUnsavedChanges ? "text-indigo-600" : "text-ink/45"
              }`}
            >
              {hasUnsavedChanges
                ? "Có thay đổi chưa lưu"
                : saveSucceeded
                  ? "Đã lưu thay đổi"
                  : "Đã lưu tất cả thay đổi"}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Link href="/admin/quiz-builder">
              <Button variant="ghost" size="sm">
                <SquarePen size={16} strokeWidth={2.5} />
                Tạo đề luyện tập
              </Button>
            </Link>
            <Button
              size="sm"
              variant={hasUnsavedChanges ? "ink" : "ghost"}
              onClick={() => void saveSettings()}
              disabled={!hasUnsavedChanges || isSaving}
            >
              <Check size={16} strokeWidth={3} />
              {isSaving ? "Đang lưu…" : "Lưu thay đổi"}
            </Button>
          </div>
        </div>
      )}

      {!studentsOnly ? (
        <>
          <AcademicYearRollover />
          <div className="mt-4 flex flex-col gap-4">
          <Slab className="px-5 py-5">
          <h2 className="text-[18px] font-black">Khối lớp đang mở</h2>
          <p className="mt-1 text-[13px] font-semibold text-ink/55">
            Khối chưa có đề đã phát hành vẫn hiện nhưng khoá với học sinh.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {ALL_GRADES.map((grade) => {
              const checked = draftSettings.enabledGrades.includes(grade);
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

            <Slab className="px-5 py-5">
            <h2 className="text-[18px] font-black">Môn học theo khối</h2>
            <p className="mt-1 text-[13px] font-semibold text-ink/55">
              Bật các môn học cho Lớp {settingsGrade}. Các môn được chia nhóm để dễ quản lý.
            </p>
            <div className="mt-4 space-y-5">
              {SUBJECT_GROUPS.map((group) => (
                <section key={group.name} aria-label={group.name}>
                  <h3 className="mb-2 text-[12px] font-black tracking-wide text-ink/55 uppercase">
                    {group.name}
                  </h3>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {group.subjectIds.map((subjectId) => {
                      const subject = SUBJECT_META[subjectId];
                      const available = isSubjectAvailableForGrade(
                        subjectId,
                        settingsGrade,
                      );
                      const checked =
                        available &&
                        (draftSettings.gradeSubjects[settingsGrade]?.[
                          subjectId
                        ] ?? false);
                      const count = quizzes.filter(
                        (quiz) =>
                          quiz.subject === subjectId &&
                          quiz.grade === settingsGrade &&
                          quiz.isPublished,
                      ).length;
                      return (
                        <div
                          key={subjectId}
                          className={`flex min-w-0 items-center gap-2 rounded-xl border px-2.5 py-2 transition-colors ${
                            checked
                              ? "border-indigo-200 bg-indigo-50/60"
                              : "border-ink/8 bg-white"
                          }`}
                        >
                          <span
                            className="grid size-9 shrink-0 place-items-center rounded-[10px] text-[18px]"
                            style={{ background: subject.tint }}
                            aria-hidden
                          >
                            {subject.emoji}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-[12.5px] leading-tight font-extrabold">
                              {subject.name}
                            </p>
                            <p className="num mt-0.5 text-[11px] font-bold text-ink/45">
                              {available ? `${count} bài` : `Chưa áp dụng Lớp ${settingsGrade}`}
                            </p>
                          </div>
                          <Switch
                            checked={checked}
                            disabled={!available}
                            onChange={(next) =>
                              setDraftSettings((current) => {
                                const gradeSubjects = {
                                  ...current.gradeSubjects,
                                  [settingsGrade]: {
                                    ...current.gradeSubjects[settingsGrade],
                                    [subjectId]: next,
                                  },
                                };
                                return {
                                  ...current,
                                  gradeSubjects,
                                  grade1Subjects:
                                    settingsGrade === 1
                                      ? {
                                          ...current.grade1Subjects,
                                          [subjectId]: next,
                                        }
                                      : current.grade1Subjects,
                                };
                              })
                            }
                            label={`Mở môn ${subject.name} cho Lớp ${settingsGrade}`}
                          />
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))}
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
                    checked={draftSettings.quizPlayer[item.key]}
                    onChange={(next) =>
                      setDraftSettings((current) => ({
                        ...current,
                        quizPlayer: {
                          ...current.quizPlayer,
                          [item.key]: next,
                        },
                      }))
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
                  value={draftSettings.quizPlayer.minPasswordLength}
                  onChange={(e) =>
                    setDraftSettings((current) => ({
                    ...current,
                    quizPlayer: {
                        ...current.quizPlayer,
                        minPasswordLength: Math.min(
                          12,
                          Math.max(4, Number(e.target.value) || 4),
                        ),
                      },
                    }))
                  }
                  aria-label="Độ dài mật khẩu tối thiểu"
                  className="num h-10 w-16 rounded-lg border-[1.5px] border-ink/12 bg-sheet px-2 text-center text-[15px] font-bold outline-none focus:border-ink focus:bg-white"
                />
              </div>
            </div>
              </Slab>
          </div>
        </>
      ) : null}

      {studentsOnly ? (
          <Slab className="mt-4 px-5 py-5" id="students">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-ink/5">
              <Users size={18} strokeWidth={2.25} aria-hidden />
            </span>
            <div>
              <h2 className="text-[18px] font-black">
                {studentsOnly ? "Danh sách học sinh" : "Học sinh"}
              </h2>
              <p className="num text-[12px] font-bold text-ink/45">
                {students.length} tài khoản
              </p>
              <p className="mt-1 text-[12px] font-semibold text-ink/50">
                Xếp hạng theo tổng sao trong từng khối và lớp.
              </p>
              <p className="text-[12px] font-semibold text-ink/50">
                Click vào để nhận xét hoặc trao đổi với học sinh.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {progressError ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => void loadStudentProgress()}
                disabled={progressLoading}
              >
                <RefreshCw
                  size={15}
                  className={progressLoading ? "animate-spin" : ""}
                  aria-hidden
                />
                Thử tải lại
              </Button>
            ) : null}
            {currentUser?.role === "admin" ? (
              <Button
                size="sm"
                variant={studentFormOpen ? "ghost" : "ink"}
                onClick={() => {
                  setStudentFormOpen((open) => !open);
                  setStudentTemporaryPassword(null);
                }}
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
            ) : null}
          </div>
        </div>

        {progressError ? (
          <p
            role="alert"
            className="mt-3 rounded-xl bg-err/8 px-3 py-2 text-[13px] font-bold text-err"
          >
            Không thể tải thống kê học tập: {progressError}
          </p>
        ) : null}

        {studentFormOpen ? (
          <form
            onSubmit={submitStudent}
            className="mt-4 rounded-control border border-ink/8 bg-sheet px-4 py-4"
          >
            {studentTemporaryPassword ? (
              <div
                className="mb-3 rounded-xl border border-[#b8d7c0] bg-[#f0faf2] p-3"
                role="status"
              >
                <p className="text-[13px] font-extrabold">
                  Mật khẩu tạm — chỉ hiển thị lần này. Học sinh phải đổi mật khẩu khi đăng nhập.
                </p>
                <p className="mt-2 select-all rounded-lg bg-white px-3 py-2 font-mono font-bold tracking-wider">
                  {studentTemporaryPassword}
                </p>
              </div>
            ) : null}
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
              <SelectInput
                label="Niên khóa"
                value={form.academicYearId}
                onChange={(v) =>
                  setForm({ ...form, academicYearId: v })
                }
                options={academicYears.map((year) => ({
                  value: year.id,
                  label: year.code,
                }))}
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
          </form>
        ) : null}

        <StudentAnalyticsCharts
          students={chartStudents}
          loading={progressLoading}
          error={progressError}
        />

        <div className="mt-3 space-y-2">
          {orderedStudents.map((student) => {
            const rank = classRankings.get(student.id);
            const activity = activityByStudent.get(student.id);
            return (
              <div
                key={student.id}
                className="rounded-2xl border border-ink/8 bg-white p-2.5 transition-[transform,border-color,box-shadow] hover:-translate-y-px hover:border-ink/20 hover:shadow-raised active:translate-y-0"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/admin/students/${encodeURIComponent(student.id)}`}
                    className="flex min-w-[220px] flex-1 items-center gap-2.5 rounded-xl px-2 py-1.5 transition-[background,transform] hover:bg-sheet active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-ink"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Avatar emoji={student.avatarIcon} size={38} />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="block min-w-0 max-w-full truncate text-[14px] font-extrabold">
                            {student.fullName}
                          </span>
                          <span className="shrink-0 whitespace-nowrap">
                            {student.isActive ? (
                              <Chip tone="good">Hoạt động</Chip>
                            ) : (
                              <Chip>Đang khoá</Chip>
                            )}
                          </span>
                        </span>
                        <span className="mt-0.5 flex flex-wrap gap-x-2 text-[11px] font-semibold text-ink/50">
                          <span className="num min-w-0 max-w-full truncate">
                            {student.username}
                          </span>
                          <span>
                            Khối {student.grade} · Lớp {student.className}
                          </span>
                          <span className="num">
                            Hạng {rank ? `${rank.rank}/${rank.classSize}` : "—"} · ⭐{" "}
                            {student.totalStars}
                          </span>
                        </span>
                      </span>
                      <ChevronRight
                        size={18}
                        className="shrink-0 text-ink/35"
                        aria-hidden
                      />
                    </span>
                  </Link>
                  <div className="ml-auto flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
                    <span className="text-right text-[11px] font-semibold text-ink/50">
                      Last login: {formatLastLogin(student.lastLoginAt)}
                    </span>
                    {currentUser?.role === "admin" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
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
                        className="h-10 shrink-0 px-3 text-[12px]"
                      >
                        <KeyRound size={14} strokeWidth={2.25} />
                        Cấp lại mật khẩu
                      </Button>
                    ) : null}
                  </div>
                </div>
                <Link
                  href={`/admin/students/${encodeURIComponent(student.id)}`}
                  className="mt-2 grid grid-cols-3 gap-2 rounded-xl transition-[background,transform] hover:bg-sheet active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-ink"
                >
                  {[
                    {
                      label: "Lượt làm",
                      value: progressLoading
                        ? "…"
                        : progressError
                          ? "—"
                          : activity?.attemptsCount ?? 0,
                    },
                    {
                      label: "Đề đã làm",
                      value: progressLoading
                        ? "…"
                        : progressError
                          ? "—"
                          : activity?.completedQuizzesCount ?? 0,
                    },
                    {
                      label: "Tỉ lệ đúng",
                      value: progressLoading
                        ? "…"
                        : progressError
                          ? "—"
                          : activity?.accuracyPct === null ||
                              activity?.accuracyPct === undefined
                            ? "0%"
                            : `${activity.accuracyPct}%`,
                    },
                  ].map((metric) => (
                    <div
                      key={metric.label}
                      className="min-w-0 rounded-xl border border-ink/8 bg-sheet px-2.5 py-2"
                    >
                      <p className="truncate text-[10.5px] font-bold text-ink/50">
                        {metric.label}
                      </p>
                      <p className="num mt-0.5 truncate text-[14px] font-black text-ink">
                        {metric.value}
                      </p>
                    </div>
                  ))}
                </Link>
              </div>
            );
          })}
        </div>
        </Slab>
      ) : null}
    </AdminShell>
  );
}

export default function AdminSettingsPage() {
  return (
    <RequireUser role="admin">
      <AdminSettingsContent />
    </RequireUser>
  );
}
