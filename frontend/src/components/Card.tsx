import type { ReactNode } from "react";
import { IconLoader } from "./Icons";

export interface CardProps {
  title?: string;
  value?: string;
  isLoading?: boolean;
  isError?: boolean;
  className?: string;
  children?: ReactNode;
}

export function Card({
  title,
  value,
  isLoading = false,
  isError = false,
  className = "",
  children,
}: CardProps) {
  return (
    <div
      className={[
        "flex w-full flex-col items-start gap-8 rounded-card border bg-surface p-24 transition-colors",
        isError ? "border-error" : "border-border",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {isLoading && <IconLoader className="size-6" />}
      {title && (
        <p className="w-full text-[14px] leading-[24px] font-medium text-muted">
          {title}
        </p>
      )}
      {value && (
        <p className="w-full text-[24px] leading-[32px] font-semibold text-text">
          {value}
        </p>
      )}
      {children}
    </div>
  );
}
