import { Slab } from "@/components/ui/card";
import { SelectInput } from "@/components/ui/field";

export interface StudentAnalyticsDatum {
  id: string;
  fullName: string;
  grade: number;
  className: string;
  attemptsCount: number;
  completedQuizzesCount: number;
  accuracyPct: number | null;
}

interface StudentAnalyticsChartsProps {
  students: StudentAnalyticsDatum[];
  classFilter: string;
  classOptions: { value: string; label: string }[];
  onClassFilterChange: (value: string) => void;
  loading: boolean;
  error: string | null;
}

const charts = [
  {
    title: "Lượt làm bài",
    color: "bg-sky-500",
    value: (student: StudentAnalyticsDatum) => student.attemptsCount,
    format: (value: number | null) => (value === null ? "—" : `${value} lượt`),
    scale: null,
  },
  {
    title: "Số đề đã hoàn thành",
    color: "bg-violet-500",
    value: (student: StudentAnalyticsDatum) => student.completedQuizzesCount,
    format: (value: number | null) => (value === null ? "—" : `${value} đề`),
    scale: null,
  },
  {
    title: "Tỉ lệ trả lời đúng",
    color: "bg-emerald-500",
    value: (student: StudentAnalyticsDatum) => student.accuracyPct,
    format: (value: number | null) => (value === null ? "Chưa có" : `${value}%`),
    scale: 100,
  },
] satisfies {
  title: string;
  color: string;
  value: (student: StudentAnalyticsDatum) => number | null;
  format: (value: number | null) => string;
  scale: number | null;
}[];

function StudentMetricChart({
  students,
  chart,
  showClass,
}: {
  students: StudentAnalyticsDatum[];
  chart: (typeof charts)[number];
  showClass: boolean;
}) {
  const rows = [...students].sort(
    (first, second) =>
      (chart.value(second) ?? -1) - (chart.value(first) ?? -1),
  );
  const maxValue =
    chart.scale ??
    Math.max(0, ...rows.map((student) => chart.value(student) ?? 0));

  return (
    <section className="min-w-0 rounded-2xl border border-ink/8 bg-white p-3">
      <h4 className="text-[14px] font-black">{chart.title}</h4>
      <div className="mt-2 max-h-80 space-y-3 overflow-y-auto pr-1">
        {rows.map((student) => {
          const value = chart.value(student);
          const width =
            value === null || maxValue === 0
              ? 0
              : Math.min(100, (value / maxValue) * 100);
          return (
            <div
              key={student.id}
              aria-label={`${student.fullName}: ${chart.format(value)}`}
            >
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="min-w-0 truncate font-bold">
                  {student.fullName}
                  {showClass
                    ? ` · Khối ${student.grade}, lớp ${student.className}`
                    : ""}
                </span>
                <span className="num shrink-0 font-extrabold">
                  {chart.format(value)}
                </span>
              </div>
              <div
                className="mt-1 h-2 overflow-hidden rounded-full bg-ink/6"
                aria-hidden="true"
              >
                <div
                  className={`h-full rounded-full ${chart.color}`}
                  style={{ width: `${width}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function StudentAnalyticsCharts({
  students,
  classFilter,
  classOptions,
  onClassFilterChange,
  loading,
  error,
}: StudentAnalyticsChartsProps) {
  return (
    <Slab className="mt-4 px-5 py-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-[18px] font-black">Thống kê học tập</h3>
          <p className="mt-1 text-[12px] font-semibold text-ink/50">
            So sánh từng học sinh; phần trăm là số câu đúng trên tổng số câu đã
            làm.
          </p>
        </div>
        <div className="w-full sm:max-w-xs">
          <SelectInput
            label="Lọc biểu đồ theo khối/lớp"
            value={classFilter}
            onChange={onClassFilterChange}
            options={classOptions}
          />
        </div>
      </div>

      {loading ? (
        <p className="mt-4 text-[13px] font-semibold text-ink/50">
          Đang tải biểu đồ…
        </p>
      ) : error ? (
        <p className="mt-4 text-[13px] font-semibold text-err">
          Chưa thể hiển thị biểu đồ do không tải được thống kê.
        </p>
      ) : students.length === 0 ? (
        <p className="mt-4 text-[13px] font-semibold text-ink/50">
          Chưa có học sinh trong lựa chọn này.
        </p>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-3">
          {charts.map((chart) => (
            <StudentMetricChart
              key={chart.title}
              students={students}
              chart={chart}
              showClass={classFilter === "all"}
            />
          ))}
        </div>
      )}
    </Slab>
  );
}
