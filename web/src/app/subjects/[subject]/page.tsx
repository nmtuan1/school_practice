"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  ChevronRight,
  Download,
  MessageCircle,
  Play,
  Target,
} from "lucide-react";
import { RequireUser } from "@/components/layout/require-user";
import { StudentShell } from "@/components/layout/student-shell";
import { Button } from "@/components/ui/button";
import { SectionHead, Slab } from "@/components/ui/card";
import { Chip, EmojiMedallion, Stars } from "@/components/ui/bits";
import {
  attemptsFor,
  formatDate,
  quizzesFor,
  weightedAccuracy,
} from "@/lib/scoring";
import { useApp } from "@/lib/store";
import { useToast } from "@/lib/toast";
import { hasStaffComment, messagesForAttempt } from "@/lib/student-comments";
import { getSubject } from "@/lib/subjects";
import { isStaffRole } from "@/lib/types";
import {
  buildUnresolvedWeakQuestionIdsByQuiz,
  buildWeakReviewQuestions,
} from "@/lib/weak-review";

function SubjectContent() {
  const params = useParams<{ subject: string }>();
  const subject = getSubject(params.subject);
  const {
    currentUser,
    quizzes,
    attempts,
    settings,
    teacherComments,
    staffSelectedGrade,
  } = useApp();
  const { showToast } = useToast();
  const [exportingQuizId, setExportingQuizId] = useState<string | null>(null);

  const isStaff = isStaffRole(currentUser?.role);
  const currentGrade = staffSelectedGrade;
  const isPracticePreview =
    isStaff ||
    (currentUser?.role === "student" && currentGrade !== currentUser.grade);

  const subjectQuizzes = useMemo(
    () => (subject ? quizzesFor(quizzes, subject.id, currentGrade) : []),
    [currentGrade, quizzes, subject],
  );
  const subjectAttempts = useMemo(
    () =>
      currentUser
        ? attemptsFor(attempts, currentUser.id).filter(
            (a) => a.subject === subject?.id && a.grade === currentGrade,
          )
        : [],
    [attempts, currentGrade, currentUser, subject],
  );
  const weakQuestionIdsByQuiz = useMemo(
    () =>
      currentUser
        ? buildUnresolvedWeakQuestionIdsByQuiz(
            subjectAttempts,
            subjectQuizzes,
            currentUser.id,
          )
        : new Map<string, Set<string>>(),
    [currentUser, subjectAttempts, subjectQuizzes],
  );
  const attemptsWithFeedback = useMemo(
    () =>
      new Set(
        subjectAttempts
          .filter((attempt) =>
            hasStaffComment(messagesForAttempt(teacherComments, attempt.id)),
          )
          .map((attempt) => attempt.id),
      ),
    [subjectAttempts, teacherComments],
  );

  if (!subject) {
    return (
      <StudentShell>
        <Slab className="mt-6 px-6 py-12 text-center">
          <p className="text-[18px] font-extrabold">Không tìm thấy môn học này</p>
          <Link
            href="/dashboard"
            className="mt-3 inline-block font-extrabold underline"
          >
            Về trang chủ
          </Link>
        </Slab>
      </StudentShell>
    );
  }

  const accuracy = weightedAccuracy(subjectAttempts);
  const stars = subjectAttempts.reduce((sum, a) => sum + a.starsEarned, 0);
  const completedQuizIds = new Set(subjectAttempts.map((a) => a.quizId));
  const weakReviewQuestions = currentUser
    ? buildWeakReviewQuestions(
        subjectQuizzes,
        subject.id,
        currentGrade,
        weakQuestionIdsByQuiz,
      )
    : [];
  const weakQuiz = weakReviewQuestions[0]?.quiz;
  const subjectEnabled =
    settings.gradeSubjects[currentGrade]?.[subject.id] ?? false;
  const isEnglishPractice = subject.id === "tieng-anh";
  const subjectLabel = isEnglishPractice ? "English" : subject.name;

  const exportQuiz = async (quiz: (typeof subjectQuizzes)[number]) => {
    setExportingQuizId(quiz.id);
    try {
      const { downloadQuizPdf } = await import("@/lib/quiz-pdf");
      downloadQuizPdf(quiz, isStaff);
      showToast(
        isEnglishPractice
          ? isStaff
            ? "Downloaded the practice PDF with teacher answers."
            : "Downloaded the practice PDF."
          : isStaff
            ? "Đã tải PDF đề thi kèm đáp án giáo viên."
            : "Đã tải PDF đề thi.",
        "success",
      );
    } catch (error) {
      showToast(
        error instanceof Error
          ? error.message
          : isEnglishPractice
            ? "Could not create the PDF."
            : "Không thể xuất file PDF.",
        "error",
      );
    } finally {
      setExportingQuizId(null);
    }
  };

  return (
    <StudentShell>
      <Link
        href="/dashboard"
        className="inline-flex h-14 items-center gap-2.5 rounded-control border border-ink/8 bg-white px-4 text-[15.5px] font-extrabold shadow-[0_3px_0_rgba(1,22,39,0.06)] transition-[transform,border-color] hover:-translate-y-px hover:border-ink/25"
      >
        <ArrowLeft size={19} strokeWidth={2.5} aria-hidden />
        {isEnglishPractice ? "Choose another subject" : "Quay lại chọn môn"}
      </Link>

      {isStaff ? (
        <div className="mt-3 rounded-control border border-star/35 bg-warn-soft px-4 py-3 text-[13px] font-bold text-ink/70">
          {isEnglishPractice
            ? `Student preview as ${currentUser?.role === "teacher" ? "teacher" : "admin"}. Practice attempts will not be saved to student results.`
            : `Đang xem giao diện học sinh bằng tài khoản ${currentUser?.role === "teacher" ? "giáo viên" : "quản trị"}. Lượt làm thử sẽ không được lưu vào kết quả học sinh.`}
        </div>
      ) : isPracticePreview ? (
        <div className="mt-3 rounded-control border border-star/35 bg-warn-soft px-4 py-3 text-[13px] font-bold text-ink/70">
          {isEnglishPractice
            ? `Practice preview for Grade ${currentGrade}. This attempt will not be saved.`
            : `Đang làm thử đề Lớp ${currentGrade}. Khi hoàn thành, lượt làm này sẽ không được lưu vào kết quả học tập.`}
        </div>
      ) : null}

      <Slab className="mt-4 flex flex-col gap-5 px-5 py-5 md:flex-row md:items-center md:justify-between md:px-7 md:py-6">
        <div className="flex items-center gap-4">
          <EmojiMedallion emoji={subject.emoji} tint={subject.tint} size="lg" />
          <div>
            <h1 className="text-[29px] leading-none font-black md:text-[38px]">
              {subjectLabel}
            </h1>
            <p className="mt-1.5 text-[14px] font-bold text-ink/55 md:text-[14.5px]">
              {isEnglishPractice
                ? `Grade ${currentGrade} · Term 1 · ${subjectQuizzes.length} practice sets`
                : `Lớp ${currentGrade} · Học kỳ 1 · ${subjectQuizzes.length} bài luyện tập`}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 border-t border-ink/8 pt-4 md:flex md:items-center md:gap-0 md:border-t-0 md:pt-0">
          <div className="md:px-6">
            <p className="text-[12.5px] font-extrabold whitespace-nowrap text-ink/55">
              {isEnglishPractice ? "Accuracy" : "Độ chính xác"}
            </p>
            <p className="num mt-1 text-[22px] leading-none font-bold md:text-[27px]">
              {accuracy}
              <span className="text-[16px] font-semibold text-ink/70">%</span>
            </p>
          </div>
          <div className="md:border-l md:border-ink/8 md:px-6">
            <p className="text-[12.5px] font-extrabold whitespace-nowrap text-ink/55">
              {isEnglishPractice ? "Stars earned" : "Sao đã nhận"}
            </p>
            <p className="num mt-1 text-[22px] leading-none font-bold md:text-[27px]">
              <span className="mr-1 text-[18px]">⭐</span>
              {stars}
            </p>
          </div>
          <div className="md:border-l md:border-ink/8 md:pl-6">
            <p className="text-[12.5px] font-extrabold whitespace-nowrap text-ink/55">
              {isEnglishPractice ? "Sets completed" : "Bài đã làm"}
            </p>
            <p className="num mt-1 text-[22px] leading-none font-bold md:text-[27px]">
              {completedQuizIds.size}
              <span className="text-[16px] font-semibold text-ink/70">
                /{subjectQuizzes.length}
              </span>
            </p>
          </div>
        </div>
      </Slab>

      {weakReviewQuestions.length > 0 && weakQuiz ? (
        <section className="mt-4 flex flex-wrap items-center gap-4 rounded-[20px] bg-star px-5 py-4 shadow-[0_4px_0_var(--color-star-edge)]">
          <span className="text-[30px] leading-none" aria-hidden>
            🎯
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[18px] font-black md:text-[21px]">
              {isEnglishPractice
                ? `${weakReviewQuestions.length} questions to review`
                : `${weakReviewQuestions.length} câu bé từng làm sai`}
            </h2>
            <p className="mt-0.5 text-[13.5px] font-bold text-ink/70">
              {isEnglishPractice
                ? `${completedQuizIds.size} English practice sets completed`
                : `Trong ${completedQuizIds.size} bài ${subject.name} đã hoàn thành`}
            </p>
            <p className="mt-1 text-[11px] font-semibold text-ink/65">
              {isEnglishPractice
                ? "A question leaves this list after two correct answers in a row."
                : "Câu sai sẽ được loại khỏi danh sách khi bé trả lời đúng 2 lần liên tiếp."}
            </p>
          </div>
          <Link
            href={`/quiz/${weakQuiz.id}?weak=1`}
            className="w-full md:w-auto"
          >
            <Button variant="ink" className="w-full md:w-auto" size="sm">
              {isEnglishPractice
                ? `Practice these ${weakReviewQuestions.length} questions`
                : `Luyện lại ${weakReviewQuestions.length} câu này`}
              <Play size={15} strokeWidth={2.75} aria-hidden />
            </Button>
          </Link>
        </section>
      ) : null}

      <SectionHead
        title={isEnglishPractice ? "Practice sets" : "Các bài luyện tập"}
        meta={`${subjectQuizzes.length} ${isEnglishPractice ? "sets" : "bài"}`}
        className="mt-8 mb-2.5"
      />

      {subjectQuizzes.length === 0 ? (
        <Slab className="flex flex-col items-center gap-2 px-6 py-12 text-center">
          <Target size={28} strokeWidth={2.25} className="text-ink/40" aria-hidden />
          <p className="text-[17px] font-extrabold">
            {isEnglishPractice ? "No practice sets yet" : "Môn này chưa có bài luyện tập"}
          </p>
          <p className="text-[14px] font-semibold text-ink/60">
            {isEnglishPractice
              ? subjectEnabled
                ? "Your teacher will add practice sets soon."
                : "This subject is currently closed."
              : subjectEnabled
                ? "Thầy cô sẽ sớm thêm đề cho môn này."
                : "Môn này đang tạm đóng trong phần cài đặt."}
          </p>
        </Slab>
      ) : (
        <Slab className="overflow-hidden">
          {subjectQuizzes.map((quiz, i) => {
            const quizAttempts = subjectAttempts.filter((a) => a.quizId === quiz.id);
            const bestStars = quizAttempts.reduce(
              (best, a) => Math.max(best, a.starsEarned),
              0,
            );
            const bestAcc = quizAttempts.reduce(
              (best, a) => Math.max(best, Number(a.accuracyPct)),
              0,
            );
            const done = quizAttempts.length > 0;
            const wrongQuestionCount =
              weakQuestionIdsByQuiz.get(quiz.id)?.size ?? 0;
            const commentedAttempts = quizAttempts.filter((attempt) =>
              attemptsWithFeedback.has(attempt.id),
            );

            return (
              <div
                key={quiz.id}
                className={`flex flex-col gap-3.5 px-4 py-4 transition-colors hover:bg-sheet md:flex-row md:items-center md:gap-6 md:px-6 md:py-5 ${
                  i > 0 ? "border-t border-ink/8" : ""
                }`}
              >
                <div className="min-w-0 flex-1">
                  <h3 className="text-[18px] leading-snug font-extrabold md:text-[19px]">
                    {quiz.title}
                  </h3>
                  <div className="mt-2 flex flex-wrap items-center gap-2.5">
                    <Chip>{quiz.topic}</Chip>
                    <span className="num text-[13px] font-semibold text-ink/55">
                      {quiz.questionCount} {isEnglishPractice ? "questions" : "câu"}
                    </span>
                    {done ? (
                      <>
                        <Stars count={bestStars} size={13} />
                        <span className="num text-[12.5px] font-semibold text-ink/55">
                          {bestAcc}%
                        </span>
                      </>
                    ) : (
                      <span className="num text-[12.5px] font-semibold text-ink/55">
                        {isEnglishPractice ? "Not started" : "Chưa làm"}
                      </span>
                    )}
                    {quiz.createdBy === "u_admin" &&
                    quiz.createdAt > "2026-12-01" ? (
                      <Chip tone="good">{isEnglishPractice ? "New" : "Đề mới"}</Chip>
                    ) : null}
                  </div>
                  <p
                    className={`mt-1 text-[11px] font-bold ${
                      wrongQuestionCount > 0
                        ? "text-amber-700"
                        : "text-ink/45"
                    }`}
                  >
                    {isEnglishPractice
                      ? wrongQuestionCount > 0
                        ? `${wrongQuestionCount} ${
                            wrongQuestionCount === 1 ? "question" : "questions"
                          } to review`
                        : "No questions to review"
                      : wrongQuestionCount > 0
                        ? `${wrongQuestionCount} câu sai cần làm lại`
                        : "Chưa có câu sai cần làm lại"}
                  </p>
                  {commentedAttempts.length > 0 ? (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <Chip tone="good">
                        <MessageCircle size={13} strokeWidth={2.5} aria-hidden />
                        {isEnglishPractice
                          ? `${commentedAttempts.length} feedback`
                          : `${commentedAttempts.length} lượt có nhận xét`}
                      </Chip>
                      {commentedAttempts.map((attempt) => {
                        const completedAt = formatDate(attempt.completedAt);
                        return (
                          <Link
                            key={attempt.id}
                            href={`/quiz/${quiz.id}/result?attempt=${attempt.id}`}
                            className="inline-flex h-9 items-center gap-1 rounded-lg bg-emerald-50 px-2.5 text-[12px] font-extrabold text-emerald-800 hover:bg-emerald-100"
                          >
                            {isEnglishPractice
                              ? `Feedback · ${completedAt.date}`
                              : `Xem nhận xét · ${completedAt.date}`}
                          </Link>
                        );
                      })}
                    </div>
                  ) : null}
                </div>

                <div className="flex gap-2 md:shrink-0">
                  <Link href={`/quiz/${quiz.id}`} className="flex-1 md:flex-none">
                    <Button
                      variant={done ? "navy" : "ghost"}
                      size="sm"
                      className="w-full md:h-[52px] md:px-5 md:text-[15.5px]"
                    >
                      {isEnglishPractice ? "Start practice" : "Bắt Đầu Làm Bài"}
                      <Play size={15} strokeWidth={2.75} aria-hidden />
                    </Button>
                  </Link>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={exportingQuizId === quiz.id}
                    onClick={() => void exportQuiz(quiz)}
                    className="shrink-0 whitespace-nowrap md:h-[52px]"
                  >
                    <Download size={15} strokeWidth={2.5} aria-hidden />
                    {exportingQuizId === quiz.id
                      ? isEnglishPractice
                        ? "Creating..."
                        : "Đang tạo..."
                      : isEnglishPractice
                        ? "Download PDF"
                        : "Tải PDF"}
                  </Button>
                </div>
              </div>
            );
          })}
        </Slab>
      )}

      {subjectAttempts.length > 0 ? (
        <p className="num mt-4 flex items-center gap-2 text-[12.5px] font-semibold text-ink/45">
          <ChevronRight size={14} strokeWidth={2.5} aria-hidden />
          Lần làm gần nhất{" "}
          {formatDate(
            subjectAttempts
              .map((a) => a.completedAt)
              .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0],
          ).date}
        </p>
      ) : null}
    </StudentShell>
  );
}

export default function SubjectPage() {
  return (
    <RequireUser>
      <SubjectContent />
    </RequireUser>
  );
}
