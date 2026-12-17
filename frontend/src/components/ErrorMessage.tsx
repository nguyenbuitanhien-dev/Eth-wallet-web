import { IconAlert, IconLoader, IconShield } from "./Icons";

export type AlertVariant = "info" | "error" | "loading";

export interface ErrorMessageProps {
  message: string;
  variant?: AlertVariant;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export function ErrorMessage({
  message,
  variant = "error",
  actionLabel,
  onAction,
  className = "",
}: ErrorMessageProps) {
  const isError = variant === "error";
  const isLoading = variant === "loading";

  return (
    <div
      role={isError ? "alert" : "status"}
      className={[
        "flex w-full items-center gap-8 rounded-card border border-border p-16",
        isError ? "bg-danger-bg" : "bg-raised",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {isError && <IconAlert className="size-6" />}
      {isLoading && <IconLoader className="size-6" />}
      {!isError && !isLoading && <IconShield className="size-6" />}

      <p
        className={`min-w-0 flex-1 text-[14px] leading-[24px] font-normal ${
          isError ? "text-error" : "text-muted"
        }`}
      >
        {message}
      </p>

      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="min-h-[44px] shrink-0 cursor-pointer rounded-card px-8 text-[14px] font-medium text-cyan hover:text-text"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
