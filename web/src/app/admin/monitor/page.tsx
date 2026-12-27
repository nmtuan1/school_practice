"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Activity, RefreshCw } from "lucide-react";
import { AdminShell } from "@/components/layout/admin-shell";
import { RequireUser } from "@/components/layout/require-user";
import { Button } from "@/components/ui/button";
import { Slab } from "@/components/ui/card";
import { SelectInput } from "@/components/ui/field";
import { getSubject } from "@/lib/subjects";
import { useApp } from "@/lib/store";

interface MonitorResponse {
  academicYear: { id: string; code: string; startDate: string; endDate: string };
  asOf: string;
  isLive: boolean;
  range: { startDate: string; endDate: string; days: number };
  totals: {
    students: number;
    activeStudents: number;
    attempts: number;
    newUsers: number;
    accuracyPct: number | null;
    dau: number;
    wau: number;
    mau: number;
  };
  activityFunnel: { label: string; users: number }[];
  retention: {
    day: number;
    eligibleUsers: number;
    returnedUsers: number;
    ratePct: number | null;
  }[];
  series: { date: string; dau: number; wau: number; mau: number }[];
  classes: {
    id: string;
    grade: number;
    className: string;
    students: number;
    activeStudents: number;
    attempts: number;
    accuracyPct: number | null;
  }[];
  subjectParticipation: {
    subject: string;
    quizSetCount: number;
    coveredQuizSets: number;
    uncoveredQuizSets: number;
    quizCoveragePct: number | null;
    eligibleStudents: number;
    studentCompletion: {
      bucket: string;
      label: string;
      students: number;
      percent: number | null;
    }[];
    quizBreakdown: {
      quizId: string;
      title: string;
      eligibleStudents: number;
      studentsAttempted: number;
      participationPct: number | null;
    }[];
  }[];
}

const numberFormat = new Intl.NumberFormat("vi-VN");
const dateFormat = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "UTC",
});
const timeFormat = new Intl.DateTimeFormat("vi-VN", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Ho_Chi_Minh",
});

function formatNumber(value: number): string {
  return numberFormat.format(value);
}

function formatDate(date: string): string {
  return dateFormat.format(new Date(`${date}T00:00:00.000Z`));
}

function formatTime(date: string): string {
  return timeFormat.format(new Date(date));
}

function formatShortDate(date: string): string {
  const [, month, day] = date.split("-");
  return `${day}/${month}`;
}

function MetricCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <Slab className="px-4 py-4">
      <p className="text-[12px] font-extrabold text-ink/55">{label}</p>
      <p className="num mt-1 text-[27px] font-black text-ink">{value}</p>
      <p className="mt-1 text-[11px] font-semibold text-ink/45">{detail}</p>
    </Slab>
  );
}

function ActivityChart({
  series,
  isLive,
}: {
  series: MonitorResponse["series"];
  isLive: boolean;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const width = Math.max(900, series.length * 30);
  const height = 260;
  const plotLeft = 50;
  const plotRight = width - 20;
  const plotTop = 42;
  const plotBottom = 212;
  const intervalWidth =
    (plotRight - plotLeft) / Math.max(1, series.length - 1);
  const maxValue = Math.max(
    1,
    ...series.flatMap((point) => [point.dau, point.wau, point.mau]),
  );
  const x = (index: number) =>
    plotLeft +
    (series.length < 2
      ? (plotRight - plotLeft) / 2
      : (index / (series.length - 1)) * (plotRight - plotLeft));
  const y = (value: number) =>
    plotBottom - (value / maxValue) * (plotBottom - plotTop);
  const hoveredPoint =
    hoveredIndex === null ? null : (series[hoveredIndex] ?? null);
  const lines = [
    { key: "mau", label: "MAU · 30 ngày", color: "#0f766e" },
    { key: "wau", label: "WAU · 7 ngày", color: "#2563eb" },
    {
      key: "dau",
      label: isLive ? "DAU · đến hiện tại" : "DAU · ngày chốt",
      color: "#e8790c",
    },
  ] as const;
  const ticks = [0, maxValue / 2, maxValue];

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollLeft = scrollRef.current.scrollWidth;
    }
    setHoveredIndex(null);
  }, [series]);

  const handleChartKeyDown = (event: React.KeyboardEvent<SVGSVGElement>) => {
    if (
      event.key !== "ArrowLeft" &&
      event.key !== "ArrowRight" &&
      event.key !== "Home" &&
      event.key !== "End"
    ) {
      return;
    }
    event.preventDefault();
    const currentIndex = hoveredIndex ?? series.length - 1;
    const nextIndex =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? series.length - 1
          : Math.max(
              0,
              Math.min(
                series.length - 1,
                currentIndex + (event.key === "ArrowLeft" ? -1 : 1),
              ),
            );
    setHoveredIndex(nextIndex);
  };

  return (
    <Slab className="mt-4 px-4 py-5 md:px-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[18px] font-black">Người dùng hoạt động</h2>
          <p className="mt-1 text-[12px] font-semibold text-ink/50">
            DAU là trong ngày; WAU và MAU là số người dùng duy nhất trong 7 và
            30 ngày gần nhất.
          </p>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {lines.map((line) => (
            <span
              key={line.key}
              className="inline-flex items-center gap-1.5 text-[11px] font-bold text-ink/65"
            >
              <span
                className="size-2.5 rounded-full"
                style={{ backgroundColor: line.color }}
                aria-hidden="true"
              />
              {line.label}
            </span>
          ))}
        </div>
      </div>
      <div className="relative mt-3">
        <div
          ref={scrollRef}
          className="monitor-chart-scroll w-full rounded-lg"
          tabIndex={0}
          role="region"
          aria-label="Biểu đồ có thể cuộn ngang để xem các ngày trước"
        >
          <svg
            viewBox={`0 0 ${width} ${height}`}
            width={width}
            height={height}
            className="block h-[260px] shrink-0"
            role="group"
            tabIndex={0}
            aria-labelledby="usage-chart-title usage-chart-description"
            onKeyDown={handleChartKeyDown}
            onFocus={() => {
              if (hoveredIndex === null && series.length > 0) {
                setHoveredIndex(series.length - 1);
              }
            }}
            onBlur={() => setHoveredIndex(null)}
          >
            <title id="usage-chart-title">Người dùng hoạt động theo ngày</title>
            <desc id="usage-chart-description">
              Biểu đồ có một vạch cho mỗi ngày. Dùng phím mũi tên để xem số liệu
              DAU, WAU và MAU của từng ngày.
            </desc>
            {ticks.map((tick) => (
              <g key={tick}>
                <line
                  x1={plotLeft}
                  x2={plotRight}
                  y1={y(tick)}
                  y2={y(tick)}
                  stroke="#e5e7eb"
                  strokeDasharray="4 5"
                />
                <text
                  x={plotLeft - 9}
                  y={y(tick) + 4}
                  textAnchor="end"
                  fill="#71717a"
                  fontSize="11"
                >
                  {formatNumber(Math.round(tick))}
                </text>
              </g>
            ))}
            {series.map((point, index) => (
              <g key={point.date}>
                <line
                  x1={x(index)}
                  x2={x(index)}
                  y1={plotBottom}
                  y2={plotBottom + 5}
                  stroke="#64748b"
                />
                <text
                  x={x(index)}
                  y={plotBottom + 20}
                  textAnchor="middle"
                  fill="#71717a"
                  fontSize="9"
                >
                  {formatShortDate(point.date)}
                </text>
              </g>
            ))}
            {lines.map((line) => (
              <polyline
                key={line.key}
                fill="none"
                stroke={line.color}
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={series
                  .map((point, index) => `${x(index)},${y(point[line.key])}`)
                  .join(" ")}
              />
            ))}
            {hoveredPoint && hoveredIndex !== null ? (
              <g pointerEvents="none">
                <line
                  x1={x(hoveredIndex)}
                  x2={x(hoveredIndex)}
                  y1={plotTop}
                  y2={plotBottom}
                  stroke="#334155"
                  strokeDasharray="3 4"
                  strokeWidth="1.5"
                />
                {lines.map((line) => (
                  <circle
                    key={line.key}
                    cx={x(hoveredIndex)}
                    cy={y(hoveredPoint[line.key])}
                    r="4"
                    fill={line.color}
                    stroke="white"
                    strokeWidth="1.5"
                  />
                ))}
              </g>
            ) : null}
            {series.map((point, index) => (
              <rect
                key={point.date}
                x={x(index) - intervalWidth / 2}
                y={plotTop}
                width={intervalWidth}
                height={plotBottom - plotTop}
                fill="transparent"
                pointerEvents="all"
                onPointerEnter={() => setHoveredIndex(index)}
                onPointerLeave={() => setHoveredIndex(null)}
              />
            ))}
          </svg>
        </div>
        <div
          aria-live="polite"
          className="pointer-events-none absolute top-2 right-2 z-10 rounded-lg border border-ink/10 bg-white/95 px-3 py-2 text-[11px] shadow-sm"
        >
          {hoveredPoint ? (
            <>
              <p className="font-black">{formatDate(hoveredPoint.date)}</p>
              <p className="num mt-0.5 font-semibold text-ink/65">
                DAU {formatNumber(hoveredPoint.dau)} · WAU{" "}
                {formatNumber(hoveredPoint.wau)} · MAU{" "}
                {formatNumber(hoveredPoint.mau)}
              </p>
            </>
          ) : (
            <p className="font-semibold text-ink/55">
              Rê chuột vào một ngày để xem số liệu
            </p>
          )}
        </div>
      </div>
      {series.length > 30 ? (
        <p className="mt-1 text-[11px] font-semibold text-ink/45">
          Đang hiển thị những ngày gần nhất; cuộn ngang sang trái để xem ngày
          cũ hơn.
        </p>
      ) : null}
      <details className="mt-2">
        <summary className="cursor-pointer text-[12px] font-extrabold text-ink/65">
          Xem bảng số liệu theo ngày
        </summary>
        <div className="mt-3 max-h-72 overflow-auto rounded-xl border border-ink/8">
          <table className="w-full min-w-[440px] text-left text-[12px]">
            <caption className="sr-only">
              Bảng DAU, WAU và MAU theo ngày trong khoảng thời gian đã chọn
            </caption>
            <thead className="sticky top-0 bg-sheet text-ink/60">
              <tr>
                <th scope="col" className="px-3 py-2 font-extrabold">
                  Ngày
                </th>
                <th scope="col" className="px-3 py-2 text-right font-extrabold">
                  DAU
                </th>
                <th scope="col" className="px-3 py-2 text-right font-extrabold">
                  WAU
                </th>
                <th scope="col" className="px-3 py-2 text-right font-extrabold">
                  MAU
                </th>
              </tr>
            </thead>
            <tbody>
              {series.map((point) => (
                <tr key={point.date} className="border-t border-ink/6">
                  <th scope="row" className="px-3 py-2 font-bold">
                    {formatDate(point.date)}
                  </th>
                  <td className="num px-3 py-2 text-right">
                    {formatNumber(point.dau)}
                  </td>
                  <td className="num px-3 py-2 text-right">
                    {formatNumber(point.wau)}
                  </td>
                  <td className="num px-3 py-2 text-right">
                    {formatNumber(point.mau)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </Slab>
  );
}

function ActivityFunnel({
  stages,
}: {
  stages: MonitorResponse["activityFunnel"];
}) {
  const total = stages[0]?.users ?? 0;
  return (
    <Slab className="px-4 py-5 md:px-5">
      <h2 className="text-[18px] font-black">Phễu hoạt động</h2>
      <p className="mt-1 text-[12px] font-semibold text-ink/50">
        Người học ghi danh so với số bạn có nộp bài trong từng khoảng thời gian.
      </p>
      <div className="mt-4 space-y-3">
        {stages.map((stage, index) => {
          const percent = total > 0 ? (stage.users / total) * 100 : 0;
          return (
            <div key={stage.label}>
              <div className="flex items-center justify-between gap-3 text-[12px]">
                <span className="font-bold">{stage.label}</span>
                <span className="num shrink-0 font-black">
                  {formatNumber(stage.users)}
                  <span className="ml-1 font-semibold text-ink/45">
                    ({Math.round(percent)}%)
                  </span>
                </span>
              </div>
              <div
                className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-ink/6"
                aria-hidden="true"
              >
                <div
                  className={`h-full rounded-full ${
                    index === 0 ? "bg-[#0f2942]" : "bg-[#1d5c8b]"
                  }`}
                  style={{ width: `${percent}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </Slab>
  );
}

function RetentionCard({
  retention,
  newUsers,
}: {
  retention: MonitorResponse["retention"];
  newUsers: number;
}) {
  return (
    <Slab className="px-4 py-5 md:px-5">
      <h2 className="text-[18px] font-black">Tỉ lệ quay lại theo cohort</h2>
      <p className="mt-1 text-[12px] font-semibold text-ink/50">
        Cohort là học sinh có lần nộp bài đầu tiên trong khoảng thời gian đã
        chọn. Mỗi mốc chỉ tính bạn đã đủ thời gian quan sát và quay lại đúng
        ngày D1, D7 hoặc D30.
      </p>
      <p className="mt-3 text-[12px] font-bold text-ink/65">
        Học sinh mới trong kỳ: {formatNumber(newUsers)}
      </p>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {retention.map((item) => (
          <div
            key={item.day}
            className="rounded-xl border border-ink/8 bg-white px-3 py-3"
          >
            <p className="text-[12px] font-black">D{item.day}</p>
            <p className="num mt-1 text-[20px] font-black text-[#1d5c8b]">
              {item.ratePct === null ? "—" : `${item.ratePct}%`}
            </p>
            <p className="mt-1 text-[10px] font-semibold leading-4 text-ink/50">
              {formatNumber(item.returnedUsers)} /{" "}
              {formatNumber(item.eligibleUsers)} đủ điều kiện
            </p>
          </div>
        ))}
      </div>
    </Slab>
  );
}

function DonutChart({
  title,
  segments,
  centerValue,
  centerLabel,
}: {
  title: string;
  segments: { label: string; value: number; color: string; detail: string }[];
  centerValue: string;
  centerLabel: string;
}) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  let position = 0;
  const gradientStops = segments
    .filter((segment) => segment.value > 0 && total > 0)
    .map((segment) => {
      const start = (position / total) * 100;
      position += segment.value;
      const end = (position / total) * 100;
      return `${segment.color} ${start}% ${end}%`;
    });

  return (
    <section aria-label={title}>
      <h3 className="text-[13px] font-extrabold">{title}</h3>
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <div
          className="relative size-32 shrink-0 rounded-full"
          style={{
            background:
              total > 0
                ? `conic-gradient(${gradientStops.join(", ")})`
                : "conic-gradient(#e5e7eb 0% 100%)",
          }}
          role="img"
          aria-label={`${title}. ${segments
            .map((segment) => `${segment.label}: ${segment.detail}`)
            .join("; ")}`}
        >
          <div
            className="absolute inset-[18%] flex flex-col items-center justify-center rounded-full bg-white text-center"
            aria-hidden="true"
          >
            <span className="num text-[20px] font-black text-ink">
              {centerValue}
            </span>
            <span className="text-[10px] font-bold text-ink/50">
              {centerLabel}
            </span>
          </div>
        </div>
        <ul className="min-w-[170px] flex-1 space-y-2">
          {segments.map((segment) => (
            <li
              key={segment.label}
              className="flex items-start gap-2 text-[11px] leading-4"
            >
              <span
                className="mt-1 size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: segment.color }}
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1 font-semibold text-ink/65">
                {segment.label}
              </span>
              <span className="num shrink-0 text-right font-black">
                {segment.detail}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function SubjectParticipation({
  subjects,
}: {
  subjects: MonitorResponse["subjectParticipation"];
}) {
  const completionColors: Record<string, string> = {
    complete: "#15803d",
    high: "#2563eb",
    medium: "#d97706",
    low: "#ea580c",
    none: "#94a3b8",
  };

  return (
    <Slab className="mt-4 px-4 py-5 md:px-5">
      <div className="flex items-center gap-2">
        <Activity size={18} className="text-[#1d5c8b]" aria-hidden="true" />
        <h2 className="text-[18px] font-black">Bộ đề và mức độ hoàn thành</h2>
      </div>
      <p className="mt-1 text-[12px] font-semibold text-ink/50">
        Một bộ đề được tính là đã làm khi học sinh có ít nhất một lần nộp bài.
        Tỉ lệ hoàn thành tính trên các bộ đề đã giao cho đúng khối/lớp của từng
        học sinh; chỉ tính học sinh đang hoạt động.
      </p>
      {subjects.length === 0 ? (
        <p className="mt-4 rounded-xl bg-sheet px-4 py-3 text-[13px] font-semibold text-ink/55">
          Không có bộ đề đã xuất bản hoặc học sinh đủ điều kiện trong lựa chọn
          này.
        </p>
      ) : (
        <div className="mt-4 grid gap-3 xl:grid-cols-2">
          {subjects.map((subject) => {
            const name = getSubject(subject.subject)?.name ?? subject.subject;
            const coverageSegments = [
              {
                label: "Có học sinh nộp",
                value: subject.coveredQuizSets,
                color: "#0f766e",
                detail: `${formatNumber(subject.coveredQuizSets)} bộ · ${
                  subject.quizCoveragePct === null
                    ? "—"
                    : `${subject.quizCoveragePct}%`
                }`,
              },
              {
                label: "Chưa có học sinh nộp",
                value: subject.uncoveredQuizSets,
                color: "#cbd5e1",
                detail: `${formatNumber(subject.uncoveredQuizSets)} bộ`,
              },
            ];
            const completionSegments = subject.studentCompletion.map(
              (bucket) => ({
                label: bucket.label,
                value: bucket.students,
                color: completionColors[bucket.bucket] ?? "#94a3b8",
                detail: `${formatNumber(bucket.students)} học sinh · ${
                  bucket.percent === null ? "—" : `${bucket.percent}%`
                }`,
              }),
            );

            return (
              <article
                key={subject.subject}
                className="rounded-2xl border border-ink/8 bg-white p-4"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-[16px] font-black">{name}</h3>
                  <p className="text-[11px] font-bold text-ink/50">
                    {formatNumber(subject.quizSetCount)} bộ đề ·{" "}
                    {formatNumber(subject.eligibleStudents)} học sinh có đề
                  </p>
                </div>
                <div className="mt-4 grid gap-5 sm:grid-cols-2">
                  <DonutChart
                    title="Bộ đề có học sinh làm"
                    segments={coverageSegments}
                    centerValue={
                      subject.quizCoveragePct === null
                        ? "—"
                        : `${subject.quizCoveragePct}%`
                    }
                    centerLabel="bộ đề"
                  />
                  <DonutChart
                    title="Học sinh hoàn thành"
                    segments={completionSegments}
                    centerValue={formatNumber(subject.eligibleStudents)}
                    centerLabel="học sinh"
                  />
                </div>
                <details className="mt-4 border-t border-ink/8 pt-3">
                  <summary className="cursor-pointer text-[12px] font-extrabold text-[#1d5c8b]">
                    Số học sinh làm từng bộ đề ({formatNumber(subject.quizSetCount)})
                  </summary>
                  <div className="mt-3 overflow-x-auto rounded-xl border border-ink/8">
                    <table className="w-full min-w-[460px] text-left text-[11px]">
                      <caption className="sr-only">
                        Số học sinh đã nộp từng bộ đề môn {name}
                      </caption>
                      <thead className="bg-sheet text-ink/60">
                        <tr>
                          <th scope="col" className="px-3 py-2 font-extrabold">
                            Bộ đề
                          </th>
                          <th
                            scope="col"
                            className="px-3 py-2 text-right font-extrabold"
                          >
                            Đã làm / đủ điều kiện
                          </th>
                          <th
                            scope="col"
                            className="px-3 py-2 text-right font-extrabold"
                          >
                            Tỉ lệ
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {subject.quizBreakdown.map((quiz) => (
                          <tr
                            key={quiz.quizId}
                            className="border-t border-ink/6"
                          >
                            <th
                              scope="row"
                              className="max-w-[240px] px-3 py-2 font-bold"
                            >
                              <span className="block truncate" title={quiz.title}>
                                {quiz.title}
                              </span>
                            </th>
                            <td className="num px-3 py-2 text-right">
                              {formatNumber(quiz.studentsAttempted)} /{" "}
                              {formatNumber(quiz.eligibleStudents)}
                            </td>
                            <td className="num px-3 py-2 text-right">
                              {quiz.participationPct === null
                                ? "—"
                                : `${quiz.participationPct}%`}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              </article>
            );
          })}
        </div>
      )}
    </Slab>
  );
}

function MonitorContent() {
  const { academicYears, classSections, selectedAcademicYearId } = useApp();
  const [academicYearId, setAcademicYearId] = useState(
    selectedAcademicYearId ?? "",
  );
  const [grade, setGrade] = useState("all");
  const [classSectionId, setClassSectionId] = useState("all");
  const [rangeDays, setRangeDays] = useState("30");
  const [data, setData] = useState<MonitorResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!academicYearId && selectedAcademicYearId) {
      setAcademicYearId(selectedAcademicYearId);
    }
  }, [academicYearId, selectedAcademicYearId]);

  const yearSections = useMemo(
    () =>
      classSections.filter(
        (section) =>
          section.academicYearId === academicYearId &&
          (grade === "all" || section.grade === Number(grade)),
      ),
    [academicYearId, classSections, grade],
  );

  useEffect(() => {
    if (
      classSectionId !== "all" &&
      !yearSections.some((section) => section.id === classSectionId)
    ) {
      setClassSectionId("all");
    }
  }, [classSectionId, yearSections]);

  useEffect(() => {
    if (!academicYearId) {
      setData(null);
      return;
    }

    const controller = new AbortController();
    const params = new URLSearchParams({
      academicYearId,
      rangeDays,
    });
    if (grade !== "all") params.set("grade", grade);
    if (classSectionId !== "all") {
      params.set("classSectionId", classSectionId);
    }

    setLoading(true);
    setError(null);
    setData(null);
    void fetch(`/api/admin/monitor?${params.toString()}`, {
      credentials: "same-origin",
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const payload = (await response.json()) as
          | MonitorResponse
          | { error?: string };
        if (!response.ok || !("totals" in payload)) {
          throw new Error(
            "error" in payload
              ? payload.error
              : "Không thể tải dashboard.",
          );
        }
        setData(payload);
      })
      .catch((fetchError: unknown) => {
        if (
          fetchError instanceof DOMException &&
          fetchError.name === "AbortError"
        ) {
          return;
        }
        setError(
          fetchError instanceof Error
            ? fetchError.message
            : "Không thể tải dashboard.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [academicYearId, classSectionId, grade, rangeDays, refreshKey]);

  const yearOptions = academicYears.map((year) => ({
    value: year.id,
    label: `Niên khóa ${year.code}`,
  }));
  const gradeOptions = [
    { value: "all", label: "Tất cả khối" },
    ...[...new Set(
      classSections
        .filter((section) => section.academicYearId === academicYearId)
        .map((section) => section.grade),
    )]
      .sort((first, second) => first - second)
      .map((value) => ({ value: String(value), label: `Khối ${value}` })),
  ];
  const classOptions = [
    { value: "all", label: "Tất cả lớp" },
    ...yearSections.map((section) => ({
      value: section.id,
      label: `${section.className} · Khối ${section.grade}`,
    })),
  ];

  return (
    <AdminShell>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-black md:text-[30px]">
            Dashboard sử dụng
          </h1>
          <p className="mt-1 text-[14px] font-semibold text-ink/60">
            Theo dõi mức độ hoạt động và quay lại làm bài của học sinh.
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setRefreshKey((current) => current + 1)}
          disabled={loading || !academicYearId}
        >
          <RefreshCw
            size={16}
            strokeWidth={2.5}
            className={loading ? "animate-spin" : ""}
          />
          Làm mới
        </Button>
      </div>

      <Slab className="mt-4 px-4 py-4 md:px-5">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <SelectInput
            label="Niên khóa"
            value={academicYearId}
            onChange={(value) => {
              setAcademicYearId(value);
              setGrade("all");
              setClassSectionId("all");
            }}
            options={yearOptions}
          />
          <SelectInput
            label="Khối"
            value={grade}
            onChange={(value) => {
              setGrade(value);
              setClassSectionId("all");
            }}
            options={gradeOptions}
          />
          <SelectInput
            label="Lớp"
            value={classSectionId}
            onChange={setClassSectionId}
            options={classOptions}
          />
          <SelectInput
            label="Khoảng thời gian"
            value={rangeDays}
            onChange={setRangeDays}
            options={[
              { value: "30", label: "30 ngày gần nhất" },
              { value: "90", label: "90 ngày gần nhất" },
              { value: "365", label: "365 ngày gần nhất" },
            ]}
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
      {!academicYearId ? (
        <p className="mt-4 rounded-xl bg-sheet px-4 py-3 text-[13px] font-bold text-ink/55">
          Chưa có niên khóa để thống kê.
        </p>
      ) : null}
      {loading ? (
        <p role="status" className="mt-4 text-[13px] font-semibold text-ink/55">
          Đang tải số liệu…
        </p>
      ) : null}

      {data ? (
        <>
          <p className="mt-4 text-[12px] font-semibold text-ink/50">
            Niên khóa {data.academicYear.code} · từ{" "}
            {formatDate(data.range.startDate)} đến{" "}
            {formatDate(data.range.endDate)}. Tổng học sinh là tài khoản đang
            hoạt động và có ghi danh trong phạm vi đã chọn.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <MetricCard
              label="Tổng học sinh"
              value={formatNumber(data.totals.students)}
              detail="Đang hoạt động trong niên khóa"
            />
            <MetricCard
              label={data.isLive ? "DAU · đến hiện tại" : "DAU · ngày chốt"}
              value={formatNumber(data.totals.dau)}
              detail={
                data.isLive
                  ? `Cập nhật đến ${formatTime(data.asOf)} hôm nay`
                  : `Đã chốt hết ngày ${formatDate(data.range.endDate)}`
              }
            />
            <MetricCard
              label="WAU · 7 ngày"
              value={formatNumber(data.totals.wau)}
              detail="Học sinh duy nhất có nộp bài"
            />
            <MetricCard
              label="MAU · 30 ngày"
              value={formatNumber(data.totals.mau)}
              detail="Học sinh duy nhất có nộp bài"
            />
            <MetricCard
              label="Có hoạt động trong kỳ"
              value={formatNumber(data.totals.activeStudents)}
              detail="Học sinh duy nhất trong khoảng đã chọn"
            />
            <MetricCard
              label="Lượt nộp bài"
              value={formatNumber(data.totals.attempts)}
              detail={`Trong ${data.range.days} ngày gần nhất`}
            />
            <MetricCard
              label="Học sinh mới hoạt động"
              value={formatNumber(data.totals.newUsers)}
              detail="Lần nộp bài đầu tiên trong kỳ"
            />
            <MetricCard
              label="Tỉ lệ trả lời đúng"
              value={
                data.totals.accuracyPct === null
                  ? "—"
                  : `${data.totals.accuracyPct}%`
              }
              detail="Tính theo tổng số câu đã làm"
            />
          </div>

          <ActivityChart series={data.series} isLive={data.isLive} />
          <div className="mt-4 grid gap-4 xl:grid-cols-2">
            <ActivityFunnel stages={data.activityFunnel} />
            <RetentionCard
              retention={data.retention}
              newUsers={data.totals.newUsers}
            />
          </div>

          <SubjectParticipation subjects={data.subjectParticipation} />

          <Slab className="mt-4 px-4 py-5 md:px-5">
            <div className="flex items-center gap-2">
              <Activity size={18} className="text-[#1d5c8b]" aria-hidden="true" />
              <h2 className="text-[18px] font-black">Tình hình theo lớp</h2>
            </div>
            <p className="mt-1 text-[12px] font-semibold text-ink/50">
              Lượt nộp bài, số học sinh có hoạt động và độ chính xác trong
              khoảng đã chọn.
            </p>
            {data.classes.length === 0 ? (
              <p className="mt-4 text-[13px] font-semibold text-ink/50">
                Không có lớp hoặc học sinh trong lựa chọn này.
              </p>
            ) : (
              <div className="mt-3 overflow-x-auto rounded-xl border border-ink/8">
                <table className="w-full min-w-[560px] text-left text-[12px]">
                  <caption className="sr-only">
                    Thống kê hoạt động theo lớp trong khoảng thời gian đã chọn
                  </caption>
                  <thead className="bg-sheet text-ink/60">
                    <tr>
                      <th scope="col" className="px-3 py-2.5 font-extrabold">
                        Lớp
                      </th>
                      <th
                        scope="col"
                        className="px-3 py-2.5 text-right font-extrabold"
                      >
                        Học sinh
                      </th>
                      <th
                        scope="col"
                        className="px-3 py-2.5 text-right font-extrabold"
                      >
                        Có hoạt động
                      </th>
                      <th
                        scope="col"
                        className="px-3 py-2.5 text-right font-extrabold"
                      >
                        Lượt nộp
                      </th>
                      <th
                        scope="col"
                        className="px-3 py-2.5 text-right font-extrabold"
                      >
                        Độ chính xác
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.classes.map((item) => (
                      <tr key={item.id} className="border-t border-ink/6">
                        <th scope="row" className="px-3 py-2.5 font-bold">
                          Khối {item.grade} · {item.className}
                        </th>
                        <td className="num px-3 py-2.5 text-right">
                          {formatNumber(item.students)}
                        </td>
                        <td className="num px-3 py-2.5 text-right">
                          {formatNumber(item.activeStudents)}
                        </td>
                        <td className="num px-3 py-2.5 text-right">
                          {formatNumber(item.attempts)}
                        </td>
                        <td className="num px-3 py-2.5 text-right">
                          {item.accuracyPct === null
                            ? "—"
                            : `${item.accuracyPct}%`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Slab>
        </>
      ) : null}
    </AdminShell>
  );
}

export default function AdminMonitorPage() {
  return (
    <RequireUser role="admin">
      <MonitorContent />
    </RequireUser>
  );
}
