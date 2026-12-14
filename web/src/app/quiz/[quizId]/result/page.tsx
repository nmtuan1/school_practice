"use client";

import Link from "next/link";
import Image from "next/image";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, Check, Home, RotateCcw, X } from "lucide-react";
import { RequireUser } from "@/components/layout/require-user";
import { Button } from "@/components/ui/button";
import { Slab } from "@/components/ui/card";
import { Chip } from "@/components/ui/bits";
import { TeacherCommentConversation } from "@/components/student/teacher-comment-conversation";
import { correctLabel, storedAnswerLabel } from "@/lib/answers";
import { attemptsFor, formatDuration } from "@/lib/scoring";
import { hasStaffComment, messagesForAttempt } from "@/lib/student-comments";
import { useApp } from "@/lib/store";
import { SUBJECT_META } from "@/lib/subjects";

function formatEnglishDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return minutes === 0
    ? `${remainingSeconds} sec`
    : `${minutes} min ${String(remainingSeconds).padStart(2, "0")} sec`;
}

function ResultContent() {
  const params = useParams<{ quizId: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    currentUser,
    quizzes,
    historyQuizzes,
    attempts,
    teacherComments,
    replyToTeacherComment,
    academicYears,
    classSections,
  } = useApp();

  const requestedAttemptId = searchParams.get("attempt");
  const quiz = [...quizzes, ...historyQuizzes].find(
    (q) => q.id === params.quizId,
  );
  const latest = currentUser
    ? requestedAttemptId
      ? attempts.find(
          (a) => a.id === requestedAttemptId && a.userId === currentUser.id,
        )
      : attemptsFor(attempts, currentUser.id, params.quizId)[0]
    : undefined;
  const attemptComments = latest
    ? messagesForAttempt(teacherComments, latest.id)
    : [];
  const hasAttemptFeedback = hasStaffComment(attemptComments);

  if (!quiz) {
    return (
      <div className="grid min-h-screen place-items-center bg-page px-5">
        <Slab className="px-6 py-10 text-center">
          <p className="text-[18px] font-black">Không tìm thấy bài luyện tập</p>
          <Link href="/dashboard" className="mt-3 inline-block">
            <Button variant="ghost">Về trang chủ</Button>
          </Link>
        </Slab>
      </div>
    );
  }

  const subject = SUBJECT_META[quiz.subject];
  const isEnglishQuiz = quiz.subject === "tieng-anh";
  const copy = isEnglishQuiz
    ? {
        missingPractice: "Practice not found",
        home: "Home",
        notStarted: "You have not tried this practice yet",
        start: "Start practice",
        chooseAnother: "Choose another practice",
        back: "Home",
        owlAlt: "Học Vui owl",
        score: "You got",
        correct: "correct",
        accuracy: "Accuracy",
        time: "Time",
        starsEarned: "Stars earned",
        retry: "Try this practice again",
        choosePractice: "Choose another practice",
        reviewTitle: "Questions to review",
        questionCount: "questions",
        allCorrect: "Great work! You got all {count} questions right.",
        chose: "You chose",
        correctAnswer: "Correct answer",
        practiceAgain: "Practice this question again",
      }
    : {
        missingPractice: "Không tìm thấy bài luyện tập",
        home: "Về trang chủ",
        notStarted: "Bé chưa làm bài này",
        start: "Bắt Đầu Làm Bài",
        chooseAnother: "Chọn bài khác",
        back: "Trang chủ",
        owlAlt: "Cú mèo Học Vui",
        score: "Đúng",
        correct: "câu",
        accuracy: "Độ chính xác",
        time: "Thời gian làm bài",
        starsEarned: "Sao mới nhận",
        retry: "Làm Lại Đề Này",
        choosePractice: "Chọn Bài Khác",
        reviewTitle: "Câu bé làm sai",
        questionCount: "câu",
        allCorrect: "Bé làm đúng hết cả {count} câu. Không có câu nào sai.",
        chose: "Bé chọn",
        correctAnswer: "Đáp án đúng",
        practiceAgain: "Luyện lại câu này",
      };

  if (!latest) {
    return (
      <div className="grid min-h-screen place-items-center bg-page px-5">
        <Slab className="max-w-[420px] px-6 py-10 text-center">
          <Image
            src="/owl-mascot.svg"
            alt=""
            width={96}
            height={96}
            unoptimized
            className="mx-auto size-24"
          />
          <p className="mt-3 text-[19px] font-black">{copy.notStarted}</p>
          <p className="mt-1.5 text-[14px] font-semibold text-ink/60">
            {quiz.title}
          </p>
          <div className="mt-5 flex flex-col gap-2.5">
            <Button onClick={() => router.push(`/quiz/${quiz.id}`)}>
              {copy.start}
            </Button>
            <Button variant="ghost" onClick={() => router.push(`/subjects/${quiz.subject}`)}>
              {copy.chooseAnother}
            </Button>
          </div>
        </Slab>
      </div>
    );
  }

  const wrongQuestions = latest.wrongQuestionIds
    .map((id) => quiz.questions.find((q) => q.id === id))
    .filter((q): q is NonNullable<typeof q> => Boolean(q));
  const attemptYear = academicYears.find(
    (year) => year.id === latest.academicYearId,
  );
  const attemptSection = classSections.find(
    (section) => section.id === latest.classSectionId,
  );

  return (
    <div className="min-h-screen bg-page pb-14">
      <div className="mx-auto w-full max-w-[880px] px-4 md:px-6">
        <div className="flex h-[72px] items-center justify-between gap-3 md:h-[88px]">
          <Link
            href="/dashboard"
            className="inline-flex h-11 items-center gap-2 rounded-xl px-3 text-[14.5px] font-extrabold text-ink/70 transition-colors hover:bg-ink/5 hover:text-ink"
          >
            <ArrowLeft size={18} strokeWidth={2.5} aria-hidden />
            {copy.back}
          </Link>
          <span className="num inline-flex items-center gap-1.5 rounded-lg bg-[#fff3df] px-2.5 py-1 text-[13px] font-bold">
            ⭐ {currentUser?.totalStars ?? 0}
          </span>
        </div>

        <div className="mb-3 rounded-xl border border-ink/8 bg-white px-4 py-3 text-[13px] font-extrabold text-ink/65">
          {attemptYear ? `Niên khóa ${attemptYear.code} · ` : ""}
          Lớp {attemptSection?.className ?? currentUser?.className} · Khối{" "}
          {attemptSection?.grade ?? latest.grade}
        </div>

        <Slab className="px-5 py-7 text-center md:px-9 md:py-8">
          <Image
            src="/owl-mascot.svg"
            alt={copy.owlAlt}
            width={104}
            height={104}
            unoptimized
            className="mx-auto size-[84px] md:size-[104px]"
          />

          <div
            className="mt-1 mb-3.5 flex items-center justify-center gap-2.5"
            aria-label={
              isEnglishQuiz
                ? `${latest.starsEarned} out of 3 stars`
                : `${latest.starsEarned} trên 3 sao`
            }
          >
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                style={{ animationDelay: `${0.05 + i * 0.13}s` }}
                className={`animate-pop-in text-[38px] leading-none md:text-[50px] ${
                  i < latest.starsEarned
                    ? "drop-shadow-[0_4px_0_rgba(217,125,0,0.28)]"
                    : "opacity-20 grayscale"
                } ${i === 1 ? "md:mb-2 md:text-[56px]" : ""}`}
                aria-hidden
              >
                ⭐
              </span>
            ))}
          </div>

          <span className="inline-flex items-center gap-2 rounded-lg bg-ink/5 px-2.5 py-1.5 text-[13px] font-extrabold text-ink/70">
            <span aria-hidden>{subject.emoji}</span>
            {isEnglishQuiz ? "English" : subject.name} · {quiz.title}
          </span>

          <h1 className="mt-3.5 text-[30px] leading-tight font-black md:text-[40px]">
            {copy.score} {latest.score} / {latest.totalQuestions} {copy.correct}{" "}
            <span className="font-extrabold text-ink/55">— {latest.accuracyPct}%</span>
          </h1>

          {hasAttemptFeedback ? (
            <TeacherCommentConversation
              title={
                isEnglishQuiz
                  ? "Teacher feedback"
                  : "Nhận xét và trao đổi với thầy cô"
              }
              messages={attemptComments}
              viewer={currentUser?.role === "student" ? "student" : "staff"}
              canReply={currentUser?.role === "student"}
              onReply={(message) =>
                replyToTeacherComment(latest.id, message).then(() => undefined)
              }
              className="mx-auto mt-4 max-w-[600px] text-left"
            />
          ) : null}

          <div className="mx-auto mt-5 flex max-w-[600px] flex-wrap items-stretch justify-center gap-y-4 md:mt-6 md:flex-nowrap">
            <div className="flex flex-1 flex-col items-center gap-1.5 px-4 md:px-7">
              <span className="text-[12.5px] font-extrabold whitespace-nowrap text-ink/55">
                {copy.accuracy}
              </span>
              <span className="num text-[21px] leading-none font-bold md:text-[24px]">
                {latest.accuracyPct}%
              </span>
            </div>
            <div className="flex flex-1 flex-col items-center gap-1.5 md:border-l md:border-ink/8 md:px-7">
              <span className="text-[12.5px] font-extrabold whitespace-nowrap text-ink/55">
                {copy.time}
              </span>
              <span className="num text-[21px] leading-none font-bold whitespace-nowrap md:text-[24px]">
                {isEnglishQuiz
                  ? formatEnglishDuration(latest.durationSeconds)
                  : formatDuration(latest.durationSeconds)}
              </span>
            </div>
            <div className="flex flex-1 flex-col items-center gap-1.5 md:border-l md:border-ink/8 md:px-7">
              <span className="text-[12.5px] font-extrabold whitespace-nowrap text-ink/55">
                {copy.starsEarned}
              </span>
              <span className="num text-[21px] leading-none font-bold md:text-[24px]">
                +{latest.starsEarned} ⭐
              </span>
            </div>
          </div>

          <div className="mt-6 flex flex-col items-stretch justify-center gap-2.5 md:mt-7 md:flex-row">
            <Button
              size="lg"
              onClick={() => router.push(`/quiz/${quiz.id}`)}
              className="md:h-[58px]"
            >
              {copy.retry}
              <RotateCcw size={18} strokeWidth={2.5} aria-hidden />
            </Button>
            <Button
              variant="ghost"
              size="lg"
              onClick={() => router.push(`/subjects/${quiz.subject}`)}
              className="md:h-[58px]"
            >
              {copy.choosePractice}
              <Home size={18} strokeWidth={2.5} aria-hidden />
            </Button>
          </div>
        </Slab>

        <div className="mt-7 flex items-end justify-between gap-4">
          <h2 className="text-[20px] font-black md:text-[21px]">{copy.reviewTitle}</h2>
          <span className="num text-[13px] font-semibold text-ink/55">
            {wrongQuestions.length} {copy.questionCount}
          </span>
        </div>

        {wrongQuestions.length === 0 ? (
          <div className="mt-1 flex items-center gap-3 border-t border-ink/8 py-5">
            <span className="grid size-8 place-items-center rounded-lg bg-ok-soft text-ok">
              <Check size={18} strokeWidth={3} aria-hidden />
            </span>
            <p className="text-[14.5px] font-bold text-ink/70">
              {copy.allCorrect.replace("{count}", String(latest.totalQuestions))}
            </p>
          </div>
        ) : (
          wrongQuestions.map((question, i) => {
            const chosen = storedAnswerLabel(
              question,
              latest.answersSnapshot?.[question.id],
            );
            return (
              <div
                key={question.id}
                className={`flex flex-col gap-3.5 py-5 md:flex-row md:items-start md:gap-5 ${
                  i === 0 ? "border-t border-ink/8" : ""
                } border-b border-ink/8`}
              >
                <div className="min-w-0 flex-1">
                  {question.imageUrl ? (
                    <Image
                      src={question.imageUrl}
                      alt={question.prompt}
                      width={820}
                      height={360}
                      unoptimized
                      className="mb-3 max-h-[220px] w-full rounded-control border border-ink/8 bg-sheet object-contain md:max-h-[300px]"
                    />
                  ) : question.stage ? (
                    <div className="mb-3 rounded-control border border-ink/8 bg-sheet px-3 py-4 text-center text-[24px]">
                      {question.stage}
                    </div>
                  ) : null}
                  <p className="text-[17px] leading-snug font-extrabold md:text-[18px]">
                    {question.prompt}
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <Chip tone="bad">
                      <X size={13} strokeWidth={3} aria-hidden />
                      {copy.chose} {chosen}
                    </Chip>
                    <Chip tone="good">
                      <Check size={13} strokeWidth={3} aria-hidden />
                      {copy.correctAnswer} {correctLabel(question)}
                    </Chip>
                  </div>
                  <p className="mt-2.5 text-[14px] leading-relaxed font-semibold text-ink/70">
                    {question.explanation}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => router.push(`/quiz/${quiz.id}`)}
                  className="w-full md:w-auto md:shrink-0"
                >
                  {copy.practiceAgain}
                </Button>
              </div>
            );
          })
        )}

      </div>
    </div>
  );
}

export default function ResultPage() {
  return (
    <RequireUser role="student" allowStaff>
      <Suspense
        fallback={<div className="min-h-screen bg-page" aria-busy="true" />}
      >
        <ResultContent />
      </Suspense>
    </RequireUser>
  );
}
