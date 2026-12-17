import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import { IconLoader } from "./Icons";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hasError?: boolean;
  isLoading?: boolean;
  rightElement?: ReactNode;
  mono?: boolean;
}

export function Input({
  label,
  error,
  hasError = false,
  isLoading = false,
  rightElement,
  mono = false,
  disabled = false,
  className = "",
  id,
  ...rest
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const showErrorBorder = hasError || Boolean(error);

  return (
    <div
      className={`flex w-full flex-col items-start gap-8 ${disabled ? "opacity-42" : ""}`}
    >
      <label
        htmlFor={inputId}
        className="w-full text-[14px] leading-[24px] font-medium text-text"
      >
        {label}
      </label>

      <div
        className={[
          "flex min-h-[56px] w-full items-center gap-8 rounded-card border bg-bg p-16 transition-colors",
          showErrorBorder
            ? "border-error"
            : "border-border hover:border-purple focus-within:border-purple",
        ].join(" ")}
      >
        <input
          id={inputId}
          disabled={disabled}
          aria-invalid={showErrorBorder}
          className={[
            "min-w-0 flex-1 bg-transparent text-[16px] leading-[24px] text-text placeholder:text-muted focus:outline-none disabled:cursor-not-allowed",
            mono ? "font-mono" : "font-sans",
            className,
          ]
            .filter(Boolean)
            .join(" ")}
          {...rest}
        />

        {isLoading && <IconLoader className="size-6" />}
        {!isLoading && rightElement}
      </div>

      {error && error.trim().length > 0 && (
        <p role="alert" className="text-[14px] leading-[24px] text-error">
          {error}
        </p>
      )}
    </div>
  );
}
