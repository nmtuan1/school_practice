"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { AdminShell } from "@/components/layout/admin-shell";
import { RequireUser } from "@/components/layout/require-user";
import { Button } from "@/components/ui/button";
import { Slab } from "@/components/ui/card";
import { SelectInput } from "@/components/ui/field";
import { Avatar, Chip } from "@/components/ui/bits";
import { StudentAchievementHighlight } from "@/components/student/student-achievement-highlight";
import { TeacherCommentConversation } from "@/components/student/teacher-comment-conversation";
import { formatDate } from "@/lib/scoring";
import { SUBJECT_LIST } from "@/lib/subjects";
import type { TeacherCommentMessage } from "@/lib/types";

interface StudentProfile {
  id: string;
  username: string;
  fullName: string;
  avatarIcon: string;
  grade: number;
  className: string;
  totalStars: number;
  isActive: boolean;
}

interface StudentSubjectProgress {
  grade: number;
  subject: string;
  attemptsCount: number;
  completedQuizzesCount: number;
  bestAccuracyPct: number;
  starsEarned: number;
  lastPracticedAt: string | null;
}

interface StudentAttempt {
  attemptId: string;
  quizId: string;
  quizTitle: string;
  subject: string;
  grade: number;
  score: number;
  totalQuestions: number;
  accuracyPct: number;
  durationSeconds: number;
  completedAt: string;
  messages: TeacherCommentMessage[];
}

interface StudentDetailsResponse {
  student: StudentProfile;
  progress: StudentSubjectProgress[];
  overallMessages: TeacherCommentMessage[];
  attempts: StudentAttempt[];
}

function StudentDetailContent() {
  const params = useParams<{ userId: string }>();
  const studentId = params.userId;
  const [details, setDetails] = useState<StudentDetailsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [quizFilter, setQuizFilter] = useState("all");

  const loadDetails = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/admin/students/${encodeURIComponent(studentId)}/comments`,
        { credentials: "same-origin" },
      );
      const payload = (await response.json().catch(() => null)) as
        | (StudentDetailsResponse & { error?: string })
        | null;
      if (!response.ok) {
        throw new Error(payload?.error ?? "Không thể tải hồ sơ học sinh.");
      }
      if (
        !payload ||
        !payload.student ||
        !Array.isArray(payload.progress) ||
        !Array.isArray(payload.overallMessages) ||
        !Array.isArray(payload.attempts)
      ) {
        throw new Error("Máy chủ trả về hồ sơ học sinh không hợp lệ.");
      }
      setDetails(payload);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Không thể tải hồ sơ học sinh.",
      );
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    void loadDetails();
  }, [loadDetails]);

  const subjectOptions = useMemo(() => {
    const subjects = [...new Set(details?.attempts.map((attempt) => attempt.subject) ?? [])];
    return [
      { value: "all", label: "Tất cả môn" },
      ...subjects.map((subject) => ({
        value: subject,
        label: SUBJECT_LIST.find((item) => item.id === subject)?.name ?? subject,
      })),
    ];
  }, [details]);

  const quizOptions = useMemo(() => {
    const relevantAttempts =
      details?.attempts.filter(
        (attempt) =>
          subjectFilter === "all" || attempt.subject === subjectFilter,
      ) ?? [];
    const quizzes = new Map<string, { title: string; count: number }>();
    for (const attempt of relevantAttempts) {
      const quiz = quizzes.get(attempt.quizId) ?? {
        title: attempt.quizTitle,
        count: 0,
      };
      quiz.count += 1;
      quizzes.set(attempt.quizId, quiz);
    }
    return [
      { value: "all", label: "Chọn một đề…" },
      ...[...quizzes.entries()].map(([quizId, quiz]) => ({
        value: quizId,
        label: `${quiz.title} (${quiz.count} lượt làm)`,
      })),
    ];
  }, [details, subjectFilter]);

  const selectedAttempts =
    details?.attempts.filter(
      (attempt) =>
        (subjectFilter === "all" || attempt.subject === subjectFilter) &&
        (quizFilter === "all" || attempt.quizId === quizFilter),
    ) ?? [];
  const totalAttempts = details?.attempts.length ?? 0;
  const completedQuizzes = new Set(
    details?.attempts.map((attempt) => attempt.quizId) ?? [],
  ).size;
  const totalQuestions = details?.attempts.reduce(
    (sum, attempt) => sum + attempt.totalQuestions,
    0,
  );
  const totalCorrect = details?.attempts.reduce(
    (sum, attempt) => sum + attempt.score,
    0,
  );
  const overallAccuracy =
    totalQuestions && totalCorrect !== undefined
      ? Math.round((totalCorrect / totalQuestions) * 100)
      : 0;
  const studySeconds =
    details?.attempts.reduce(
      (sum, attempt) => sum + attempt.durationSeconds,
      0,
    ) ?? 0;
  const teacherFeedbackCount = [
    ...(details?.overallMessages ?? []),
    ...(details?.attempts.flatMap((attempt) => attempt.messages) ?? []),
  ].filter(
    (message) =>
      message.authorRole === "admin" || message.authorRole === "teacher",
  ).length;

  const sendMessage = async (attemptId: string | null, message: string) => {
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
    const newMessage = payload.message;

    setDetails((current) => {
      if (!current) return current;
      return attemptId
        ? {
            ...current,
            attempts: current.attempts.map((attempt) =>
              attempt.attemptId === attemptId
                ? { ...attempt, messages: [...attempt.messages, newMessage] }
                : attempt,
            ),
          }
        : {
            ...current,
            overallMessages: [...current.overallMessages, newMessage],
          };
    });
  };

  const editMessage = async (commentId: string, message: string) => {
    const response = await fetch(
      `/api/admin/students/${encodeURIComponent(studentId)}/comments`,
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
    const updatedMessage = payload.message;

    setDetails((current) => {
      if (!current) return current;
      const updateMessages = (messages: TeacherCommentMessage[]) =>
        messages.map((item) =>
          item.id === commentId ? updatedMessage : item,
        );
      return {
        ...current,
        overallMessages: updateMessages(current.overallMessages),
        attempts: current.attempts.map((attempt) => ({
          ...attempt,
          messages: updateMessages(attempt.messages),
        })),
      };
    });
  };

  if (loading && !details) {
    return (
      <AdminShell>
        <p className="py-8 text-center text-[14px] font-semibold text-ink/55">
          Đang tải hồ sơ học sinh…
        </p>
      </AdminShell>
    );
  }

  if (error && !details) {
    return (
      <AdminShell>
        <Slab className="mx-auto mt-6 max-w-[560px] px-5 py-5">
          <p role="alert" className="text-[14px] font-bold text-err">
            {error}
          </p>
          <div className="mt-4 flex gap-2">
            <Button size="sm" variant="ghost" onClick={() => void loadDetails()}>
              <RefreshCw size={15} aria-hidden />
              Thử lại
            </Button>
            <Link href="/admin/students">
              <Button size="sm" variant="ghost">
                Quay lại danh sách
              </Button>
            </Link>
          </div>
        </Slab>
      </AdminShell>
    );
  }

  if (!details) return null;

  return (
    <AdminShell>
      <Link
        href="/admin/students"
        className="inline-flex h-10 items-center gap-2 rounded-lg px-2 text-[13px] font-extrabold text-ink/65 hover:bg-ink/5 hover:text-ink"
      >
        <ArrowLeft size={16} strokeWidth={2.5} aria-hidden />
        Danh sách học sinh
      </Link>

      <Slab className="mt-3 px-5 py-5">
        <div className="flex flex-wrap items-center gap-3">
          <Avatar emoji={details.student.avatarIcon} size={48} />
          <div className="min-w-0 flex-1">
            <h1 className="text-[22px] leading-tight font-black">
              {details.student.fullName}
            </h1>
            <p className="mt-1 text-[13px] font-semibold text-ink/55">
              {details.student.username} · Khối {details.student.grade} · Lớp{" "}
              {details.student.className}
            </p>
          </div>
          {details.student.isActive ? (
            <Chip tone="good">Đang hoạt động</Chip>
          ) : (
            <Chip>Đang khóa</Chip>
          )}
        </div>

      </Slab>

      <StudentAchievementHighlight
        studentName={details.student.fullName}
        completedQuizzesCount={completedQuizzes}
        attemptsCount={totalAttempts}
        starsCount={details.student.totalStars}
        accuracyPct={overallAccuracy}
        teacherFeedbackCount={teacherFeedbackCount}
        studySeconds={studySeconds}
      />

      {error ? (
        <p className="mt-3 rounded-xl bg-err/8 px-3 py-2 text-[13px] font-bold text-err" role="alert">
          {error}
        </p>
      ) : null}

      <section className="mt-5">
        <h2 className="mb-2 text-[18px] font-black">Nhận xét chung về tiến trình</h2>
        <TeacherCommentConversation
          title="Trao đổi chung với học sinh"
          messages={details.overallMessages}
          viewer="staff"
          canReply
          onReply={(message) => sendMessage(null, message)}
          onEdit={editMessage}
        />
      </section>

      <section className="mt-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-[18px] font-black">Nhận xét theo bài làm</h2>
            <p className="mt-1 text-[12px] font-semibold text-ink/50">
              Chọn môn và đề để mở các lượt làm, rồi ghi nhận xét hoặc trao đổi.
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => void loadDetails()}
            disabled={loading}
          >
            <RefreshCw
              size={15}
              className={loading ? "animate-spin" : ""}
              aria-hidden
            />
            Tải lại
          </Button>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <SelectInput
            label="Lọc theo môn"
            value={subjectFilter}
            onChange={(value) => {
              setSubjectFilter(value);
              setQuizFilter("all");
            }}
            options={[
              { value: "all", label: "Tất cả môn" },
              ...subjectOptions.filter((option) => option.value !== "all"),
            ]}
          />
          <SelectInput
            label="Chọn đề"
            value={quizFilter}
            onChange={setQuizFilter}
            options={quizOptions}
          />
        </div>

        {quizFilter === "all" ? (
          <Slab className="mt-3 px-4 py-4 text-[13px] font-semibold text-ink/55">
            Chọn một đề ở trên để xem từng lượt làm và nhận xét.
          </Slab>
        ) : selectedAttempts.length === 0 ? (
          <Slab className="mt-3 px-4 py-4 text-[13px] font-semibold text-ink/55">
            Không tìm thấy lượt làm cho đề này.
          </Slab>
        ) : (
          <div className="mt-3 space-y-3">
            {selectedAttempts.map((attempt) => {
              const date = formatDate(attempt.completedAt);
              return (
                <Slab key={attempt.attemptId} className="px-4 py-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-extrabold">{attempt.quizTitle}</p>
                      <p className="mt-1 text-[12px] font-semibold text-ink/50">
                        {date.date} {date.time} · {attempt.score}/
                        {attempt.totalQuestions} câu · {attempt.accuracyPct}%
                      </p>
                    </div>
                    <Chip>
                      {SUBJECT_LIST.find((subject) => subject.id === attempt.subject)
                        ?.name ?? attempt.subject}
                    </Chip>
                  </div>
                  <TeacherCommentConversation
                    title="Trao đổi về lượt làm này"
                    messages={attempt.messages}
                    viewer="staff"
                    canReply
                    onReply={(message) =>
                      sendMessage(attempt.attemptId, message)
                    }
                    onEdit={editMessage}
                    className="mt-3 bg-sheet shadow-none"
                  />
                </Slab>
              );
            })}
          </div>
        )}
      </section>
    </AdminShell>
  );
}

export default function AdminStudentDetailPage() {
  return (
    <RequireUser role="admin" allowStaff>
      <StudentDetailContent />
    </RequireUser>
  );
}
