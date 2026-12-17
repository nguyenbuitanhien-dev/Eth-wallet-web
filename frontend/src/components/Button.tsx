import type { ButtonHTMLAttributes, ReactNode } from "react";
import { IconLoader } from "./Icons";

export type ButtonVariant = "primary" | "secondary" | "icon";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  isLoading?: boolean;
  isError?: boolean;
  fullWidth?: boolean;
  children: ReactNode;
}

export function Button({
  variant = "primary",
  isLoading = false,
  isError = false,
  fullWidth = false,
  disabled = false,
  className = "",
  type = "button",
  children,
  ...rest
}: ButtonProps) {
  const isBlocked = disabled || isLoading;

  const baseStyles =
    "inline-flex items-center justify-center gap-8 font-semibold text-[16px] leading-[24px] text-text transition-all duration-150 select-none cursor-pointer disabled:cursor-not-allowed active:enabled:scale-[0.97]";

  const variantStyles: Record<ButtonVariant, string> = {
    primary: [
      "min-h-[56px] px-16 py-16 rounded-card bg-purple",
      !isBlocked && "hover:bg-hover",
      isError && "border border-error",
      disabled && !isLoading && "opacity-42",
      fullWidth ? "w-full" : "",
    ]
      .filter(Boolean)
      .join(" "),
    secondary: [
      "min-h-[56px] px-16 py-16 rounded-card bg-raised border",
      isError ? "border-error" : "border-border",
      !isBlocked && !isError && "hover:border-purple",
      disabled && !isLoading && "opacity-42",
      fullWidth ? "w-full" : "",
    ]
      .filter(Boolean)
      .join(" "),
    icon: [
      "size-[56px] min-h-[56px] min-w-[56px] rounded-full bg-raised border",
      isError ? "border-error" : "border-border",
      !isBlocked && !isError && "hover:border-purple hover:bg-[#2a2e3f]",
      disabled && !isLoading && "opacity-42",
    ]
      .filter(Boolean)
      .join(" "),
  };

  return (
    <button
      type={type}
      disabled={isBlocked}
      aria-busy={isLoading}
      className={`${baseStyles} ${variantStyles[variant]} ${className}`.trim()}
      {...rest}
    >
      {isLoading ? (
        <>
          <IconLoader className="size-6" />
          {variant !== "icon" && children}
        </>
      ) : (
        children
      )}
    </button>
  );
}
