import type { ButtonHTMLAttributes } from "react";

type Variant = "ink" | "navy" | "ghost" | "star" | "quiet" | "success";
type Size = "lg" | "md" | "sm";

const VARIANTS: Record<Variant, string> = {
  ink: "bg-ink text-[#FDFFFC] shadow-[0_5px_0_#000A12] hover:bg-[#041E33] active:translate-y-1 active:shadow-[0_1px_0_#000A12]",
  navy: "bg-[#234a6b] text-white shadow-[0_5px_0_#18364f] hover:bg-[#2d5a7e] active:translate-y-1 active:shadow-[0_1px_0_#18364f]",
  ghost:
    "bg-white text-ink border border-ink/12 shadow-[0_3px_0_rgba(1,22,39,0.07)] hover:border-ink/25 active:translate-y-0.5 active:shadow-[0_1px_0_rgba(1,22,39,0.07)]",
  star: "bg-star text-ink shadow-[0_5px_0_var(--color-star-edge)] hover:brightness-[1.03] active:translate-y-1 active:shadow-[0_1px_0_var(--color-star-edge)]",
  quiet: "bg-transparent text-ink/70 hover:bg-ink/5 hover:text-ink",
  success:
    "border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 active:translate-y-0.5",
};

const SIZES: Record<Size, string> = {
  lg: "h-[60px] px-6 text-[19px]",
  md: "h-14 px-5 text-[17px]",
  sm: "h-12 px-4 text-[15px]",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  fullWidth?: boolean;
}

export function Button({
  variant = "ink",
  size = "md",
  fullWidth = false,
  className = "",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2.5 rounded-control font-extrabold transition-[transform,box-shadow,background,color] duration-100 disabled:pointer-events-none disabled:opacity-45 ${VARIANTS[variant]} ${SIZES[size]} ${fullWidth ? "w-full" : ""} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
