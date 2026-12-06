"use client";

import { useState, type ComponentPropsWithRef } from "react";
import type { LucideIcon } from "lucide-react";
import { Eye, EyeOff } from "lucide-react";
import { kit } from "./kit";

type Props = ComponentPropsWithRef<"input"> & {
  label: string;
  icon: LucideIcon;
  error?: string;
  hint?: string;
};

/**
 * Ô nhập có nhãn + icon + thông báo lỗi. Ô mật khẩu tự có nút ẩn / hiện.
 * Hỗ trợ react-hook-form: <IconInput {...register("email")} /> (React 19 nhận ref như prop).
 */
export default function IconInput({
  label,
  icon: Icon,
  error,
  hint,
  type = "text",
  disabled,
  ...inputProps
}: Props) {
  const [show, setShow] = useState(false);
  const isPassword = type === "password";
  const id = inputProps.id ?? inputProps.name;
  const msgId = id ? `${id}-msg` : undefined;

  return (
    <div>
      <label htmlFor={id} className={kit.label}>
        {label}
      </label>
      <div
        className={`${kit.field} h-11 ${error ? "border-danger focus-within:border-danger focus-within:ring-danger/15" : ""} ${disabled ? "bg-surface-2" : ""}`}
      >
        <Icon className="h-4 w-4 shrink-0 text-fg-subtle" aria-hidden />
        <input
          id={id}
          type={isPassword && show ? "text" : type}
          disabled={disabled}
          aria-invalid={!!error}
          aria-describedby={error || hint ? msgId : undefined}
          className="h-full w-full min-w-0 bg-transparent text-[15px] text-fg outline-none placeholder:text-fg-subtle disabled:cursor-not-allowed disabled:text-fg-muted"
          {...inputProps}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
            className="-mr-1.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-fg-subtle transition-colors hover:bg-surface-2 hover:text-fg"
          >
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        )}
      </div>
      {error ? (
        <p id={msgId} className="mt-1.5 text-[13px] font-medium text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={msgId} className="mt-1.5 text-[13px] text-fg-subtle">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
