"use client";

import Link from "next/link";
import Image from "next/image";
import { useMemo, useState } from "react";
import { ArrowLeft, ChevronRight, Eye, RotateCcw } from "lucide-react";
import { RequireUser } from "@/components/layout/require-user";
import { StudentShell } from "@/components/layout/student-shell";
import { Slab } from "@/components/ui/card";
import { Stars } from "@/components/ui/bits";
import { TeacherCommentConversation } from "@/components/student/teacher-comment-conversation";
import {
  attemptsFor,
  buildAllProgress,
  formatDate,
  formatDuration,
  weightedAccuracy,
} from "@/lib/scoring";
import { hasStaffComment, messagesForAttempt } from "@/lib/student-comments";
import { useApp } from "@/lib/store";
import { SUBJECT_LIST } from "@/lib/subjects";
import type { SubjectId } from "@/lib/types";

function HistoryContent() {
  const {
    currentUser,
    quizzes,
    historyQuizzes,
    attempts,
    teacherComments,
    replyToTeacherComment,
    academicYears,
    classSections,
    currentAcademicYearId,
  } = useApp();
  const [filter, setFilter] = useState<SubjectId | "all">("all");
  const [academicYearFilter, setAcademicYearFilter] = useState("all");

  const progress = useMemo(
    () =>
      currentUser
        ? buildAllProgress(currentUser.id, currentUser.grade, quizzes, attempts)
        : [],
    [currentUser, quizzes, attempts],
  );

  const myAttempts = useMemo(
    () => (currentUser ? attemptsFor(attempts, currentUser.id) : []),
    [attempts, currentUser],
  );

  const strongest = progress.reduce<(typeof progress)[number] | null>(
    (best, p) => {
      if (p.attemptsCount === 0) return best;
      if (!best) return p;
      return p.bestAccuracyPct > best.bestAccuracyPct ? p : best;
    },
    null,
  );

  const filtered = myAttempts.filter(
    (attempt) =>
      (filter === "all" || attempt.subject === filter) &&
      (academicYearFilter === "all" ||
        (attempt.academicYearId ?? currentAcademicYearId) ===
          academicYearFilter),
  );
  const overallComments = teacherComments.filter(
    (comment) => comment.attemptId === null,
  );
  const hasOverallFeedback = hasStaffComment(overallComments);

  const quizTitle = (quizId: string) =>
    (historyQuizzes.length > 0 ? historyQuizzes : quizzes).find(
      (q) => q.id === quizId,
    )?.title ?? quizId;

  return (
    <StudentShell>
      <Link
        href="/dashboard"
        className="mb-3 inline-flex h-10 items-center gap-2 rounded-lg px-2 text-[13px] font-extrabold text-ink/65 transition-colors hover:bg-ink/5 hover:text-ink"
      >
        <ArrowLeft size={16} strokeWidth={2.5} aria-hidden />
        Về trang chủ
      </Link>
      <div className="flex items-end justify-between gap-4">
        <h1 className="text-[27px] font-black md:text-[32px]">Lịch sử học tập</h1>
        <span className="num text-[13px] font-semibold text-ink/55">
          {myAttempts.length} lần làm bài
        </span>
      </div>

      <Slab className="mt-4 grid grid-cols-2 gap-y-5 px-5 py-5 md:grid-cols-4 md:gap-0 md:divide-x md:divide-ink/8 md:px-2 md:py-6">
        <div className="px-1 md:px-6">
          <p className="text-[12.5px] font-extrabold text-ink/55">Bài đã làm</p>
          <p className="num mt-1.5 text-[26px] leading-none font-bold">
            {myAttempts.length}
          </p>
        </div>
        <div className="px-1 md:px-6">
          <p className="text-[12.5px] font-extrabold text-ink/55">Độ chính xác</p>
          <p className="num mt-1.5 text-[26px] leading-none font-bold">
            {weightedAccuracy(myAttempts)}%
          </p>
        </div>
        <div className="px-1 md:px-6">
          <p className="text-[12.5px] font-extrabold text-ink/55">Sao đã nhận</p>
          <p className="num mt-1.5 text-[26px] leading-none font-bold">
            <span className="mr-1 text-[19px]">⭐</span>
            {currentUser?.totalStars ?? 0}
          </p>
        </div>
        <div className="px-1 md:px-6">
          <p className="text-[12.5px] font-extrabold text-ink/55">Môn mạnh nhất</p>
          <p className="mt-1.5 truncate text-[19px] leading-none font-black">
            {strongest
              ? `${SUBJECT_LIST.find((s) => s.id === strongest.subject)?.name} ${strongest.bestAccuracyPct}%`
              : "Chưa có"}
          </p>
        </div>
      </Slab>

      {hasOverallFeedback ? (
        <TeacherCommentConversation
          title="Trao đổi chung với thầy cô"
          messages={overallComments}
          viewer="student"
          canReply
          onReply={(message) =>
            replyToTeacherComment(null, message).then(() => undefined)
          }
          className="mt-4"
        />
      ) : null}

      <div className="mt-5 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        {[
          { id: "all" as const, label: "Tất cả", count: myAttempts.length },
          ...SUBJECT_LIST.map((s) => ({
            id: s.id,
            label: s.name,
            count: myAttempts.filter((a) => a.subject === s.id).length,
          })),
        ].map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              aria-pressed={active}
              className={`inline-flex h-12 shrink-0 items-center gap-2 rounded-full border px-4 text-[14px] font-extrabold whitespace-nowrap transition-[background,border-color,color] ${
                active
                  ? "border-ink bg-ink text-[#FDFFFC]"
                  : "border-ink/8 bg-white text-ink/70 hover:border-ink/22 hover:text-ink"
              }`}
            >
              {tab.label}
              <span
                className={`num text-[12px] font-bold ${active ? "text-white/70" : "text-ink/45"}`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex items-center gap-2">
        <label
          htmlFor="history-academic-year"
          className="text-[13px] font-extrabold text-ink/55"
        >
          Niên khóa
        </label>
        <select
          id="history-academic-year"
          value={academicYearFilter}
          onChange={(event) => setAcademicYearFilter(event.target.value)}
          className="h-11 rounded-xl border border-ink/10 bg-white px-3 text-[13px] font-extrabold text-ink"
        >
          <option value="all">Tất cả niên khóa</option>
          {academicYears.map((year) => (
            <option key={year.id} value={year.id}>
              {year.code}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-3">
        {filtered.length === 0 ? (
          <Slab className="flex flex-col items-center gap-2 px-6 py-12 text-center">
            <Image
              src="/owl-mascot.svg"
              alt=""
              width={72}
              height={72}
              unoptimized
              className="size-[72px]"
            />
            <p className="text-[17px] font-extrabold">Chưa có lần làm bài nào</p>
            <p className="text-[14px] font-semibold text-ink/60">
              Bé chọn một môn ở trang chủ để bắt đầu.
            </p>
            <Link
              href="/dashboard"
              className="mt-2 inline-flex h-12 items-center gap-2 rounded-control bg-ink px-5 text-[15px] font-extrabold text-[#FDFFFC]"
            >
              Chọn môn học
              <ChevronRight size={16} strokeWidth={2.75} />
            </Link>
          </Slab>
        ) : (
          filtered.map((attempt, i) => {
            const subject = SUBJECT_LIST.find((s) => s.id === attempt.subject);
            const when = formatDate(attempt.completedAt);
            const attemptComments = messagesForAttempt(
              teacherComments,
              attempt.id,
            );
            const hasFeedback = hasStaffComment(attemptComments);
            const attemptAcademicYearId =
              attempt.academicYearId ?? currentAcademicYearId;
            const attemptYear = academicYears.find(
              (year) => year.id === attemptAcademicYearId,
            );
            const attemptSection = classSections.find(
              (section) => section.id === attempt.classSectionId,
            );
            const isCurrentAcademicYear =
              attemptAcademicYearId === currentAcademicYearId;
            return (
              <div
                key={attempt.id}
                className={`flex flex-col gap-3 py-4 md:grid md:grid-cols-[90px_132px_1fr_auto_auto] md:items-center md:gap-5 ${
                  i === 0 ? "border-t border-ink/8" : ""
                } border-b border-ink/8`}
              >
                <div className="flex items-center gap-2 md:block">
                  <span className="num text-[15px] font-bold">{when.date}</span>
                  <span className="num text-[12.5px] font-semibold text-ink/55 md:mt-0.5 md:block">
                    {when.time}
                  </span>
                </div>

                <div>
                  <span
                    className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[12px] font-extrabold"
                    style={{ background: subject?.tint, color: "var(--color-ink)" }}
                  >
                    <span aria-hidden>{subject?.emoji}</span>
                    {subject?.name}
                  </span>
                </div>

                <div className="min-w-0">
                  <p className="truncate text-[16px] font-extrabold">
                    {quizTitle(attempt.quizId)}
                  </p>
                  <p className="num mt-1 text-[12.5px] font-semibold text-ink/55">
                    {attempt.score}/{attempt.totalQuestions} câu ·{" "}
                    {attempt.accuracyPct}% · {formatDuration(attempt.durationSeconds)}
                  </p>
                  <p className="mt-1 text-[11.5px] font-bold text-ink/45">
                    {attemptYear ? `Niên khóa ${attemptYear.code} · ` : ""}
                    Lớp {attemptSection?.className ?? currentUser?.className} ·
                    Khối {attemptSection?.grade ?? attempt.grade}
                  </p>
                </div>

                <div className="flex items-center gap-3 md:justify-end">
                  <span className="num text-[19px] font-bold">
                    {attempt.score}/{attempt.totalQuestions}
                  </span>
                  <Stars count={attempt.starsEarned} size={13} />
                </div>

                <div className="flex items-center gap-1 md:justify-end">
                  {hasFeedback ? (
                    <Link
                      href={`/quiz/${attempt.quizId}/result?attempt=${attempt.id}`}
                      className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 text-[13px] font-extrabold text-emerald-800 hover:bg-emerald-100"
                    >
                      💬 Nhận xét
                    </Link>
                  ) : null}
                  {attempt.wrongQuestionIds.length > 0 ? (
                    <Link
                      href={`/quiz/${attempt.quizId}/result?attempt=${attempt.id}`}
                      className="inline-flex h-10 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-extrabold text-ink/70 transition-colors hover:bg-ink/5 hover:text-ink"
                    >
                      <Eye size={15} strokeWidth={2.25} />
                      Xem {attempt.wrongQuestionIds.length} câu sai
                    </Link>
                  ) : (
                    <span className="px-2.5 text-[12.5px] font-semibold text-ink/40">
                      Không có câu sai
                    </span>
                  )}
                  {isCurrentAcademicYear ? (
                    <Link
                      href={`/quiz/${attempt.quizId}`}
                      className="inline-flex h-10 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-extrabold text-ink/70 transition-colors hover:bg-ink/5 hover:text-ink"
                    >
                      <RotateCcw size={15} strokeWidth={2.25} />
                      Làm lại
                    </Link>
                  ) : null}
                </div>
              </div>
            );
          })
        )}
      </div>
    </StudentShell>
  );
}

export default function HistoryPage() {
  return (
    <RequireUser role="student" allowStaff>
      <HistoryContent />
    </RequireUser>
  );
}
