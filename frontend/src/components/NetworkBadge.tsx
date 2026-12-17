import { IconLoader } from "./Icons";

export type NetworkStatus = "loading" | "connected" | "error";

export interface NetworkBadgeProps {
  status: NetworkStatus;
  chainId?: string;
}

export function NetworkBadge({ status, chainId }: NetworkBadgeProps) {
  const isError = status === "error";
  const isLoading = status === "loading";

  const label = isError
    ? "Mất kết nối"
    : chainId === "11155111" || !chainId
      ? "Sepolia"
      : `Chain ${chainId}`;

  return (
    <div
      className={[
        "inline-flex shrink-0 items-center gap-8 rounded-card border border-border p-8",
        isError ? "bg-danger-bg" : "bg-raised",
      ].join(" ")}
      title={chainId ? `Chain ID: ${chainId}` : undefined}
    >
      <span
        className={`text-[14px] leading-[24px] font-medium whitespace-nowrap ${
          isError ? "text-error" : "text-cyan"
        }`}
      >
        {label}
      </span>
      {isLoading && <IconLoader className="size-4" />}
    </div>
  );
}
