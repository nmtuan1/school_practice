"use client";

import { useId, useState } from "react";
import { AlertCircle, ChevronDown, Eye, EyeOff } from "lucide-react";
import type {
  InputHTMLAttributes,
  ReactNode,
  TextareaHTMLAttributes,
} from "react";

const CONTROL =
  "w-full rounded-control border-[1.6px] border-ink/12 bg-sheet px-4 text-[19px] font-bold text-ink outline-none transition-[border-color,box-shadow,background] placeholder:font-semibold placeholder:text-ink/35 focus:border-ink focus:bg-white focus:shadow-[0_0_0_4px_rgba(59,130,246,0.16)]";

export function Label({
  htmlFor,
  children,
}: {
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="mb-2 block text-[14px] font-extrabold text-ink"
    >
      {children}
    </label>
  );
}

export function Helper({
  children,
  tone = "muted",
}: {
  children: ReactNode;
  tone?: "muted" | "error";
}) {
  if (tone === "error") {
    return (
      <p className="mt-1.5 flex items-center gap-1.5 text-[13px] font-bold text-err">
        <AlertCircle size={14} strokeWidth={2.5} aria-hidden />
        {children}
      </p>
    );
  }
  return <p className="mt-1.5 text-[13px] font-semibold text-ink/55">{children}</p>;
}

interface TextInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helper?: string;
  error?: string;
}

export function TextInput({
  label,
  helper,
  error,
  className = "",
  id,
  ...props
}: TextInputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <div>
      {label ? <Label htmlFor={inputId}>{label}</Label> : null}
      <input
        id={inputId}
        className={`${CONTROL} h-14 ${error ? "border-err/70" : ""} ${className}`}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${inputId}-error` : undefined}
        {...props}
      />
      {error ? (
        <span id={`${inputId}-error`}>
          <Helper tone="error">{error}</Helper>
        </span>
      ) : helper ? (
        <Helper>{helper}</Helper>
      ) : null}
    </div>
  );
}

export function PasswordInput({
  label,
  helper,
  error,
  className = "",
  id,
  ...props
}: TextInputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const [visible, setVisible] = useState(false);

  return (
    <div>
      {label ? <Label htmlFor={inputId}>{label}</Label> : null}
      <div className="relative">
        <input
          id={inputId}
          type={visible ? "text" : "password"}
          className={`${CONTROL} h-14 pr-16 tracking-[0.14em] ${error ? "border-err/70" : ""} ${className}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${inputId}-error` : undefined}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
          aria-pressed={visible}
          className="absolute top-1.5 right-1.5 grid size-11 place-items-center rounded-[11px] text-ink/60 transition-colors hover:bg-ink/6 hover:text-ink"
        >
          {visible ? (
            <EyeOff size={22} strokeWidth={2.25} />
          ) : (
            <Eye size={22} strokeWidth={2.25} />
          )}
        </button>
      </div>
      {error ? (
        <span id={`${inputId}-error`}>
          <Helper tone="error">{error}</Helper>
        </span>
      ) : helper ? (
        <Helper>{helper}</Helper>
      ) : null}
    </div>
  );
}

interface TextAreaInputProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  helper?: string;
  error?: string;
}

export function TextAreaInput({
  label,
  helper,
  error,
  className = "",
  id,
  rows = 3,
  ...props
}: TextAreaInputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <div>
      {label ? <Label htmlFor={inputId}>{label}</Label> : null}
      <textarea
        id={inputId}
        rows={rows}
        className={`${CONTROL} resize-y px-4 py-3 text-[15.5px] font-semibold leading-relaxed ${error ? "border-err/70" : ""} ${className}`}
        aria-invalid={error ? true : undefined}
        {...props}
      />
      {error ? (
        <Helper tone="error">{error}</Helper>
      ) : helper ? (
        <Helper>{helper}</Helper>
      ) : null}
    </div>
  );
}

export function SelectInput({
  label,
  value,
  onChange,
  options,
  helper,
  inline = false,
}: {
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  options: { value: string | number; label: string }[];
  helper?: string;
  inline?: boolean;
}) {
  const id = useId();
  return (
    <div className={inline ? "flex min-w-0 items-center gap-2" : ""}>
      {inline ? (
        <label
          htmlFor={id}
          className="shrink-0 text-[13px] font-extrabold text-ink"
        >
          {label}
        </label>
      ) : (
        <Label htmlFor={id}>{label}</Label>
      )}
      <div className={`relative ${inline ? "min-w-0 flex-1" : ""}`}>
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`${CONTROL} ${inline ? "h-12" : "h-14"} cursor-pointer appearance-none pr-11`}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown
          size={18}
          strokeWidth={2.25}
          aria-hidden
          className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-ink/55"
        />
      </div>
      {helper ? <Helper>{helper}</Helper> : null}
    </div>
  );
}
