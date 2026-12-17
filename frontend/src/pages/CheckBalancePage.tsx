import { type FormEvent, useState } from "react";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { ErrorMessage } from "../components/ErrorMessage";
import { SubHeader } from "../components/Header";
import { IconCheck, IconCopy } from "../components/Icons";
import { Input } from "../components/Input";
import {
  ApiError,
  type BalanceResponse,
  getBalance,
  getReadableApiErrorMessage,
} from "../lib/api";
import { validateAndChecksumAddress } from "../lib/validation";
import { formatShortAddress } from "../lib/wallet";

export interface CheckBalancePageProps {
  onBackHome: () => void;
}

export function CheckBalancePage({ onBackHome }: CheckBalancePageProps) {
  const [addressInput, setAddressInput] = useState<string>("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [networkError, setNetworkError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [balanceData, setBalanceData] = useState<BalanceResponse | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  const hasSearched = balanceData !== null || networkError !== null;

  const lookupBalance = async (rawAddress: string): Promise<void> => {
    setValidationError(null);
    setNetworkError(null);

    let checksumAddress: string;
    try {
      checksumAddress = validateAndChecksumAddress(rawAddress);
    } catch (error: unknown) {
      setBalanceData(null);
      setValidationError(
        error instanceof Error
          ? error.message
          : "Địa chỉ ví Ethereum không hợp lệ."
      );
      return;
    }

    setIsLoading(true);
    try {
      const result = await getBalance(checksumAddress);
      setAddressInput(result.address);
      setBalanceData(result);
    } catch (error: unknown) {
      setBalanceData(null);
      if (error instanceof ApiError && error.code === "INVALID_ADDRESS") {
        setValidationError(error.message);
      } else {
        setNetworkError(getReadableApiErrorMessage(error));
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    void lookupBalance(addressInput);
  };

  const handleCopyAddress = async (): Promise<void> => {
    if (!balanceData) {
      return;
    }
    try {
      await navigator.clipboard.writeText(balanceData.address);
      setCopied(true);
      window.setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch {
      setValidationError(
        "Trình duyệt không cho phép sao chép tự động. Bạn có thể chọn và sao chép thủ công."
      );
    }
  };

  return (
    <div className="flex w-full flex-col items-start gap-16">
      <SubHeader
        title="Xem số dư"
        onBack={onBackHome}
        disabled={isLoading}
      />

      <h2 className="w-full text-[24px] leading-[32px] font-semibold text-text">
        Tra cứu nhanh, không cần ví
      </h2>

      <Card className="p-16 md:p-24">
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="flex w-full flex-col items-start gap-16"
        >
          <Input
            label="Địa chỉ ví"
            placeholder="0x12ab...89cd"
            mono
            value={addressInput}
            onChange={(e) => {
              setAddressInput(e.target.value);
              if (validationError) {
                setValidationError(null);
              }
            }}
            disabled={isLoading}
            isLoading={isLoading}
            error={validationError ?? undefined}
            autoComplete="off"
          />

          <Button
            type="submit"
            variant="primary"
            fullWidth
            isLoading={isLoading}
          >
            {isLoading
              ? "Đang tra cứu..."
              : hasSearched
                ? "Làm mới"
                : "Xem số dư"}
          </Button>

          {networkError && !isLoading && (
            <>
              <ErrorMessage variant="error" message="Lỗi kết nối mạng" />
              <p className="w-full text-[14px] leading-[24px] text-muted">
                {networkError}
              </p>
              <Button
                variant="secondary"
                fullWidth
                onClick={() => void lookupBalance(addressInput)}
              >
                Thử lại
              </Button>
            </>
          )}
        </form>
      </Card>

      {!hasSearched && !isLoading && (
        <ErrorMessage
          variant="info"
          message="Dán địa chỉ Ethereum để xem số dư trên Sepolia."
        />
      )}

      {balanceData && !networkError && (
        <>
          <Card
            title="Số dư khả dụng"
            value={`${balanceData.balanceEth} ETH`}
            isLoading={isLoading}
            className="p-16 md:p-24"
          />

          <div className="flex w-full items-center gap-8">
            <div className="min-w-0 flex-1">
              <p className="text-[14px] leading-[24px] text-muted">
                Địa chỉ đã tra cứu
              </p>
              <p
                className="font-mono text-[14px] leading-[24px] text-text"
                title={balanceData.address}
              >
                {formatShortAddress(balanceData.address)}
              </p>
            </div>

            <Button
              variant="icon"
              aria-label={copied ? "Đã sao chép địa chỉ" : "Sao chép địa chỉ ví"}
              onClick={() => void handleCopyAddress()}
              className="h-[56px] w-[44px] min-w-[44px]"
            >
              {copied ? (
                <IconCheck className="size-6" />
              ) : (
                <IconCopy className="size-6" />
              )}
            </Button>
          </div>

          <p className="w-full text-[14px] leading-[24px] text-muted">
            Đã cập nhật vừa xong · Sepolia
          </p>
        </>
      )}
    </div>
  );
}
