"use client";

import { Check } from "lucide-react";

export function Switch({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-[28px] w-[48px] shrink-0 items-center rounded-full border transition-colors duration-150 disabled:opacity-40 ${
        checked
          ? "border-indigo-500 bg-indigo-500"
          : "border-ink/15 bg-ink/8"
      }`}
    >
      <span
        className={`absolute size-[20px] rounded-full bg-white shadow-sm transition-[left] duration-150 ${
          checked ? "left-[24px]" : "left-[3px]"
        }`}
      />
    </button>
  );
}

export function Checkbox({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-3 text-[15.5px] font-bold select-none">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden
        className={`grid size-6 shrink-0 place-items-center rounded-[7px] border-[1.8px] transition-colors ${
          checked
            ? "border-ink bg-ink text-[#FDFFFC]"
            : "border-ink/15 bg-white text-transparent"
        }`}
      >
        <Check size={15} strokeWidth={3} />
      </span>
      <span>{children}</span>
    </label>
  );
}
