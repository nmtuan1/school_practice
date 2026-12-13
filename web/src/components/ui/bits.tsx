import { Star } from "lucide-react";
import type { CSSProperties } from "react";

export function StarTab({
  count,
  className = "",
}: {
  count: number;
  className?: string;
}) {
  return (
    <span
      className={`tab-notch inline-flex items-center gap-1.5 bg-star px-2.5 py-1 text-[12.5px] font-extrabold text-ink ${className}`}
    >
      <Star size={12} strokeWidth={2.5} aria-hidden />
      <span className="num">{count}</span>
    </span>
  );
}

export function Stars({
  count,
  size = 14,
  max = 3,
}: {
  count: number;
  size?: number;
  max?: number;
}) {
  return (
    <span
      className="inline-flex items-center gap-[2px] leading-none"
      aria-label={`${count} trên ${max} sao`}
    >
      {Array.from({ length: max }).map((_, i) => (
        <span
          key={i}
          style={{ fontSize: size }}
          className={i < count ? "" : "opacity-25 grayscale"}
          aria-hidden
        >
          ⭐
        </span>
      ))}
    </span>
  );
}

export function ProgressBar({
  value,
  color = "var(--color-toan)",
  className = "",
  withMarker = false,
}: {
  value: number;
  color?: string;
  className?: string;
  withMarker?: boolean;
}) {
  const clamped = Math.min(100, Math.max(0, value));
  return (
    <div className={`relative h-2.5 rounded-full bg-ink/9 ${className}`}>
      <div
        className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-500"
        style={{ width: `${clamped}%`, background: color }}
      />
      {withMarker ? (
        <span
          className="absolute top-1/2 grid size-6 -translate-x-1/2 -translate-y-1/2 place-items-center bg-star text-ink transition-[left] duration-500 tab-notch"
          style={{ left: `${clamped}%` }}
          aria-hidden
        >
          <Star size={11} strokeWidth={2.5} />
        </span>
      ) : null}
    </div>
  );
}

export function EmojiMedallion({
  emoji,
  tint,
  size = "md",
}: {
  emoji: string;
  tint: string;
  size?: "sm" | "md" | "lg";
}) {
  const dims =
    size === "lg"
      ? "size-[72px] rounded-[22px] text-[34px]"
      : size === "sm"
        ? "size-[30px] rounded-[9px] text-[16px]"
        : "size-[56px] rounded-[18px] text-[28px]";
  return (
    <span
      className={`grid shrink-0 place-items-center shadow-[inset_0_-3px_0_rgba(1,22,39,0.05)] ${dims}`}
      style={{ background: tint }}
      aria-hidden
    >
      {emoji}
    </span>
  );
}

export function Avatar({
  emoji,
  size = 52,
  className = "",
}: {
  emoji: string;
  size?: number;
  className?: string;
}) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-[16px] border border-ink/8 bg-sheet shadow-[inset_0_-3px_0_rgba(1,22,39,0.04)] ${className}`}
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.52),
      }}
      aria-hidden
    >
      {emoji}
    </span>
  );
}

export function Chip({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "bad" | "warn" | "good";
}) {
  const tones = {
    neutral: "bg-ink/5 text-ink/70",
    bad: "border border-err/28 bg-[#fdeeef] text-[#a8172a]",
    warn: "border border-indigo-200 bg-indigo-50 text-indigo-700",
    good: "border border-ok/30 bg-ok-soft text-[#0a6a5f]",
  } as const;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-[4px] text-[12.5px] font-extrabold ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

export function SubjectDot({
  color,
  className = "",
}: {
  color: string;
  className?: string;
}) {
  return (
    <span
      className={`inline-block size-2.5 rounded-full ${className}`}
      style={{ background: color }}
      aria-hidden
    />
  );
}

export function subjectVars(color: string, tint: string, edge: string) {
  return { "--c": color, "--tint": tint, "--edge": edge } as CSSProperties;
}
