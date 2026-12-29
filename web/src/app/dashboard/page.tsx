"use client";

import Link from "next/link";
import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BellRing,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Lock,
  X,
} from "lucide-react";
import { RequireUser } from "@/components/layout/require-user";
import { StudentShell } from "@/components/layout/student-shell";
import { EmojiMedallion, ProgressBar, StarTab } from "@/components/ui/bits";
import { Sheet } from "@/components/ui/card";
import { SelectInput } from "@/components/ui/field";
import { StudentAchievementHighlight } from "@/components/student/student-achievement-highlight";
import { ClassLeaderboards } from "@/components/student/class-leaderboards";
import { StudentSocialPanel } from "@/components/student/student-social-panel";
import { TeacherCommentConversation } from "@/components/student/teacher-comment-conversation";
import { buildAllProgress, formatDate, weightedAccuracy } from "@/lib/scoring";
import { hasStaffComment } from "@/lib/student-comments";
import { useApp } from "@/lib/store";
import { useToast } from "@/lib/toast";
import {
  ALL_GRADES,
  SUBJECT_LIST,
  SUBJECT_META,
  type SubjectMeta,
} from "@/lib/subjects";
import {
  isStaffRole,
  type QuizReminder,
  type QuizAttempt,
  type SubjectId,
  type TeacherCommentMessage,
} from "@/lib/types";

interface StudentDashboardAttempt {
  attemptId: string;
  quizId: string;
  subject: SubjectId;
  grade: number;
  score: number;
  totalQuestions: number;
  accuracyPct: number;
  starsEarned: number;
  durationSeconds: number;
  wrongQuestionIds: string[];
  completedAt: string;
  messages: TeacherCommentMessage[];
}

interface StudentDashboardDetails {
  student: {
    id: string;
    username: string;
    fullName: string;
    avatarIcon: string;
    grade: number;
    className: string;
    totalStars: number;
  };
  overallMessages: TeacherCommentMessage[];
  quizReminders: QuizReminder[];
  attempts: StudentDashboardAttempt[];
}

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
    case "kien-thuc-chung":
      return (
        <>
          <span className="text-[26px]" aria-hidden>
            🌍
          </span>
          <span className="truncate text-[12.5px] font-bold text-ink/70">
            Khám phá thế giới quanh em
          </span>
        </>
      );
    default:
      return (
        <>
          <span className="text-[26px]" aria-hidden>
            {subject.emoji}
          </span>
          <span className="truncate text-[12.5px] font-bold text-ink/70">
            {subject.name}
          </span>
        </>
      );
  }
}

function DashboardContent() {
  const {
    currentUser,
    users,
    quizzes,
    attempts,
    settings,
    teacherComments,
    replyToTeacherComment,
    quizReminders,
    dismissQuizReminder,
    academicYears,
    classSections,
    enrollments,
    selectedAcademicYearId,
    staffSelectedGrade,
    selectStaffGrade,
  } = useApp();
  const { showToast } = useToast();
  const gradeScrollerRef = useRef<HTMLDivElement>(null);
  const [canScrollGradesLeft, setCanScrollGradesLeft] = useState(false);
  const [canScrollGradesRight, setCanScrollGradesRight] = useState(true);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [staffClassSectionId, setStaffClassSectionId] = useState<
    string | null
  >(null);
  const [studentDetails, setStudentDetails] =
    useState<StudentDashboardDetails | null>(null);
  const [studentViewLoading, setStudentViewLoading] = useState(false);
  const [studentViewError, setStudentViewError] = useState<string | null>(null);
  const isStaff = isStaffRole(currentUser?.role);

  useEffect(() => {
    const scroller = gradeScrollerRef.current;
    if (!scroller) return;

    const updateScrollControls = () => {
      setCanScrollGradesLeft(scroller.scrollLeft > 1);
      setCanScrollGradesRight(
        scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 1,
      );
    };

    updateScrollControls();
    scroller.addEventListener("scroll", updateScrollControls, {
      passive: true,
    });
    const resizeObserver = new ResizeObserver(updateScrollControls);
    resizeObserver.observe(scroller);

    return () => {
      scroller.removeEventListener("scroll", updateScrollControls);
      resizeObserver.disconnect();
    };
  }, []);

  const scrollGrades = (direction: -1 | 1) => {
    const scroller = gradeScrollerRef.current;
    if (!scroller) return;

    scroller.scrollBy({
      left: scroller.clientWidth * 0.75 * direction,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  };

  const loadStudentDetails = useCallback(async (studentId: string) => {
    setStudentViewLoading(true);
    setStudentViewError(null);
    setStudentDetails(null);
    try {
      const yearQuery = selectedAcademicYearId
        ? `?academicYearId=${encodeURIComponent(selectedAcademicYearId)}`
        : "";
      const response = await fetch(
        `/api/admin/students/${encodeURIComponent(studentId)}/comments${yearQuery}`,
        { credentials: "same-origin" },
      );
      const payload = (await response.json().catch(() => null)) as
        | (StudentDashboardDetails & { error?: string })
        | null;
      if (!response.ok) {
        throw new Error(payload?.error ?? "Không thể tải giao diện học sinh.");
      }
      if (
        !payload?.student ||
        !Array.isArray(payload.overallMessages) ||
        !Array.isArray(payload.attempts) ||
        !Array.isArray(payload.quizReminders)
      ) {
        throw new Error("Máy chủ trả về dữ liệu học sinh không hợp lệ.");
      }
      setStudentDetails(payload);
    } catch (error) {
      setStudentViewError(
        error instanceof Error
          ? error.message
          : "Không thể tải giao diện học sinh.",
      );
    } finally {
      setStudentViewLoading(false);
    }
  }, [selectedAcademicYearId]);

  useEffect(() => {
    if (!isStaff || !selectedStudentId) {
      setStudentDetails(null);
      setStudentViewError(null);
      setStudentViewLoading(false);
      return;
    }
    void loadStudentDetails(selectedStudentId);
  }, [isStaff, loadStudentDetails, selectedStudentId]);

  useEffect(() => {
    setStaffClassSectionId(null);
  }, [selectedAcademicYearId, staffSelectedGrade]);

  useEffect(() => {
    setSelectedStudentId("");
  }, [
    selectedAcademicYearId,
    staffSelectedGrade,
    staffClassSectionId,
  ]);

  const staffClassSections = useMemo(
    () =>
      classSections
        .filter(
          (section) =>
            section.academicYearId === selectedAcademicYearId &&
            section.grade === staffSelectedGrade,
        )
        .sort(
          (first, second) =>
            first.className.localeCompare(second.className, "vi"),
        ),
    [classSections, selectedAcademicYearId, staffSelectedGrade],
  );
  const availableStaffGrades = useMemo(
    () =>
      currentUser?.role === "teacher"
        ? [
            ...new Set(
              classSections
                .filter(
                  (section) =>
                    section.academicYearId === selectedAcademicYearId,
                )
                .map((section) => section.grade),
            ),
          ].sort((first, second) => first - second)
        : ALL_GRADES,
    [classSections, currentUser?.role, selectedAcademicYearId],
  );

  useEffect(() => {
    if (
      currentUser?.role === "teacher" &&
      availableStaffGrades.length > 0 &&
      !availableStaffGrades.includes(staffSelectedGrade)
    ) {
      selectStaffGrade(availableStaffGrades[0]);
    }
  }, [
    availableStaffGrades,
    currentUser?.role,
    selectStaffGrade,
    staffSelectedGrade,
  ]);

  const staffClassSection = staffClassSections.find(
    (section) => section.id === staffClassSectionId,
  );

  const studentOptions = useMemo(
    () =>
      users
        .filter((user) => user.role === "student")
        .filter((student) => {
          if (!selectedAcademicYearId) {
            return student.grade === staffSelectedGrade;
          }
          const enrollment = enrollments.find(
            (item) =>
              item.userId === student.id &&
              item.academicYearId === selectedAcademicYearId,
          );
          if (!enrollment) return false;
          const section = classSections.find(
            (item) => item.id === enrollment.classSectionId,
          );
          if (section?.grade !== staffSelectedGrade) return false;
          return (
            !staffClassSectionId ||
            enrollment.classSectionId === staffClassSectionId
          );
        })
        .sort(
          (first, second) =>
            first.grade - second.grade ||
            first.className.localeCompare(second.className, "vi") ||
            first.fullName.localeCompare(second.fullName, "vi"),
        )
        .map((student) => {
          const enrollment = enrollments.find(
            (item) =>
              item.userId === student.id &&
              item.academicYearId === selectedAcademicYearId,
          );
          const section = classSections.find(
            (item) => item.id === enrollment?.classSectionId,
          );
          return {
            value: student.id,
            label: `${student.fullName} · Khối ${section?.grade ?? student.grade} · Lớp ${section?.className ?? student.className}`,
          };
        }),
    [
      classSections,
      enrollments,
      selectedAcademicYearId,
      staffClassSectionId,
      staffSelectedGrade,
      users,
    ],
  );

  const selectedStudent = studentDetails?.student;
  const viewUserId = selectedStudent?.id ?? currentUser?.id;
  const viewGrade =
    selectedStudent?.grade ??
    staffSelectedGrade;
  const viewAttempts = useMemo<QuizAttempt[]>(
    () =>
      selectedStudent
        ? studentDetails.attempts.map((attempt) => ({
            id: attempt.attemptId,
            userId: selectedStudent.id,
            quizId: attempt.quizId,
            grade: attempt.grade,
            subject: attempt.subject,
            score: attempt.score,
            totalQuestions: attempt.totalQuestions,
            accuracyPct: attempt.accuracyPct,
            starsEarned: attempt.starsEarned,
            durationSeconds: attempt.durationSeconds,
            wrongQuestionIds: attempt.wrongQuestionIds,
            completedAt: attempt.completedAt,
          }))
        : attempts.filter((attempt) => attempt.userId === currentUser?.id),
    [attempts, currentUser?.id, selectedStudent, studentDetails],
  );
  const viewMessages = useMemo<TeacherCommentMessage[]>(
    () =>
      selectedStudent
        ? [
            ...studentDetails.overallMessages,
            ...studentDetails.attempts.flatMap(
              (attempt) => attempt.messages,
            ),
          ]
        : teacherComments,
    [selectedStudent, studentDetails, teacherComments],
  );
  const viewReminders = selectedStudent
    ? studentDetails.quizReminders
    : quizReminders;
  const progress = useMemo(
    () =>
      viewUserId
        ? buildAllProgress(viewUserId, viewGrade, quizzes, viewAttempts)
        : [],
    [viewUserId, viewGrade, quizzes, viewAttempts],
  );
  const studentAttempts = useMemo(
    () =>
      viewAttempts,
    [viewAttempts],
  );
  const achievementStats = useMemo(
    () => ({
      completedQuizzesCount: new Set(
        studentAttempts.map((attempt) => attempt.quizId),
      ).size,
      attemptsCount: studentAttempts.length,
      accuracyPct: weightedAccuracy(studentAttempts),
      teacherFeedbackCount: viewMessages.filter(
        (message) =>
          message.studentId === viewUserId &&
          (message.authorRole === "admin" || message.authorRole === "teacher"),
      ).length,
      studySeconds: studentAttempts.reduce(
        (total, attempt) => total + attempt.durationSeconds,
        0,
      ),
    }),
    [studentAttempts, viewMessages, viewUserId],
  );
  const currentGrade = viewGrade;
  const gradeOpen = settings.enabledGrades.includes(currentGrade);
  const visibleSubjects = SUBJECT_LIST.filter(
    (s) => settings.gradeSubjects[currentGrade]?.[s.id],
  );
  const totalQuizCount = visibleSubjects.reduce(
    (sum, s) =>
      sum +
      quizzes.filter(
        (q) =>
          q.subject === s.id && q.grade === currentGrade && q.isPublished,
      ).length,
    0,
  );
  const overallComments = viewMessages.filter(
    (comment) => comment.attemptId === null,
  );
  const attemptsWithFeedback = new Set(
    viewMessages
      .filter(
        (comment) =>
          comment.attemptId !== null &&
          (comment.authorRole === "admin" || comment.authorRole === "teacher"),
      )
      .map((comment) => comment.attemptId),
  );

  const displayUser = selectedStudent
    ? {
        fullName: selectedStudent.fullName,
        avatarIcon: selectedStudent.avatarIcon,
        className: selectedStudent.className,
        grade: selectedStudent.grade,
        role: "student" as const,
        totalStars: selectedStudent.totalStars,
      }
    : undefined;

  return (
    <StudentShell
      displayUser={displayUser}
      academicYearCode={
        academicYears.find(
          (year) => year.id === selectedAcademicYearId,
        )?.code
      }
    >
      {isStaff ? (
        <Sheet className="mb-4 px-4 py-4">
          <div className="grid gap-3 md:grid-cols-[minmax(0,720px)_1fr] md:items-end">
            <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
              <SelectInput
                label="Chọn lớp"
                value={staffClassSectionId ?? ""}
                onChange={(value) =>
                  setStaffClassSectionId(value || null)
                }
                options={[
                  {
                    value: "",
                    label: `Tất cả lớp Khối ${staffSelectedGrade}`,
                  },
                  ...staffClassSections.map((section) => ({
                    value: section.id,
                    label: `Lớp ${section.className} · Khối ${section.grade}`,
                  })),
                ]}
              />
              <SelectInput
                label="Xem giao diện học sinh"
                value={selectedStudentId}
                onChange={setSelectedStudentId}
                options={[
                  {
                    value: "",
                    label: staffClassSection
                      ? `Giao diện mặc định · Lớp ${staffClassSection.className}`
                      : `Giao diện mặc định · Tất cả lớp Khối ${staffSelectedGrade}`,
                  },
                  ...studentOptions,
                ]}
              />
            </div>
            <p className="text-[13px] font-semibold text-ink/55">
              {selectedStudentId
                ? "Chế độ xem chỉ đọc, ngoại trừ gửi thử tin nhắn bằng danh tính quản trị tới bạn online cùng lớp."
                : "Chưa chọn học sinh cụ thể. Đang dùng giao diện xem thử hiện tại."}
            </p>
          </div>
          {studentViewLoading ? (
            <p className="mt-2 text-[12px] font-bold text-indigo-600">
              Đang tải giao diện học sinh…
            </p>
          ) : null}
          {studentViewError ? (
            <p role="alert" className="mt-2 text-[12px] font-bold text-err">
              {studentViewError}
            </p>
          ) : null}
        </Sheet>
      ) : null}
      {isStaff ? (
        selectedStudent ? (
          <StudentSocialPanel previewStudentId={selectedStudent.id} />
        ) : (
          <section
            aria-labelledby="admin-online-classmates-heading"
            className="mb-4 rounded-card border border-[#cfe3f4] bg-white p-3.5 shadow-lift md:p-5"
          >
            <h2
              id="admin-online-classmates-heading"
              className="text-[18px] leading-tight font-black md:text-[21px]"
            >
              Bạn cùng lớp đang online
            </h2>
            <p
              role={
                studentViewLoading ||
                (Boolean(selectedStudentId) && !studentViewError)
                  ? "status"
                  : undefined
              }
              className="mt-1 text-[12px] font-semibold text-ink/55"
            >
              {studentViewLoading
                ? "Đang tải thông tin học sinh để hiển thị danh sách bạn online…"
                : studentViewError
                  ? "Không thể tải danh sách online vì chưa tải được thông tin học sinh."
                  : selectedStudentId
                    ? "Đang chờ thông tin học sinh để hiển thị danh sách bạn online…"
                    : "Chọn một học sinh cụ thể ở mục “Xem giao diện học sinh” phía trên để xem bạn cùng lớp online và gửi tin nhắn thử."}
            </p>
          </section>
        )
      ) : null}
      <StudentAchievementHighlight
        studentName={
          selectedStudent?.fullName ?? currentUser?.fullName ?? "con"
        }
        completedQuizzesCount={achievementStats.completedQuizzesCount}
        attemptsCount={achievementStats.attemptsCount}
        starsCount={
          selectedStudent?.totalStars ?? currentUser?.totalStars ?? 0
        }
        accuracyPct={achievementStats.accuracyPct}
        teacherFeedbackCount={achievementStats.teacherFeedbackCount}
        studySeconds={achievementStats.studySeconds}
      />

      {viewReminders.map((reminder) => {
        const quiz = quizzes.find((item) => item.id === reminder.quizId);
        const subject = quiz ? SUBJECT_META[quiz.subject] : null;
        return (
          <section
            key={reminder.id}
            className="mt-4 flex flex-wrap items-center gap-3 rounded-[20px] border border-indigo-200 bg-indigo-50 px-4 py-3"
            aria-label="Lời nhắc làm bài"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-indigo-600 text-white">
              <BellRing size={20} strokeWidth={2.5} aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-black text-indigo-950">
                Giáo viên nhắc con làm bài
              </p>
              <p className="mt-0.5 text-[13px] font-semibold text-indigo-900/75">
                {quiz && subject
                  ? `Cô giáo nhắc con hoàn thành đề "${quiz.title}" trong môn ${subject.name}.`
                  : reminder.message}
              </p>
            </div>
            {quiz && !selectedStudent ? (
              <Link
                href={`/quiz/${encodeURIComponent(quiz.id)}`}
                className="inline-flex h-10 items-center rounded-xl bg-indigo-600 px-4 text-[13px] font-extrabold text-white transition-colors hover:bg-indigo-700"
              >
                Làm bài ngay
              </Link>
            ) : null}
            {!selectedStudent ? (
              <button
                type="button"
                onClick={async () => {
                  try {
                    await dismissQuizReminder(reminder.id);
                    showToast("Đã xác nhận lời nhắc.", "success");
                  } catch (error) {
                    showToast(
                      error instanceof Error
                        ? error.message
                        : "Không thể xác nhận lời nhắc.",
                      "error",
                    );
                  }
                }}
                className="grid size-10 place-items-center rounded-xl text-indigo-700 transition-colors hover:bg-indigo-100"
                aria-label="Đã hiểu lời nhắc"
              >
                <X size={18} strokeWidth={2.5} aria-hidden />
              </button>
            ) : null}
          </section>
        );
      })}

      {currentUser?.role === "student" ? (
        <StudentSocialPanel />
      ) : null}

      {currentUser?.role === "student" ? (
        <ClassLeaderboards
          grade={viewGrade}
          className={currentUser.className}
        />
      ) : staffClassSection ? (
        <ClassLeaderboards
          grade={staffClassSection.grade}
          className={staffClassSection.className}
          academicYearId={staffClassSection.academicYearId}
        />
      ) : null}

      <div className="flex items-center gap-2 rounded-[20px] bg-sheet px-3.5 py-3 md:gap-5 md:px-5 md:py-3.5">
        <span className="shrink-0 text-[12.5px] font-extrabold text-ink/55">
          Các khối lớp
        </span>
        <button
          type="button"
          onClick={() => scrollGrades(-1)}
          disabled={!canScrollGradesLeft}
          aria-label="Cuộn danh sách khối lớp sang trái"
          className="grid size-9 shrink-0 place-items-center rounded-lg border border-ink/10 bg-white text-ink transition-colors hover:bg-ink/5 disabled:cursor-default disabled:opacity-35"
        >
          <ChevronLeft size={18} strokeWidth={2.5} aria-hidden />
        </button>
        <div
          ref={gradeScrollerRef}
          className="flex min-w-0 flex-1 gap-2 overflow-x-scroll pb-3"
          aria-label="Chọn khối lớp"
        >
          {availableStaffGrades.map((grade) => {
            const isCurrentGrade = grade === currentGrade;
            const content = (
              <>
                Lớp {grade}
                {isCurrentGrade ? (
                  <span className="text-[10px] text-ink/75">
                    {isStaff
                      ? "Đang xem"
                      : grade === currentUser?.grade
                        ? "Khối của bạn"
                        : "Làm thử"}
                  </span>
                ) : null}
              </>
            );
            return isStaff || currentUser?.role === "student" ? (
              <button
                key={grade}
                type="button"
                onClick={() => {
                  selectStaffGrade(grade);
                  setSelectedStudentId("");
                }}
                className={`flex h-[52px] w-[86px] shrink-0 flex-col items-center justify-center rounded-control border-[1.5px] text-[15px] font-extrabold ${
                  isCurrentGrade
                    ? "border-[#2563eb] bg-toan text-ink shadow-[0_4px_0_#2563eb]"
                    : "border-ink/10 bg-white text-ink/45"
                }`}
              >
                {content}
              </button>
            ) : (
              <span
                key={grade}
                className={`flex h-[52px] w-[86px] shrink-0 flex-col items-center justify-center rounded-control border-[1.5px] text-[15px] font-extrabold ${
                  isCurrentGrade
                    ? "border-[#2563eb] bg-toan text-ink shadow-[0_4px_0_#2563eb]"
                    : "border-ink/10 bg-white text-ink/45"
                }`}
              >
                {content}
              </span>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => scrollGrades(1)}
          disabled={!canScrollGradesRight}
          aria-label="Cuộn danh sách khối lớp sang phải"
          className="grid size-9 shrink-0 place-items-center rounded-lg border border-ink/10 bg-white text-ink transition-colors hover:bg-ink/5 disabled:cursor-default disabled:opacity-35"
        >
          <ChevronRight size={18} strokeWidth={2.5} aria-hidden />
        </button>
      </div>

      {hasStaffComment(overallComments) || isStaffRole(currentUser?.role) ? (
        <TeacherCommentConversation
          title="Trao đổi chung với thầy cô"
          messages={overallComments}
          viewer="student"
          canReply={currentUser?.role === "student"}
          onReply={(message) =>
            replyToTeacherComment(null, message).then(() => undefined)
          }
          emptyMessage={
            isStaffRole(currentUser?.role)
              ? "Nhận xét cá nhân chỉ hiển thị khi đăng nhập bằng tài khoản học sinh tương ứng."
              : undefined
          }
          className="mt-4"
        />
      ) : null}

      <div className="mt-7 mb-3.5 flex flex-col items-start gap-1 md:flex-row md:items-end md:justify-between md:gap-4">
        <h2 className="text-[22px] font-black md:text-[26px]">
          Các môn của Lớp {currentGrade}
        </h2>
        <span className="num text-[13px] font-semibold text-ink/55 md:text-[13.5px]">
          {visibleSubjects.length} môn · {totalQuizCount} bài luyện tập
        </span>
      </div>

      {visibleSubjects.length === 0 || !gradeOpen ? (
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
            {!gradeOpen
              ? `Lớp ${currentGrade} đang tạm đóng`
              : "Chưa có môn nào được mở"}
          </p>
          <p className="text-[14px] font-semibold text-ink/60">
            {!gradeOpen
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
            const feedbackCount = viewAttempts.filter(
              (attempt) =>
                attempt.userId === viewUserId &&
                attempt.subject === subject.id &&
                attemptsWithFeedback.has(attempt.id),
            ).length;

            return (
              <Link
                key={subject.id}
                href={
                  selectedStudent
                    ? "/dashboard"
                    : `/subjects/${subject.id}`
                }
                onClick={(event) => {
                  if (selectedStudent) event.preventDefault();
                }}
                aria-disabled={selectedStudent ? true : undefined}
                tabIndex={selectedStudent ? -1 : undefined}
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
                      Học kỳ 1 · Lớp {currentGrade}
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
