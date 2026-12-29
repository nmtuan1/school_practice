"use client";

import { useEffect, useState } from "react";
import { Avatar } from "@/components/ui/bits";
import type {
  StudentLeaderboards,
  WeeklyStudentLeaderboards,
} from "@/lib/student-rankings";

interface LeaderboardResponse {
  leaderboards: StudentLeaderboards;
  weeklyLeaderboards: WeeklyStudentLeaderboards;
}

const CATEGORIES = [
  {
    key: "stars",
    title: "Nhiều sao nhất",
    icon: "⭐",
    unit: "sao",
  },
  {
    key: "completedQuizzes",
    title: "Làm nhiều đề nhất",
    icon: "📝",
    unit: "đề",
  },
  {
    key: "accuracy",
    title: "Tỉ lệ đúng cao nhất",
    icon: "🎯",
    unit: "%",
  },
] as const;

const PLACES = [
  { rank: 2, label: "Nhì", medal: "🥈", color: "border-[#c7d2df] bg-[#f4f7fa]" },
  { rank: 1, label: "Nhất", medal: "🥇", color: "border-[#f2d17e] bg-[#fff8e4]" },
  { rank: 3, label: "Ba", medal: "🥉", color: "border-[#e8c19c] bg-[#fff4eb]" },
] as const;

function formatWeekDate(dateKey: string): string {
  const [year, month, day] = dateKey.split("-");
  return `${day}/${month}/${year}`;
}

export function ClassLeaderboards({
  grade,
  className,
  academicYearId,
}: {
  grade: number;
  className: string;
  academicYearId?: string;
}) {
  const [leaderboards, setLeaderboards] = useState<StudentLeaderboards | null>(
    null,
  );
  const [weeklyLeaderboards, setWeeklyLeaderboards] =
    useState<WeeklyStudentLeaderboards | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [openStudentId, setOpenStudentId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadLeaderboards() {
      setError(null);
      try {
        const params = new URLSearchParams({
          grade: String(grade),
          className,
        });
        if (academicYearId) params.set("academicYearId", academicYearId);
        const response = await fetch(
          `/api/student/leaderboard?${params.toString()}`,
          { credentials: "same-origin" },
        );
        const payload = (await response.json().catch(() => null)) as
          | (LeaderboardResponse & { error?: string })
          | null;
        if (!response.ok) {
          throw new Error(payload?.error ?? "Không thể tải bảng vinh danh.");
        }
        if (!payload?.leaderboards || !payload.weeklyLeaderboards) {
          throw new Error("Dữ liệu bảng vinh danh không hợp lệ.");
        }
        if (active) {
          setLeaderboards(payload.leaderboards);
          setWeeklyLeaderboards(payload.weeklyLeaderboards);
        }
      } catch (loadError) {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Không thể tải bảng vinh danh.",
          );
        }
      }
    }

    void loadLeaderboards();
    return () => {
      active = false;
    };
  }, [academicYearId, className, grade, retry]);

  return (
    <section
      aria-labelledby="class-leaderboards-heading"
      className="mt-5 mb-4 rounded-card border border-[#f1d58a] bg-white p-3.5 shadow-lift md:p-5"
    >
      <div className="mb-3.5 flex items-center gap-2.5">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#fff4d2] text-[22px]" aria-hidden>
          🏆
        </span>
        <div>
          <h2
            id="class-leaderboards-heading"
            className="text-[18px] leading-tight font-black md:text-[21px]"
          >
            Vinh danh học sinh trong lớp
          </h2>
          <p className="mt-0.5 text-[12px] font-semibold text-ink/55">
            Ba bảng xếp hạng theo thành tích
          </p>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-err/20 bg-[#fdeeef] px-4 py-3 text-[13px] font-bold text-[#a8172a]"
        >
          <p>{error}</p>
          <button
            type="button"
            onClick={() => setRetry((value) => value + 1)}
            className="mt-2 underline underline-offset-2"
          >
            Thử tải lại
          </button>
        </div>
      ) : leaderboards ? (
        <>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {CATEGORIES.map((category) => {
            const entries = leaderboards[category.key];
            return (
              <article
                key={category.key}
                aria-label={category.title}
                className="min-w-0 rounded-2xl border border-ink/8 bg-[#fbfcfe] p-3"
              >
                <h3 className="flex items-center justify-center gap-1.5 text-center text-[13px] font-black md:text-[14px]">
                  <span aria-hidden>{category.icon}</span>
                  {category.title}
                </h3>
                {entries.length === 0 ? (
                  <p className="mt-5 rounded-xl bg-white px-2 py-6 text-center text-[12px] font-semibold text-ink/50">
                    Chưa có dữ liệu
                  </p>
                ) : (
                  <div className="mt-3 grid grid-cols-3 items-end gap-1.5">
                    {PLACES.map((place) => {
                      const entry = entries[place.rank - 1];
                      return (
                        <div
                          key={place.rank}
                          className={`flex min-w-0 flex-col items-center rounded-xl border px-1.5 text-center ${
                            place.rank === 1
                              ? "min-h-[146px] py-2.5"
                              : "min-h-[128px] py-2"
                          } ${place.color}`}
                        >
                          <span
                            className="text-[21px] leading-none"
                            aria-label={`Hạng ${place.label}`}
                            title={`Hạng ${place.label}`}
                          >
                            {place.medal}
                          </span>
                          <span className="mt-1 text-[9px] leading-none font-black text-ink/70">
                            {place.label}
                          </span>
                          {entry ? (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenStudentId((current) =>
                                    current === entry.id ? null : entry.id,
                                  )
                                }
                                className="group/avatar relative mt-1.5"
                                aria-label={`Xem thông tin chi tiết của ${entry.fullName}`}
                                aria-expanded={openStudentId === entry.id}
                              >
                                <Avatar
                                  emoji={entry.avatarIcon}
                                  size={34}
                                  className="rounded-xl"
                                />
                                <span
                                  role="tooltip"
                                  className={`absolute z-30 left-1/2 top-[calc(100%+8px)] w-[238px] -translate-x-1/2 rounded-2xl border border-ink/10 bg-white p-3 text-left shadow-raised transition-opacity ${
                                    openStudentId === entry.id
                                      ? "visible opacity-100"
                                      : "invisible opacity-0 group-hover/avatar:visible group-hover/avatar:opacity-100"
                                  }`}
                                >
                                  <span className="block text-[13px] font-black text-ink">
                                    {entry.fullName}
                                  </span>
                                  <span className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px] font-semibold text-ink/65">
                                    <span>⭐ Sao</span>
                                    <b className="text-right text-ink">
                                      {entry.stars}
                                    </b>
                                    <span>📝 Số đề</span>
                                    <b className="text-right text-ink">
                                      {entry.completedQuizzes}
                                    </b>
                                    <span>🔁 Lượt làm</span>
                                    <b className="text-right text-ink">
                                      {entry.attemptsCount}
                                    </b>
                                    <span>🎯 Tỉ lệ đúng</span>
                                    <b className="text-right text-ink">
                                      {entry.accuracyPct}%
                                    </b>
                                    <span>⏱ Giờ học</span>
                                    <b className="text-right text-ink">
                                      {Math.floor(entry.studySeconds / 3600)} giờ{" "}
                                      {Math.floor((entry.studySeconds % 3600) / 60)} phút
                                    </b>
                                  </span>
                                </span>
                              </button>
                              <p
                                className="mt-1.5 w-full truncate text-[10px] leading-tight font-extrabold md:text-[11px]"
                                title={entry.fullName}
                              >
                                {entry.fullName}
                              </p>
                              <p className="num mt-1 text-[12px] leading-tight font-black md:text-[13px]">
                                {entry.value}
                                <span className="ml-0.5 text-[9px] font-bold text-ink/55">
                                  {category.unit}
                                </span>
                              </p>
                            </>
                          ) : (
                            <p className="mt-auto mb-2 text-[10px] font-semibold text-ink/35">
                              —
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </article>
            );
          })}
        </div>
        {weeklyLeaderboards && (
          <div className="mt-5 border-t border-ink/8 pt-4">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <h3 className="text-[15px] font-black md:text-[16px]">
                Vinh danh tuần: {weeklyLeaderboards.weekNumber}
              </h3>
              <p className="text-[11px] font-semibold text-ink/55">
                Thứ Hai {formatWeekDate(weeklyLeaderboards.startDate)} – Chủ Nhật{" "}
                {formatWeekDate(weeklyLeaderboards.endDate)}
              </p>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-3">
              {CATEGORIES.map((category) => {
                const entries =
                  weeklyLeaderboards.leaderboards[category.key];
                return (
                  <article
                    key={category.key}
                    aria-label={`Vinh danh tuần: ${category.title}`}
                    className="min-w-0 rounded-xl bg-[#fbfcfe] p-3"
                  >
                    <h4 className="flex items-center gap-1.5 text-[12px] font-black">
                      <span aria-hidden>{category.icon}</span>
                      {category.title}
                    </h4>
                    {entries.length === 0 ? (
                      <p className="mt-2 text-[11px] font-semibold text-ink/45">
                        Chưa có dữ liệu tuần này
                      </p>
                    ) : (
                      <ol className="mt-2 space-y-1.5">
                        {entries.map((entry, index) => (
                          <li
                            key={entry.id}
                            className="flex min-w-0 items-center gap-1.5 text-[11px]"
                          >
                            <span className="w-5 shrink-0 text-center" aria-hidden>
                              {["🥇", "🥈", "🥉"][index]}
                            </span>
                            <span className="sr-only">
                              Hạng {["Nhất", "Nhì", "Ba"][index]}:
                            </span>
                            <span
                              className="min-w-0 flex-1 truncate font-semibold"
                              title={entry.fullName}
                            >
                              {entry.fullName}
                            </span>
                            <span className="shrink-0 font-black">
                              {entry.value}{" "}
                              <span className="font-semibold text-ink/55">
                                {category.unit}
                              </span>
                            </span>
                          </li>
                        ))}
                      </ol>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        )}
        </>
      ) : (
        <p
          role="status"
          className="rounded-xl bg-[#fbfcfe] px-4 py-7 text-center text-[13px] font-semibold text-ink/55"
        >
          Đang tải bảng vinh danh…
        </p>
      )}
    </section>
  );
}
