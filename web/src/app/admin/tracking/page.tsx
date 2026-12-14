"use client";

import { useEffect, useMemo, useState } from "react";
import { BellRing, CheckCircle2, Clock3, LoaderCircle } from "lucide-react";
import { RequireUser } from "@/components/layout/require-user";
import { AdminShell } from "@/components/layout/admin-shell";
import { Avatar, Chip } from "@/components/ui/bits";
import { Button } from "@/components/ui/button";
import { Slab } from "@/components/ui/card";
import { SelectInput } from "@/components/ui/field";
import { TeacherCommentConversation } from "@/components/student/teacher-comment-conversation";
import { useApp } from "@/lib/store";
import { useToast } from "@/lib/toast";
import { SUBJECT_LIST, SUBJECT_META } from "@/lib/subjects";
import { sortTrackingStudents } from "@/lib/tracking-sort";
import type {
  QuizTrackingStatus,
  QuizTrackingStudent,
  TeacherCommentMessage,
} from "@/lib/types";

interface TrackingStudent extends QuizTrackingStudent {
  id: string;
  fullName: string;
  username: string;
  grade: number;
  className: string;
  avatarIcon: string;
}

interface TrackingResponse {
  quiz: { id: string; title: string; grade: number };
  trackingAvailable?: boolean;
  remindedStudentIds?: string[];
  students: TrackingStudent[];
}

const STATUS_META: Record<
  QuizTrackingStatus,
  { label: string; tone: "good" | "warn" | "neutral" }
> = {
  not_started: { label: "Chưa làm", tone: "neutral" },
  in_progress: { label: "Đang làm", tone: "warn" },
  completed: { label: "Đã làm xong", tone: "good" },
};

function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return minutes > 0
    ? `${minutes} phút ${remainingSeconds} giây`
    : `${remainingSeconds} giây`;
}

function TrackingContent() {
  const {
    quizzes,
    classSections,
    enrollments,
    selectedAcademicYearId,
    selectedClassSectionId,
  } = useApp();
  const { showToast } = useToast();
  const publishedQuizzes = useMemo(
    () => quizzes.filter((quiz) => quiz.isPublished),
    [quizzes],
  );
  const [selectedQuizId, setSelectedQuizId] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [tracking, setTracking] = useState<TrackingResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reminderIds, setReminderIds] = useState<Set<string>>(new Set());
  const [sendingStudentIds, setSendingStudentIds] = useState<Set<string>>(
    new Set(),
  );
  const [remindedStudentIds, setRemindedStudentIds] = useState<Set<string>>(
    new Set(),
  );

  const filteredQuizzes = useMemo(
    () =>
      publishedQuizzes.filter(
        (quiz) =>
          (!selectedClassSectionId ||
            quiz.grade ===
              classSections.find(
                (section) => section.id === selectedClassSectionId,
              )?.grade) &&
          (subjectFilter === "all" || quiz.subject === subjectFilter),
      ),
    [
      classSections,
      publishedQuizzes,
      selectedClassSectionId,
      subjectFilter,
    ],
  );

  useEffect(() => {
    if (
      selectedQuizId &&
      filteredQuizzes.some((quiz) => quiz.id === selectedQuizId)
    ) {
      return;
    }
    setSelectedQuizId(filteredQuizzes[0]?.id ?? "");
  }, [filteredQuizzes, selectedQuizId]);

  useEffect(() => {
    if (!selectedQuizId) return;
    let cancelled = false;
    let firstLoad = true;
    const load = async (showLoading: boolean) => {
      if (showLoading) {
        setLoading(true);
        setError(null);
        setTracking(null);
      }
      try {
        const response = await fetch(
          `/api/admin/quiz-tracking?quizId=${encodeURIComponent(selectedQuizId)}`,
          { credentials: "same-origin" },
        );
        const payload = (await response.json().catch(() => null)) as
          | TrackingResponse
          | { error?: string }
          | null;
        if (!response.ok) {
          throw new Error(
            payload && "error" in payload
              ? payload.error
              : "Không thể tải trạng thái làm bài.",
          );
        }
        if (!payload || !("students" in payload)) {
          throw new Error("Máy chủ trả về dữ liệu theo dõi không hợp lệ.");
        }
        if (!cancelled) {
          setTracking(payload);
          if (showLoading) setReminderIds(new Set());
          setRemindedStudentIds(
            new Set(payload.remindedStudentIds ?? []),
          );
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Không thể tải trạng thái làm bài.",
          );
        }
      } finally {
        if (!cancelled && showLoading) setLoading(false);
      }
    };
    void load(firstLoad);
    firstLoad = false;
    const interval = window.setInterval(() => {
      void load(false);
    }, 5_000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [selectedQuizId]);

  const selectedQuiz = filteredQuizzes.find(
    (quiz) => quiz.id === selectedQuizId,
  );
  const visibleStudents = useMemo(
    () =>
      sortTrackingStudents(
        (tracking?.students ?? []).filter((student) => {
          if (!selectedAcademicYearId) return true;
          return enrollments.some(
            (enrollment) =>
              enrollment.userId === student.studentId &&
              enrollment.academicYearId === selectedAcademicYearId &&
              (!selectedClassSectionId ||
                enrollment.classSectionId === selectedClassSectionId),
          );
        }),
      ),
    [
      enrollments,
      selectedAcademicYearId,
      selectedClassSectionId,
      tracking,
    ],
  );

  const sendReminders = async (studentIds: string[]) => {
    if (
      !selectedQuiz ||
      studentIds.length === 0 ||
      sendingStudentIds.size > 0
    ) {
      return;
    }
    setSendingStudentIds(new Set(studentIds));
    try {
      const response = await fetch("/api/admin/quiz-reminders", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quizId: selectedQuiz.id,
          studentIds,
          message: `Cô giáo nhắc con hoàn thành đề "${selectedQuiz.title}" trong môn ${SUBJECT_META[selectedQuiz.subject].name}.`,
        }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { reminderCount?: number; error?: string }
        | null;
      if (!response.ok) {
        throw new Error(payload?.error ?? "Không thể gửi lời nhắc.");
      }
      showToast(
        `Đã nhắc ${payload?.reminderCount ?? studentIds.length} học sinh.`,
        "success",
      );
      setRemindedStudentIds((current) => {
        const next = new Set(current);
        studentIds.forEach((studentId) => next.add(studentId));
        return next;
      });
      setReminderIds((current) => {
        const next = new Set(current);
        studentIds.forEach((studentId) => next.delete(studentId));
        return next;
      });
    } catch (sendError) {
      showToast(
        sendError instanceof Error
          ? sendError.message
          : "Không thể gửi lời nhắc.",
        "error",
      );
    } finally {
      setSendingStudentIds(new Set());
    }
  };

  const sendComment = async (
    studentId: string,
    attemptId: string | null,
    message: string,
  ) => {
    const response = await fetch(
      `/api/admin/students/${encodeURIComponent(studentId)}/comments`,
      {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ attemptId, message }),
      },
    );
    const payload = (await response.json().catch(() => null)) as
      | { message?: TeacherCommentMessage; error?: string }
      | null;
    if (!response.ok || !payload?.message) {
      throw new Error(payload?.error ?? "Không thể gửi nhận xét.");
    }
    setTracking((current) =>
      current
        ? {
            ...current,
            students: current.students.map((student) =>
              student.id === studentId
                ? {
                    ...student,
                    messages: [...(student.messages ?? []), payload.message!],
                  }
                : student,
            ),
          }
        : current,
    );
  };

  const editComment = async (commentId: string, message: string) => {
    if (!tracking) return;
    const student = tracking.students.find((item) =>
      item.messages?.some((comment) => comment.id === commentId),
    );
    if (!student) {
      throw new Error("Không tìm thấy nhận xét cần chỉnh sửa.");
    }
    const response = await fetch(
      `/api/admin/students/${encodeURIComponent(student.id)}/comments`,
      {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ commentId, message }),
      },
    );
    const payload = (await response.json().catch(() => null)) as
      | { message?: TeacherCommentMessage; error?: string }
      | null;
    if (!response.ok || !payload?.message) {
      throw new Error(payload?.error ?? "Không thể cập nhật nhận xét.");
    }
    setTracking((current) =>
      current
        ? {
            ...current,
            students: current.students.map((item) =>
              item.id === student.id
                ? {
                    ...item,
                    messages: (item.messages ?? []).map((comment) =>
                      comment.id === commentId ? payload.message! : comment,
                    ),
                  }
                : item,
            ),
          }
        : current,
    );
  };

  const toggleReminder = (studentId: string) => {
    setReminderIds((current) => {
      const next = new Set(current);
      if (next.has(studentId)) next.delete(studentId);
      else next.add(studentId);
      return next;
    });
  };

  return (
    <AdminShell>
      <div>
        <h1 className="text-[26px] font-black md:text-[30px]">
          Theo dõi & nhắc nhở
        </h1>
        <p className="mt-1 text-[14px] font-semibold text-ink/60">
          Chọn đề để xem tiến độ từng học sinh và gửi lời nhắc làm bài.
        </p>
      </div>

      <Slab className="mt-4 px-5 py-5">
        <div className="grid gap-3 md:grid-cols-2">
          <SelectInput
            label="Môn học"
            value={subjectFilter}
            onChange={setSubjectFilter}
            options={[
              { value: "all", label: "Tất cả môn" },
              ...SUBJECT_LIST.map((subject) => ({
                value: subject.id,
                label: subject.name,
              })),
            ]}
          />
          <SelectInput
            label="Bộ đề"
            value={selectedQuizId}
            onChange={setSelectedQuizId}
            options={filteredQuizzes.map((quiz) => ({
              value: quiz.id,
              label: `${quiz.title} · Lớp ${quiz.grade}`,
            }))}
          />
        </div>
      </Slab>

      {error ? (
        <p
          role="alert"
          className="mt-4 rounded-xl bg-err/8 px-4 py-3 text-[13px] font-bold text-err"
        >
          {error}
        </p>
      ) : null}

      {!loading && selectedQuizId === "" ? (
        <p className="mt-4 rounded-xl bg-sheet px-4 py-3 text-[13px] font-bold text-ink/55">
          Không có bộ đề phù hợp với bộ lọc hiện tại.
        </p>
      ) : null}

      {!loading && tracking?.trackingAvailable === false ? (
        <p
          role="status"
          className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] font-bold text-amber-900"
        >
          Chưa thể theo dõi trạng thái đang làm vì cơ sở dữ liệu chưa được
          cập nhật. Kết quả đã hoàn thành vẫn được hiển thị.
        </p>
      ) : null}

      {loading ? (
        <div className="mt-4 flex items-center gap-2 text-[13px] font-bold text-ink/55">
          <LoaderCircle className="animate-spin" size={18} aria-hidden />
          Đang tải trạng thái…
        </div>
      ) : null}

      {!loading && tracking ? (
        <Slab className="mt-4 px-5 py-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[18px] font-black">{tracking.quiz.title}</h2>
              <p className="mt-1 text-[12px] font-semibold text-ink/55">
                {visibleStudents.length}/{tracking.students.length} học sinh đang
                hiển thị
              </p>
            </div>
            <Button
              size="sm"
              variant="ghost"
              disabled={
                reminderIds.size === 0 || sendingStudentIds.size > 0
              }
              onClick={() => void sendReminders([...reminderIds])}
            >
              {sendingStudentIds.size > 0 ? (
                <LoaderCircle
                  size={16}
                  strokeWidth={2.5}
                  className="animate-spin"
                />
              ) : (
                <BellRing size={16} strokeWidth={2.5} />
              )}
              {sendingStudentIds.size > 0
                ? "Đang gửi..."
                : `Nhắc ${reminderIds.size} học sinh`}
            </Button>
          </div>

          <div className="mt-4 space-y-3">
            {visibleStudents.map((student) => {
              const statusMeta = STATUS_META[student.status];
              const wrongQuestions =
                student.wrongQuestionIds
                  ?.map((questionId) =>
                    selectedQuiz?.questions.find(
                      (question) => question.id === questionId,
                    ),
                  )
                  .filter(Boolean) ?? [];
              return (
                <article
                  key={student.id}
                  className="rounded-2xl border border-ink/8 bg-white p-4"
                >
                  <div className="flex flex-wrap items-start gap-3">
                    <input
                      type="checkbox"
                      checked={reminderIds.has(student.id)}
                      onChange={() => toggleReminder(student.id)}
                      aria-label={`Chọn ${student.fullName} để nhắc làm bài`}
                      className="mt-3 size-5 accent-indigo-600"
                    />
                    <Avatar emoji={student.avatarIcon} size={42} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[15px] font-black">
                          {student.fullName}
                        </p>
                        <Chip
                          tone={
                            statusMeta.tone === "good"
                              ? "good"
                              : statusMeta.tone === "warn"
                                ? "warn"
                                : "neutral"
                          }
                        >
                          {statusMeta.label}
                        </Chip>
                      </div>
                      <p className="mt-1 text-[12px] font-semibold text-ink/55">
                        {student.username} · Lớp {student.className}
                      </p>
                      {student.status === "in_progress" ? (
                        <div className="mt-2 flex items-center gap-2">
                          <div
                            className="h-2 flex-1 overflow-hidden rounded-full bg-ink/8"
                            role="progressbar"
                            aria-label={`Tiến độ làm bài của ${student.fullName}`}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={student.progressPct ?? 0}
                          >
                            <div
                              className="h-full rounded-full bg-[#f59e0b] transition-[width] duration-300"
                              style={{
                                width: `${student.progressPct ?? 0}%`,
                              }}
                            />
                          </div>
                          <span className="num w-10 text-right text-[11px] font-extrabold text-ink/55">
                            {student.progressPct ?? 0}%
                          </span>
                        </div>
                      ) : null}
                    </div>
                    <Button
                        size="sm"
                        variant={
                          remindedStudentIds.has(student.id)
                            ? "success"
                            : "ghost"
                        }
                        disabled={sendingStudentIds.size > 0}
                        onClick={() => void sendReminders([student.id])}
                      >
                        {sendingStudentIds.has(student.id) ? (
                          <LoaderCircle
                            size={15}
                            strokeWidth={2.5}
                            className="animate-spin"
                          />
                        ) : remindedStudentIds.has(student.id) ? (
                          <CheckCircle2 size={15} strokeWidth={2.5} />
                        ) : (
                          <BellRing size={15} strokeWidth={2.5} />
                        )}
                        {sendingStudentIds.has(student.id)
                          ? "Đang gửi..."
                          : remindedStudentIds.has(student.id)
                            ? "Đã nhắc làm bài"
                            : "Nhắc làm bài"}
                    </Button>
                  </div>

                  {student.status === "completed" ? (
                    <div className="mt-3 grid gap-2 sm:grid-cols-3">
                      <div className="rounded-xl bg-sheet px-3 py-2">
                        <p className="text-[11px] font-bold text-ink/50">
                          Thời gian
                        </p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-[13px] font-black">
                          <Clock3 size={15} aria-hidden />
                          {formatDuration(student.durationSeconds ?? 0)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-sheet px-3 py-2">
                        <p className="text-[11px] font-bold text-ink/50">
                          Câu đúng
                        </p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-[13px] font-black">
                          <CheckCircle2 size={15} aria-hidden />
                          {student.score ?? 0}/{student.totalQuestions ?? 0}
                        </p>
                      </div>
                      <div className="rounded-xl bg-sheet px-3 py-2">
                        <p className="text-[11px] font-bold text-ink/50">
                          Câu sai
                        </p>
                        <p className="mt-0.5 text-[13px] font-black">
                          {(student.totalQuestions ?? 0) -
                            (student.score ?? 0)}
                        </p>
                      </div>
                    </div>
                  ) : null}

                  {student.status === "completed" &&
                  wrongQuestions.length > 0 ? (
                    <div className="mt-3 rounded-xl border border-err/15 bg-err/5 px-3 py-2">
                      <p className="text-[12px] font-black text-err">
                        Câu học sinh làm sai
                      </p>
                      <ul className="mt-1 space-y-1 text-[12px] font-semibold text-ink/70">
                        {wrongQuestions.map((question) => (
                          <li key={question?.id}>
                            • {question?.prompt ?? "Câu hỏi không còn tồn tại"}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  <TeacherCommentConversation
                      title={
                        student.status === "completed"
                          ? "Nhận xét lượt làm bài"
                          : "Nhận xét học sinh"
                      }
                      messages={student.messages ?? []}
                      viewer="staff"
                      canReply
                      onReply={(message) =>
                        sendComment(
                          student.id,
                          student.status === "completed"
                            ? (student.attemptId ?? null)
                            : null,
                          message,
                        )
                      }
                      onEdit={editComment}
                      className="mt-3 bg-sheet shadow-none"
                  />
                </article>
              );
            })}
          </div>
        </Slab>
      ) : null}
    </AdminShell>
  );
}

export default function AdminTrackingPage() {
  return (
    <RequireUser role="admin" allowStaff>
      <TrackingContent />
    </RequireUser>
  );
}
