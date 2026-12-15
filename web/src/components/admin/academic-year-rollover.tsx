"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slab } from "@/components/ui/card";
import { Helper, TextInput } from "@/components/ui/field";
import { useApp } from "@/lib/store";
import { useToast } from "@/lib/toast";
import { ALL_GRADES } from "@/lib/subjects";

interface RolloverEntry {
  confirmed: boolean;
  grade: number;
  className: string;
}

export function AcademicYearRollover() {
  const {
    academicYears,
    classSections,
    enrollments,
    users,
    selectedAcademicYearId,
    refresh,
  } = useApp();
  const { showToast } = useToast();
  const [targetAcademicYearId, setTargetAcademicYearId] = useState<
    string | null
  >(null);
  const [sourceClassSectionId, setSourceClassSectionId] = useState<
    string | null
  >(null);
  const [entries, setEntries] = useState<Record<string, RolloverEntry>>({});
  const [syncUserGrade, setSyncUserGrade] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [creatingYear, setCreatingYear] = useState(false);
  const [newYear, setNewYear] = useState({
    code: "",
    startDate: "",
    endDate: "",
  });

  const sourceRows = useMemo(
    () =>
      enrollments
        .filter(
          (enrollment) =>
            enrollment.academicYearId === selectedAcademicYearId,
        )
        .map((enrollment) => {
          const student = users.find(
            (user) =>
              user.id === enrollment.userId && user.role === "student",
          );
          const section = classSections.find(
            (item) => item.id === enrollment.classSectionId,
          );
          return {
            userId: enrollment.userId,
            fullName: student?.fullName ?? "Học sinh",
            sourceClassSectionId: enrollment.classSectionId,
            sourceGrade: enrollment.grade,
            sourceClassName: section?.className ?? "",
          };
        })
        .sort((a, b) => a.fullName.localeCompare(b.fullName, "vi")),
    [classSections, enrollments, selectedAcademicYearId, users],
  );

  useEffect(() => {
    setSourceClassSectionId(null);
  }, [selectedAcademicYearId]);

  useEffect(() => {
    const firstTarget = academicYears.find(
      (year) => year.id !== selectedAcademicYearId,
    );
    setTargetAcademicYearId(firstTarget?.id ?? null);
  }, [academicYears, selectedAcademicYearId]);

  useEffect(() => {
    setEntries(
      Object.fromEntries(
        sourceRows.map((row) => [
          row.userId,
          {
            confirmed: false,
            grade: Math.min(12, row.sourceGrade + 1),
            className: row.sourceClassName,
          },
        ]),
      ),
    );
  }, [sourceRows]);

  const sourceClassSections = useMemo(
    () =>
      classSections
        .filter(
          (section) =>
            section.academicYearId === selectedAcademicYearId,
        )
        .sort(
          (a, b) =>
            a.grade - b.grade ||
            a.className.localeCompare(b.className, "vi"),
        ),
    [classSections, selectedAcademicYearId],
  );

  const visibleRows = useMemo(
    () =>
      sourceRows.filter(
        (row) =>
          !sourceClassSectionId ||
          row.sourceClassSectionId === sourceClassSectionId,
      ),
    [sourceClassSectionId, sourceRows],
  );

  const updateEntry = (
    userId: string,
    patch: Partial<RolloverEntry>,
  ) => {
    setEntries((previous) => ({
      ...previous,
      [userId]: {
        ...previous[userId],
        ...patch,
      },
    }));
  };

  const createAcademicYear = async () => {
    setCreatingYear(true);
    try {
      const response = await fetch("/api/admin/academic-years", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: newYear.code,
          startDate: newYear.startDate,
          endDate: newYear.endDate,
          isCurrent: false,
        }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { error?: string }
        | null;
      if (!response.ok) {
        throw new Error(payload?.error ?? "Không thể tạo niên khóa.");
      }
      await refresh();
      setNewYear({ code: "", startDate: "", endDate: "" });
      showToast("Đã tạo niên khóa mới.", "success");
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Không thể tạo niên khóa.",
        "error",
      );
    } finally {
      setCreatingYear(false);
    }
  };

  const submitRollover = async () => {
    if (!selectedAcademicYearId || !targetAcademicYearId) {
      showToast("Cần có niên khóa nguồn và niên khóa đích.", "error");
      return;
    }
    const confirmedEntries = visibleRows
      .filter((row) => entries[row.userId]?.confirmed)
      .map((row) => ({
        userId: row.userId,
        grade: entries[row.userId].grade,
        className: entries[row.userId].className.trim(),
      }));
    if (confirmedEntries.length === 0) {
      showToast("Hãy xác nhận ít nhất một học sinh.", "error");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/admin/academic-year-rollover", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceAcademicYearId: selectedAcademicYearId,
          targetAcademicYearId,
          entries: confirmedEntries,
          updateUserGrade: syncUserGrade,
          setTargetCurrent: true,
        }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { updatedCount?: number; error?: string }
        | null;
      if (!response.ok) {
        throw new Error(payload?.error ?? "Không thể chuyển niên khóa.");
      }
      await refresh();
      showToast(
        `Đã ghi danh ${payload?.updatedCount ?? confirmedEntries.length} học sinh vào niên khóa mới.`,
        "success",
      );
    } catch (error) {
      showToast(
        error instanceof Error
          ? error.message
          : "Không thể chuyển niên khóa.",
        "error",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Slab className="mt-4 px-5 py-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[18px] font-black">Chuyển niên khóa</h2>
          <p className="mt-1 text-[13px] font-semibold text-ink/55">
            Hệ thống chỉ đề xuất grade mới. Admin phải xác nhận từng học sinh
            trước khi ghi danh.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={sourceClassSectionId ?? ""}
            onChange={(event) =>
              setSourceClassSectionId(event.target.value || null)
            }
            className="h-10 rounded-xl border border-ink/10 bg-white px-3 text-[13px] font-extrabold"
            aria-label="Lọc học sinh theo lớp nguồn"
          >
            <option value="">Tất cả lớp nguồn</option>
            {sourceClassSections.map((section) => (
              <option key={section.id} value={section.id}>
                Lớp {section.className} · Khối {section.grade}
              </option>
            ))}
          </select>
          <select
            value={targetAcademicYearId ?? ""}
            onChange={(event) =>
              setTargetAcademicYearId(event.target.value || null)
            }
            className="h-10 rounded-xl border border-ink/10 bg-white px-3 text-[13px] font-extrabold"
            aria-label="Niên khóa đích"
          >
            {academicYears
              .filter((year) => year.id !== selectedAcademicYearId)
              .map((year) => (
                <option key={year.id} value={year.id}>
                  Niên khóa {year.code}
                </option>
              ))}
          </select>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => void refresh()}
            aria-label="Tải lại niên khóa"
          >
            <RefreshCw size={15} strokeWidth={2.5} />
          </Button>
        </div>
      </div>

      {academicYears.filter(
        (year) => year.id !== selectedAcademicYearId,
      ).length === 0 ? (
        <div className="mt-4 grid gap-3 rounded-xl border border-ink/8 bg-sheet p-4 md:grid-cols-[1fr_1fr_1fr_auto] md:items-end">
          <TextInput
            label="Mã niên khóa"
            value={newYear.code}
            onChange={(event) =>
              setNewYear({ ...newYear, code: event.target.value })
            }
            placeholder="2027-2028"
          />
          <TextInput
            label="Ngày bắt đầu"
            type="date"
            value={newYear.startDate}
            onChange={(event) =>
              setNewYear({ ...newYear, startDate: event.target.value })
            }
          />
          <TextInput
            label="Ngày kết thúc"
            type="date"
            value={newYear.endDate}
            onChange={(event) =>
              setNewYear({ ...newYear, endDate: event.target.value })
            }
          />
          <Button
            size="sm"
            onClick={() => void createAcademicYear()}
            disabled={
              creatingYear ||
              !newYear.code ||
              !newYear.startDate ||
              !newYear.endDate
            }
          >
            Tạo niên khóa
          </Button>
        </div>
      ) : null}

      {visibleRows.length > 0 ? (
        <div className="mt-4 overflow-x-auto">
          <p className="mb-2 text-[12px] font-bold text-ink/55">
            Đang hiển thị {visibleRows.length}/{sourceRows.length} học sinh
          </p>
          <table className="w-full min-w-[700px] border-collapse text-left">
            <thead>
              <tr className="text-[12px] font-extrabold text-ink/55">
                <th className="px-2 py-2">Xác nhận</th>
                <th className="px-2 py-2">Học sinh</th>
                <th className="px-2 py-2">Grade hiện tại</th>
                <th className="px-2 py-2">Grade niên khóa mới</th>
                <th className="px-2 py-2">Lớp mới</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row) => {
                const entry = entries[row.userId];
                if (!entry) return null;
                return (
                  <tr key={row.userId} className="border-t border-ink/8">
                    <td className="px-2 py-2">
                      <input
                        type="checkbox"
                        checked={entry.confirmed}
                        onChange={(event) =>
                          updateEntry(row.userId, {
                            confirmed: event.target.checked,
                          })
                        }
                        aria-label={`Xác nhận ${row.fullName}`}
                      />
                    </td>
                    <td className="px-2 py-2 text-[13px] font-bold">
                      {row.fullName}
                    </td>
                    <td className="px-2 py-2 text-[13px]">
                      Lớp {row.sourceGrade} · {row.sourceClassName}
                    </td>
                    <td className="px-2 py-2">
                      <select
                        value={entry.grade}
                        onChange={(event) =>
                          updateEntry(row.userId, {
                            grade: Number(event.target.value),
                          })
                        }
                        className="h-9 rounded-lg border border-ink/10 bg-white px-2 text-[13px]"
                      >
                        {ALL_GRADES.map((grade) => (
                          <option key={grade} value={grade}>
                            Lớp {grade}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-2 py-2">
                      <input
                        value={entry.className}
                        onChange={(event) =>
                          updateEntry(row.userId, {
                            className: event.target.value,
                          })
                        }
                        className="h-9 w-28 rounded-lg border border-ink/10 bg-white px-2 text-[13px]"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-4 text-[13px] font-semibold text-ink/55">
          {sourceRows.length === 0
            ? "Niên khóa nguồn chưa có học sinh ghi danh."
            : "Không có học sinh thuộc lớp nguồn đã chọn."}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-[13px] font-bold">
          <input
            type="checkbox"
            checked={syncUserGrade}
            onChange={(event) => setSyncUserGrade(event.target.checked)}
          />
          Cập nhật users.grade sau khi admin xác nhận
        </label>
        <Button
          size="sm"
          onClick={() => void submitRollover()}
          disabled={
            submitting ||
            !targetAcademicYearId ||
            !visibleRows.some((row) => entries[row.userId]?.confirmed)
          }
        >
          <Check size={16} strokeWidth={3} />
          {submitting ? "Đang ghi danh…" : "Xác nhận chuyển niên khóa"}
        </Button>
      </div>
      <Helper>
        Dữ liệu năm cũ được giữ nguyên theo academic_year_id và enrollment
        lịch sử.
      </Helper>
    </Slab>
  );
}
