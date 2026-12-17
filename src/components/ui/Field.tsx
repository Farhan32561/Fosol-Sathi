"use client";

import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";

interface FieldShellProps {
  label: string;
  hint?: string;
  error?: string | null;
  children: (ids: { id: string; describedBy?: string; invalid: boolean }) => ReactNode;
  className?: string;
}

/** Label + control + hint + inline error (error placed next to the field). */
export function FieldShell({ label, hint, error, children, className = "" }: FieldShellProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errId = error ? `${id}-err` : undefined;
  const describedBy = [hintId, errId].filter(Boolean).join(" ") || undefined;
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-[16px] font-semibold text-ink">
        {label}
      </label>
      {children({ id, describedBy, invalid: !!error })}
      {hint && !error && (
        <p id={hintId} className="text-[14px] text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errId} className="text-[14px] font-medium text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

type InputFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "id"> & {
  label: string;
  hint?: string;
  error?: string | null;
  suffix?: string;
};

export function InputField({ label, hint, error, suffix, className = "", ...rest }: InputFieldProps) {
  return (
    <FieldShell label={label} hint={hint} error={error} className={className}>
      {({ id, describedBy, invalid }) => (
        <div className="relative">
          <input
            id={id}
            aria-describedby={describedBy}
            aria-invalid={invalid || undefined}
            className={`field-input tabular ${suffix ? "pr-20" : ""}`}
            {...rest}
          />
          {suffix && (
            <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[15px] text-muted">
              {suffix}
            </span>
          )}
        </div>
      )}
    </FieldShell>
  );
}

type SelectFieldProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, "id"> & {
  label: string;
  hint?: string;
  error?: string | null;
  options: { value: string; label: string; disabled?: boolean }[];
};

export function SelectField({ label, hint, error, options, className = "", ...rest }: SelectFieldProps) {
  return (
    <FieldShell label={label} hint={hint} error={error} className={className}>
      {({ id, describedBy, invalid }) => (
        <select id={id} aria-describedby={describedBy} aria-invalid={invalid || undefined} className="field-input" {...rest}>
          {options.map((o) => (
            <option key={o.value} value={o.value} disabled={o.disabled}>
              {o.label}
            </option>
          ))}
        </select>
      )}
    </FieldShell>
  );
}

type TextareaFieldProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id"> & {
  label: string;
  hint?: string;
  error?: string | null;
};

export function TextareaField({ label, hint, error, className = "", ...rest }: TextareaFieldProps) {
  return (
    <FieldShell label={label} hint={hint} error={error} className={className}>
      {({ id, describedBy, invalid }) => (
        <textarea
          id={id}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          className="field-input min-h-24 resize-y"
          {...rest}
        />
      )}
    </FieldShell>
  );
}

/** Large tappable choice (radio-like) for segmented options. */
export function ChoiceGroup<T extends string>({
  legend,
  value,
  onChange,
  options,
  columns = 2,
}: {
  legend: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; hint?: string; icon?: ReactNode; disabled?: boolean }[];
  columns?: 2 | 3;
}) {
  const name = useId();
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-[16px] font-semibold text-ink">{legend}</legend>
      <div className={`grid gap-2 ${columns === 3 ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-1 sm:grid-cols-2"}`}>
        {options.map((o) => {
          const checked = o.value === value;
          return (
            <label
              key={o.value}
              className={`ctl flex min-h-[52px] cursor-pointer items-center gap-3 rounded-[12px] border-[1.5px] px-4 py-2.5 ${
                checked ? "border-forest bg-moss" : "border-line bg-surface hover:border-[#b9c6b3]"
              } ${o.disabled ? "cursor-not-allowed opacity-55" : ""} has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-info`}
            >
              <input
                type="radio"
                name={name}
                value={o.value}
                checked={checked}
                disabled={o.disabled}
                onChange={() => onChange(o.value)}
                className="size-5 accent-[#214C32]"
              />
              {o.icon && <span aria-hidden className="text-forest">{o.icon}</span>}
              <span className="flex flex-col">
                <span className="font-semibold">{o.label}</span>
                {o.hint && <span className="text-[14px] text-muted">{o.hint}</span>}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function CheckboxField({
  label,
  checked,
  onChange,
  hint,
  error,
}: {
  label: ReactNode;
  checked: boolean;
  onChange: (v: boolean) => void;
  hint?: string;
  error?: string | null;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label
        htmlFor={id}
        className={`flex min-h-[52px] cursor-pointer items-start gap-3 rounded-[12px] border-[1.5px] px-4 py-3 ${
          error ? "border-danger" : checked ? "border-forest bg-moss" : "border-line bg-surface"
        }`}
      >
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="mt-1 size-5 shrink-0 accent-[#214C32]"
          aria-invalid={!!error || undefined}
        />
        <span className="flex flex-col">
          <span className="font-medium">{label}</span>
          {hint && <span className="text-[14px] text-muted">{hint}</span>}
        </span>
      </label>
      {error && (
        <p className="text-[14px] font-medium text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
