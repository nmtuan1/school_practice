import type { HTMLAttributes } from "react";

/** Neutral raised sheet — the level-1 surface of the app. */
export function Slab({
  className = "",
  children,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`rounded-card border border-ink/8 bg-white shadow-lift ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

/** Quiet inset surface used for previews, stages and read-only rows. */
export function Sheet({
  className = "",
  children,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`rounded-control border border-ink/8 bg-sheet ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function SectionHead({
  title,
  meta,
  className = "",
}: {
  title: string;
  meta?: string;
  className?: string;
}) {
  return (
    <div className={`flex items-end justify-between gap-4 ${className}`}>
      <h2 className="text-[26px] font-black md:text-[26px]">{title}</h2>
      {meta ? (
        <span className="num text-[13.5px] font-semibold text-ink/55">{meta}</span>
      ) : null}
    </div>
  );
}
