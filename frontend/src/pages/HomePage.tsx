import { Button } from "../components/Button";
import { ErrorMessage } from "../components/ErrorMessage";
import { IconEye, IconPlus, IconSend } from "../components/Icons";
import { useConnection } from "../context/ConnectionContext";

export type AppScreen = "home" | "create" | "transfer" | "balance";

export interface HomePageProps {
  onNavigate: (screen: Exclude<AppScreen, "home">) => void;
}

export function HomePage({ onNavigate }: HomePageProps) {
  const { status: networkStatus, healthError, retryHealth } = useConnection();

  return (
    <div className="flex w-full flex-col items-center gap-24">
      <div className="flex w-full flex-col items-center justify-center gap-24">
        <div className="flex w-full flex-col items-center gap-8 text-center">
          <h1 className="w-full text-[24px] leading-[32px] font-semibold text-text">
            Chào mừng đến SepoWallet
          </h1>
          <p className="w-full text-[14px] leading-[24px] font-normal text-cyan">
            Chọn một chức năng để bắt đầu
          </p>
        </div>

        <nav
          aria-label="Chức năng chính"
          className="flex w-full items-start gap-8"
        >
          <div className="flex min-w-0 flex-1 flex-col items-center gap-8">
            <Button
              variant="icon"
              aria-label="Tạo ví"
              onClick={() => onNavigate("create")}
            >
              <IconPlus className="size-6" />
            </Button>
            <button
              type="button"
              onClick={() => onNavigate("create")}
              className="w-full cursor-pointer text-center text-[14px] leading-[24px] font-medium text-text hover:text-cyan"
            >
              Tạo ví
            </button>
          </div>

          <div className="flex min-w-0 flex-1 flex-col items-center gap-8">
            <Button
              variant="icon"
              aria-label="Chuyển ETH"
              onClick={() => onNavigate("transfer")}
            >
              <IconSend className="size-6" />
            </Button>
            <button
              type="button"
              onClick={() => onNavigate("transfer")}
              className="w-full cursor-pointer text-center text-[14px] leading-[24px] font-medium text-text hover:text-cyan"
            >
              Chuyển ETH
            </button>
          </div>

          <div className="flex min-w-0 flex-1 flex-col items-center gap-8">
            <Button
              variant="icon"
              aria-label="Xem số dư"
              onClick={() => onNavigate("balance")}
            >
              <IconEye className="size-6" />
            </Button>
            <button
              type="button"
              onClick={() => onNavigate("balance")}
              className="w-full cursor-pointer text-center text-[14px] leading-[24px] font-medium text-text hover:text-cyan"
            >
              Xem số dư
            </button>
          </div>
        </nav>
      </div>

      <ErrorMessage
        variant="info"
        message="Sepolia là mạng thử nghiệm. ETH không có giá trị thực."
      />

      {networkStatus === "loading" && (
        <ErrorMessage
          variant="loading"
          message="Đang kết nối tới máy chủ backend (nếu máy chủ đang ngủ, quá trình khởi động có thể mất 30–50 giây)..."
        />
      )}

      {networkStatus === "error" && healthError && (
        <ErrorMessage
          variant="error"
          message={healthError}
          actionLabel="Thử lại"
          onAction={() => void retryHealth()}
        />
      )}
    </div>
  );
}
