export interface StudentAchievementHighlightProps {
  studentName: string;
  completedQuizzesCount: number;
  attemptsCount: number;
  starsCount: number;
  accuracyPct: number;
  teacherFeedbackCount: number;
  studySeconds: number;
}

export function StudentAchievementHighlight({
  studentName,
  completedQuizzesCount,
  attemptsCount,
  starsCount,
  accuracyPct,
  teacherFeedbackCount,
  studySeconds,
}: StudentAchievementHighlightProps) {
  const totalStudyHours = Math.floor(studySeconds / 3600);
  const totalStudyMinutes = Math.floor((studySeconds % 3600) / 60);
  const studyTimeLabel =
    studySeconds < 60
      ? `${studySeconds} giây`
      : totalStudyHours === 0
        ? `${totalStudyMinutes} phút`
        : totalStudyMinutes === 0
          ? `${totalStudyHours} giờ`
          : `${totalStudyHours} giờ ${totalStudyMinutes} phút`;

  const stats = [
    {
      icon: "📝",
      label: "Đề đã hoàn thành",
      value: completedQuizzesCount,
    },
    {
      icon: "✏️",
      label: "Lượt làm bài",
      value: attemptsCount,
    },
    {
      icon: "⭐",
      label: "Sao hiện có",
      value: starsCount,
    },
    {
      icon: "🎯",
      label: "Tỉ lệ trả lời đúng",
      value: `${accuracyPct}%`,
    },
    {
      icon: "💬",
      label: "Nhận xét thầy cô",
      value: teacherFeedbackCount,
    },
    {
      icon: "⏱️",
      label: "Thời gian học",
      value: studyTimeLabel,
    },
  ];

  return (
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
            {attemptsCount > 0
              ? `Chúc mừng, ${studentName}!`
              : `Chào mừng con, ${studentName}!`}
          </h1>
          <p className="mt-1 text-[13px] leading-relaxed font-semibold text-ink/65">
            {attemptsCount > 0
              ? `Con đã hoàn thành ${completedQuizzesCount} đề bài qua ${attemptsCount} lượt làm. Cùng tiếp tục cố gắng nhé!`
              : "Hãy chọn một môn học để bắt đầu hành trình và thu thập những ngôi sao đầu tiên nhé!"}
          </p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="min-w-0 rounded-xl border border-white/80 bg-white/75 px-3 py-2.5"
          >
            <p className="flex items-center gap-1.5 text-[11px] leading-tight font-bold text-ink/55 sm:text-[12px]">
              <span aria-hidden>{stat.icon}</span>
              <span className="truncate">{stat.label}</span>
            </p>
            <p className="num mt-1 text-[19px] leading-none font-black text-ink md:text-[21px]">
              {stat.value}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
