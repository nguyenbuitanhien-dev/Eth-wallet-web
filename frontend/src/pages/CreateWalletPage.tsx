import { type FormEvent, useState } from "react";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { ErrorMessage } from "../components/ErrorMessage";
import { SubHeader } from "../components/Header";
import { IconCheck, IconCopy } from "../components/Icons";
import { Input } from "../components/Input";
import {
  createEncryptedWallet,
  downloadKeystoreJson,
  formatShortAddress,
  type GeneratedKeystoreWallet,
} from "../lib/wallet";

export interface CreateWalletPageProps {
  onBackHome: () => void;
}

interface PasswordStrengthInfo {
  level: 0 | 1 | 2 | 3 | 4;
  label: string;
  barColorClass: string;
  textColorClass: string;
}

function evaluatePasswordStrength(password: string): PasswordStrengthInfo {
  if (!password) {
    return {
      level: 0,
      label: "Tối thiểu 8 ký tự",
      barColorClass: "bg-border",
      textColorClass: "text-muted",
    };
  }

  if (password.length < 8) {
    return {
      level: 1,
      label: "Mật khẩu yếu · Tối thiểu 8 ký tự",
      barColorClass: "bg-error",
      textColorClass: "text-error",
    };
  }

  let varietyScore = 0;
  if (/[a-z]/.test(password)) varietyScore += 1;
  if (/[A-Z]/.test(password)) varietyScore += 1;
  if (/\d/.test(password)) varietyScore += 1;
  if (/[^a-zA-Z0-9]/.test(password)) varietyScore += 1;

  if (password.length >= 12 && varietyScore >= 3) {
    return {
      level: 4,
      label: "Mật khẩu rất mạnh · Tối thiểu 8 ký tự",
      barColorClass: "bg-success",
      textColorClass: "text-success",
    };
  }

  if (varietyScore >= 2) {
    return {
      level: 3,
      label: "Mật khẩu mạnh · Tối thiểu 8 ký tự",
      barColorClass: "bg-success",
      textColorClass: "text-success",
    };
  }

  return {
    level: 2,
    label: "Mật khẩu trung bình · Tối thiểu 8 ký tự",
    barColorClass: "bg-cyan",
    textColorClass: "text-cyan",
  };
}

export function CreateWalletPage({ onBackHome }: CreateWalletPageProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [walletName, setWalletName] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [confirmPassword, setConfirmPassword] = useState<string>("");
  const [isEncrypting, setIsEncrypting] = useState<boolean>(false);
  const [encryptProgress, setEncryptProgress] = useState<number>(0);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdWallet, setCreatedWallet] =
    useState<GeneratedKeystoreWallet | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  const strength = evaluatePasswordStrength(password);
  const isPasswordMismatch =
    confirmPassword.length > 0 && password !== confirmPassword;
  const canSubmit =
    !isEncrypting &&
    password.length >= 8 &&
    confirmPassword.length > 0 &&
    !isPasswordMismatch;

  const clearSensitiveAndGoHome = (): void => {
    setPassword("");
    setConfirmPassword("");
    setCreatedWallet(null);
    setSubmitError(null);
    setEncryptProgress(0);
    onBackHome();
  };

  const handleBack = (): void => {
    if (isEncrypting) {
      return;
    }
    if (step === 2) {
      setCreatedWallet(null);
      setStep(1);
      return;
    }
    clearSensitiveAndGoHome();
  };

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>
  ): Promise<void> => {
    event.preventDefault();
    if (!canSubmit) {
      return;
    }

    setSubmitError(null);
    setIsEncrypting(true);
    setEncryptProgress(0);

    try {
      const displayName = walletName.trim() || "Ví của tôi";
      const result = await createEncryptedWallet(
        displayName,
        password,
        (percent) => setEncryptProgress(percent)
      );

      setCreatedWallet(result);
      setPassword("");
      setConfirmPassword("");
      setStep(2);
    } catch {
      setSubmitError("Không thể tạo và mã hóa ví trên trình duyệt. Vui lòng thử lại.");
    } finally {
      setIsEncrypting(false);
    }
  };

  const handleCopyAddress = async (): Promise<void> => {
    if (!createdWallet) {
      return;
    }
    try {
      await navigator.clipboard.writeText(createdWallet.address);
      setCopied(true);
      window.setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch {
      setSubmitError("Trình duyệt không cho phép sao chép tự động. Bạn có thể chọn và sao chép thủ công.");
    }
  };

  const handleDownloadKeystore = (): void => {
    if (!createdWallet) {
      return;
    }
    downloadKeystoreJson(createdWallet.filename, createdWallet.encryptedJson);
  };

  return (
    <div className="flex w-full flex-col items-start gap-8 md:gap-16">
      <SubHeader
        title="Tạo ví"
        onBack={handleBack}
        disabled={isEncrypting}
      />

      <div className="flex w-full items-start gap-8" aria-label="Tiến trình">
        <div className="h-[4px] flex-1 rounded-card bg-purple" />
        <div
          className={`h-[4px] flex-1 rounded-card ${
            step === 2 ? "bg-purple" : "bg-border"
          }`}
        />
      </div>

      <p className="w-full text-[14px] leading-[24px] text-muted">
        {step === 1 ? "Bước 1 / 2" : "Bước 2 / 2"}
      </p>

      {step === 1 && (
        <>
          <h2 className="w-full text-[24px] leading-[32px] font-semibold text-text">
            Bắt đầu với ví đầu tiên
          </h2>

          <Card className="p-16 md:p-24">
            <form
              onSubmit={(e) => void handleSubmit(e)}
              className="flex w-full flex-col items-start gap-8 md:gap-16"
            >
              <Input
                label="Tên ví"
                placeholder="Ví của tôi"
                value={walletName}
                onChange={(e) => setWalletName(e.target.value)}
                disabled={isEncrypting}
                autoComplete="off"
              />

              <Input
                label="Mật khẩu"
                type="password"
                placeholder="••••••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isEncrypting}
                autoComplete="new-password"
              />

              <div className="flex w-full flex-col items-start gap-4">
                <div className="flex w-full items-start gap-4">
                  {[1, 2, 3, 4].map((barIndex) => (
                    <div
                      key={barIndex}
                      className={`h-[4px] flex-1 ${
                        strength.level >= barIndex
                          ? strength.barColorClass
                          : "bg-border"
                      }`}
                    />
                  ))}
                </div>
                <p
                  className={`w-full text-[14px] leading-[24px] ${strength.textColorClass}`}
                >
                  {strength.label}
                </p>
              </div>

              <Input
                label="Nhập lại mật khẩu"
                type="password"
                placeholder="••••••••••••"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={isEncrypting}
                hasError={isPasswordMismatch}
                autoComplete="new-password"
              />

              {isPasswordMismatch && (
                <ErrorMessage variant="error" message="Mật khẩu không khớp" />
              )}

              {submitError && (
                <ErrorMessage variant="error" message={submitError} />
              )}

              {isEncrypting && (
                <ErrorMessage
                  variant="loading"
                  message={`Đang mã hóa ví keystore (${encryptProgress}%)... Vui lòng chờ vài giây.`}
                />
              )}

              <Button
                type="submit"
                variant="primary"
                fullWidth
                disabled={!canSubmit}
                isLoading={isEncrypting}
              >
                {isEncrypting
                  ? `Đang mã hóa (${encryptProgress}%)...`
                  : "Tạo ví"}
              </Button>
            </form>
          </Card>

          <p className="w-full text-[14px] leading-[24px] text-muted">
            Mật khẩu không được gửi lên máy chủ.
          </p>
        </>
      )}

      {step === 2 && createdWallet && (
        <Card className="gap-16 p-16 md:p-24">
          <div className="flex w-full flex-col items-center gap-16">
            <div className="flex items-center justify-center rounded-full bg-[#142b24] p-16">
              <IconCheck className="size-8" />
            </div>

            <h2 className="w-full text-center text-[24px] leading-[32px] font-semibold text-text">
              Ví đã sẵn sàng!
            </h2>

            <p className="w-full text-center text-[14px] leading-[24px] text-muted">
              Một khởi đầu mới trên Ethereum Sepolia.
            </p>
          </div>

          <div className="flex w-full items-center gap-8">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] leading-[24px] text-muted">
                {walletName.trim() || "Ví của tôi"}
              </p>
              <p
                className="font-mono text-[14px] leading-[24px] text-text"
                title={createdWallet.address}
              >
                {formatShortAddress(createdWallet.address)}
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

          <ErrorMessage
            variant="info"
            message="Lưu file keystore và mật khẩu ở nơi an toàn. Không chia sẻ cho bất kỳ ai."
          />

          {submitError && (
            <ErrorMessage variant="error" message={submitError} />
          )}

          <Button
            variant="primary"
            fullWidth
            onClick={handleDownloadKeystore}
          >
            Tải file keystore
          </Button>

          <Button
            variant="secondary"
            fullWidth
            onClick={clearSensitiveAndGoHome}
          >
            Về màn hình chính
          </Button>
        </Card>
      )}
    </div>
  );
}
