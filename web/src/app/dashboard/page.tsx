"use client";

import Link from "next/link";
import Image from "next/image";
import { useMemo } from "react";
import { ChevronRight, Clock, Flag, Lock } from "lucide-react";
import { RequireUser } from "@/components/layout/require-user";
import { StudentShell } from "@/components/layout/student-shell";
import { EmojiMedallion, ProgressBar, StarTab } from "@/components/ui/bits";
import { Sheet } from "@/components/ui/card";
import { TeacherCommentConversation } from "@/components/student/teacher-comment-conversation";
import { buildAllProgress, formatDate, weightedAccuracy } from "@/lib/scoring";
import { hasStaffComment } from "@/lib/student-comments";
import { useApp } from "@/lib/store";
import { SUBJECT_LIST, type SubjectMeta } from "@/lib/subjects";

function SubjectPreview({ subject }: { subject: SubjectMeta }) {
  switch (subject.id) {
    case "toan":
      return (
        <span className="num text-[24px] font-bold tracking-[0.03em]">
          3 + 4 ={" "}
          <b className="font-bold" style={{ color: subject.color }}>
            ?
          </b>
        </span>
      );
    case "tieng-viet":
      return (
        <>
          {["a", "ă", "â"].map((letter) => (
            <span
              key={letter}
              className="grid size-[34px] place-items-center rounded-[9px] border border-ink/8 bg-white text-[18px] font-black"
            >
              {letter}
            </span>
          ))}
          <span className="truncate text-[12.5px] font-bold text-ink/70">
            Âm và vần tuần 12
          </span>
        </>
      );
    case "tieng-anh":
      return (
        <>
          <span className="num flex items-center gap-2 text-[21px] font-semibold tracking-[0.06em]">
            cat <span className="text-[22px]">🐱</span>
          </span>
          <span className="truncate text-[12.5px] font-bold text-ink/70">
            Animals &amp; colours
          </span>
        </>
      );
    case "ai-digital":
      return (
        <>
          <span className="relative grid h-9 w-[60px] place-items-center rounded-lg border-2 border-ink bg-white">
            <Lock size={15} strokeWidth={2.5} aria-hidden />
            <span className="absolute -bottom-[5px] left-1/2 h-0.5 w-[22px] -translate-x-1/2 rounded-sm bg-ink" />
          </span>
          <span className="truncate text-[12.5px] font-bold text-ink/70">
            Mật khẩu và người lạ
          </span>
        </>
      );
  }
}

function DashboardContent() {
  const {
    currentUser,
    quizzes,
    attempts,
    settings,
    teacherComments,
    replyToTeacherComment,
  } = useApp();
  const progress = useMemo(
    () =>
      currentUser
        ? buildAllProgress(currentUser.id, currentUser.grade, quizzes, attempts)
        : [],
    [currentUser, quizzes, attempts],
  );
  const studentAttempts = useMemo(
    () =>
      currentUser
        ? attempts.filter((attempt) => attempt.userId === currentUser.id)
        : [],
    [attempts, currentUser],
  );
  const achievementStats = useMemo(
    () => ({
      completedQuizzesCount: new Set(
        studentAttempts.map((attempt) => attempt.quizId),
      ).size,
      attemptsCount: studentAttempts.length,
      accuracyPct: weightedAccuracy(studentAttempts),
      teacherFeedbackCount: teacherComments.filter(
        (message) =>
          message.studentId === currentUser?.id &&
          (message.authorRole === "admin" || message.authorRole === "teacher"),
      ).length,
      studySeconds: studentAttempts.reduce(
        (total, attempt) => total + attempt.durationSeconds,
        0,
      ),
    }),
    [studentAttempts, teacherComments, currentUser],
  );
  const totalStudyHours = Math.floor(achievementStats.studySeconds / 3600);
  const totalStudyMinutes = Math.floor(
    (achievementStats.studySeconds % 3600) / 60,
  );
  const studyTimeLabel =
    achievementStats.studySeconds < 60
      ? `${achievementStats.studySeconds} giây`
      : `${totalStudyHours} giờ ${totalStudyMinutes} phút`;

  const grade1Open = settings.enabledGrades.includes(1);
  const visibleSubjects = SUBJECT_LIST.filter(
    (s) => settings.grade1Subjects[s.id],
  );
  const totalQuizCount = visibleSubjects.reduce(
    (sum, s) =>
      sum +
      quizzes.filter(
        (q) => q.subject === s.id && q.grade === 1 && q.isPublished,
      ).length,
    0,
  );
  const overallComments = teacherComments.filter(
    (comment) => comment.attemptId === null,
  );
  const attemptsWithFeedback = new Set(
    teacherComments
      .filter(
        (comment) =>
          comment.attemptId !== null &&
          (comment.authorRole === "admin" || comment.authorRole === "teacher"),
      )
      .map((comment) => comment.attemptId),
  );

  return (
    <StudentShell>
      <section
        aria-labelledby="student-achievements-heading"
        className="relative mb-4 overflow-hidden rounded-card border border-[#f1d58a] bg-gradient-to-br from-[#fff8df] via-[#fffdf5] to-[#edf8ef] px-4 py-4 shadow-lift md:px-6 md:py-5"
      >
        <div className="flex items-start gap-3">
          <span
            className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/80 text-[26px] shadow-[0_3px_0_rgba(1,22,39,0.06)] md:size-14 md:text-[30px]"
            aria-hidden
          >
            🏆
          </span>
          <div className="min-w-0">
            <p className="text-[12px] font-extrabold uppercase tracking-wide text-[#8a6413]">
              Thành tích học tập
            </p>
            <h1
              id="student-achievements-heading"
              className="mt-0.5 text-[20px] leading-tight font-black text-ink md:text-[25px]"
            >
              {currentUser?.fullName
                ? achievementStats.attemptsCount > 0
                  ? `Chúc mừng, ${currentUser.fullName}!`
                  : `Chào mừng con, ${currentUser.fullName}!`
                : "Chào mừng con!"}
            </h1>
            <p className="mt-1 text-[13px] leading-relaxed font-semibold text-ink/65">
              {achievementStats.attemptsCount > 0
                ? `Con đã hoàn thành ${achievementStats.completedQuizzesCount} đề bài qua ${achievementStats.attemptsCount} lượt làm. Cùng tiếp tục cố gắng nhé!`
                : "Hãy chọn một môn học để bắt đầu hành trình và thu thập những ngôi sao đầu tiên nhé!"}
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {[
            {
              icon: "📝",
              label: "Đề đã hoàn thành",
              value: achievementStats.completedQuizzesCount,
            },
            {
              icon: "✏️",
              label: "Lượt làm bài",
              value: achievementStats.attemptsCount,
            },
            {
              icon: "⭐",
              label: "Sao hiện có",
              value: currentUser?.totalStars ?? 0,
            },
            {
              icon: "🎯",
              label: "Tỉ lệ trả lời đúng",
              value: `${achievementStats.accuracyPct}%`,
            },
            {
              icon: "💬",
              label: "Nhận xét thầy cô",
              value: achievementStats.teacherFeedbackCount,
            },
            {
              icon: "⏱️",
              label: "Thời gian học",
              value: studyTimeLabel,
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="min-w-0 rounded-xl border border-white/80 bg-white/75 px-3 py-2.5"
            >
              <p className="flex items-center gap-1.5 text-[10.5px] leading-tight font-bold text-ink/55 sm:text-[11px]">
                <span aria-hidden>{stat.icon}</span>
                <span className="truncate">{stat.label}</span>
              </p>
              <p className="num mt-1 text-[19px] leading-none font-black text-ink md:text-[22px]">
                {stat.value}
              </p>
            </div>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-2.5 rounded-[20px] bg-sheet px-3.5 py-3 md:gap-5 md:px-5 md:py-3.5">
        <span className="text-[12.5px] font-extrabold text-ink/55">
          Khối đang mở
        </span>
        {grade1Open ? (
          <span className="flex h-[52px] w-[86px] flex-col items-center justify-center rounded-control border-[1.5px] border-[#2563eb] bg-toan text-[15px] font-extrabold text-ink shadow-[0_4px_0_#2563eb]">
            Lớp 1
            <span className="text-[10px] text-ink/75">Đang học</span>
          </span>
        ) : (
          <span className="text-[13px] font-bold text-ink/60">
            Lớp 1 đang tạm đóng
          </span>
        )}
        <span className="text-[12.5px] font-semibold text-ink/50">
          Các khối lớp khác sẽ sớm ra mắt.
        </span>
      </div>

      {hasStaffComment(overallComments) ? (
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

      <div className="mt-7 mb-3.5 flex flex-col items-start gap-1 md:flex-row md:items-end md:justify-between md:gap-4">
        <h2 className="text-[22px] font-black md:text-[26px]">Các môn của Lớp 1</h2>
        <span className="num text-[13px] font-semibold text-ink/55 md:text-[13.5px]">
          {visibleSubjects.length} môn · {totalQuizCount} bài luyện tập
        </span>
      </div>

      {visibleSubjects.length === 0 || !grade1Open ? (
        <Sheet className="flex flex-col items-center gap-3 px-6 py-12 text-center">
          <Image
            src="/owl-mascot.svg"
            alt=""
            width={72}
            height={72}
            unoptimized
            className="size-[72px]"
          />
          <p className="text-[17px] font-extrabold">
            {!grade1Open ? "Lớp 1 đang tạm đóng" : "Chưa có môn nào được mở"}
          </p>
          <p className="text-[14px] font-semibold text-ink/60">
            {!grade1Open
              ? "Thầy cô đã tạm đóng khối này trong phần cài đặt."
              : "Thầy cô cần bật môn học trong phần cài đặt."}
          </p>
        </Sheet>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6">
          {visibleSubjects.map((subject) => {
            const stat = progress.find((p) => p.subject === subject.id);
            const completed = stat?.completedQuizzesCount ?? 0;
            const total = stat?.totalQuizzesCount ?? 0;
            const weak = stat?.weakQuestionIds.length ?? 0;
            const pct = total === 0 ? 0 : Math.round((completed / total) * 100);
            const feedbackCount = attempts.filter(
              (attempt) =>
                attempt.userId === currentUser?.id &&
                attempt.subject === subject.id &&
                attemptsWithFeedback.has(attempt.id),
            ).length;

            return (
              <Link
                key={subject.id}
                href={`/subjects/${subject.id}`}
                className="relative block rounded-card border border-ink/8 bg-white px-4.5 pt-5 pb-4 shadow-lift transition-[transform,box-shadow] hover:-translate-y-0.5 hover:shadow-raised md:px-6 md:pt-[22px] md:pb-[18px]"
              >
                <StarTab
                  count={stat?.starsEarned ?? 0}
                  className="absolute -top-3 right-5"
                />
                <div className="flex items-start gap-3.5">
                  <EmojiMedallion emoji={subject.emoji} tint={subject.tint} />
                  <div className="min-w-0">
                    <h3 className="text-[21px] leading-tight font-black md:text-[24px]">
                      {subject.name}
                    </h3>
                    <p className="mt-1 text-[13.5px] font-bold text-ink/55">
                      Học kỳ 1 · Lớp 1
                    </p>
                  </div>
                </div>

                <Sheet className="mt-3.5 flex h-[58px] items-center gap-2.5 overflow-hidden px-3.5">
                  <SubjectPreview subject={subject} />
                </Sheet>

                <div className="mt-3.5 flex items-center gap-3">
                  <ProgressBar
                    value={pct}
                    color={subject.color}
                    className="flex-1"
                  />
                  <span className="num shrink-0 text-[12.5px] font-semibold text-ink/70">
                    {completed}/{total} bài
                  </span>
                </div>

                <div className="mt-3.5 flex items-center gap-2.5 border-t border-dashed border-ink/8 pt-3.5">
                  {weak > 0 ? (
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#fff3df] px-2.5 py-1.5 text-[12px] font-extrabold whitespace-nowrap text-[#7a4708]">
                      <Flag size={12} strokeWidth={2.5} aria-hidden />
                      Ôn {weak} câu hay sai
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-[12.5px] font-bold whitespace-nowrap text-ink/55">
                      <Clock size={13} strokeWidth={2.25} aria-hidden />
                      {stat?.lastPracticedAt
                        ? `Học lần cuối ${formatDate(stat.lastPracticedAt).date}`
                        : "Chưa làm bài nào"}
                    </span>
                  )}
                  {feedbackCount > 0 ? (
                    <span className="inline-flex items-center gap-1 text-[12px] font-extrabold text-[#176b42]">
                      💬 {feedbackCount} lượt có nhận xét
                    </span>
                  ) : null}
                  <span className="ml-auto inline-flex items-center gap-1 text-[14px] font-extrabold whitespace-nowrap">
                    Vào học
                    <ChevronRight size={16} strokeWidth={2.5} aria-hidden />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}

    </StudentShell>
  );
}

export default function DashboardPage() {
  return (
    <RequireUser role="student" allowStaff>
      <DashboardContent />
    </RequireUser>
  );
}
