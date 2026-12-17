import { Button } from "./Button";
import { IconBack, IconWallet } from "./Icons";
import { NetworkBadge, type NetworkStatus } from "./NetworkBadge";

export interface AppHeaderProps {
  networkStatus: NetworkStatus;
  chainId?: string;
  tagline?: string;
  onLogoClick?: () => void;
}

export function AppHeader({
  networkStatus,
  chainId,
  tagline,
  onLogoClick,
}: AppHeaderProps) {
  return (
    <header className="flex min-h-[80px] w-full items-center gap-16 border-b border-border p-16 md:p-24">
      <button
        type="button"
        onClick={onLogoClick}
        className="flex min-h-[44px] min-w-0 flex-1 cursor-pointer items-center gap-8 text-left"
      >
        <IconWallet className="size-6" />
        <span className="truncate text-[18px] leading-[28px] font-semibold text-text">
          SepoWallet
        </span>
      </button>

      <NetworkBadge status={networkStatus} chainId={chainId} />

      {tagline && (
        <span className="hidden text-[14px] leading-[24px] font-normal whitespace-nowrap text-muted md:inline">
          {tagline}
        </span>
      )}
    </header>
  );
}

export interface SubHeaderProps {
  title: string;
  onBack: () => void;
  disabled?: boolean;
}

export function SubHeader({ title, onBack, disabled = false }: SubHeaderProps) {
  return (
    <div className="flex min-h-[48px] w-full items-center gap-8">
      <Button
        variant="icon"
        onClick={onBack}
        disabled={disabled}
        aria-label="Quay lại"
        className="h-[56px] w-[48px] min-w-[48px]"
      >
        <IconBack className="size-6" />
      </Button>
      <h1 className="min-w-0 flex-1 text-[18px] leading-[28px] font-semibold text-text">
        {title}
      </h1>
    </div>
  );
}
