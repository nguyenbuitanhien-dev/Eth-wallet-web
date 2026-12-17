import { formatEther } from "ethers";
import { type ChangeEvent, type FormEvent, useEffect, useRef, useState } from "react";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { ErrorMessage } from "../components/ErrorMessage";
import { SubHeader } from "../components/Header";
import { IconAlert, IconCheck, IconCopy, IconLoader, IconSend } from "../components/Icons";
import { Input } from "../components/Input";
import {
  ApiError,
  getBalance,
  getFees,
  getReadableApiErrorMessage,
  getTxStatus,
  prepareTx,
  type PrepareTxResponse,
  sendTx,
  type TxStatusResponse,
} from "../lib/api";
import {
  ensureNotSelfTransfer,
  parseStrictPositiveEthAmount,
  validateAndChecksumAddress,
} from "../lib/validation";
import {
  type BrowserWalletSigner,
  formatShortAddress,
  parseKeystoreFile,
  type ParsedKeystorePreview,
  signEip1559Transaction,
  unlockKeystoreWallet,
} from "../lib/wallet";

export interface TransferEthPageProps {
  onBackHome: () => void;
}

type TransferStage = "unlock" | "recipient" | "confirm" | "processing" | "done";

const STANDARD_TRANSFER_GAS_LIMIT = 21_000n;
const SEPOLIA_CHAIN_ID_STR = "11155111";
const TX_POLL_INTERVAL_MS = 3_000;
const TX_POLL_MAX_DURATION_MS = 180_000;
const SEPOLIA_EXPLORER_TX_BASE = "https://sepolia.etherscan.io/tx/";

function formatDisplayWalletName(filename: string): string {
  const base = filename.replace(/\.json$/i, "");
  return base.length > 22 ? `${base.slice(0, 18)}...` : base;
}

export function TransferEthPage({ onBackHome }: TransferEthPageProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const isPreparingRef = useRef<boolean>(false);
  const isSubmittingTxRef = useRef<boolean>(false);

  const [stage, setStage] = useState<TransferStage>("unlock");

  // Bước 1: Mở khóa ví
  const [keystorePreview, setKeystorePreview] =
    useState<ParsedKeystorePreview | null>(null);
  const [senderBalanceEth, setSenderBalanceEth] = useState<string>("0.0");
  const [senderBalanceWei, setSenderBalanceWei] = useState<string>("0");
  const [isLoadingBalance, setIsLoadingBalance] = useState<boolean>(false);
  const [password, setPassword] = useState<string>("");
  const [isUnlocking, setIsUnlocking] = useState<boolean>(false);
  const [unlockProgress, setUnlockProgress] = useState<number>(0);
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [unlockedSigner, setUnlockedSigner] =
    useState<BrowserWalletSigner | null>(null);

  // Bước 2: Người nhận & Số ETH
  const [recipientInput, setRecipientInput] = useState<string>("");
  const [amountInput, setAmountInput] = useState<string>("");
  const [recipientError, setRecipientError] = useState<string | null>(null);
  const [amountError, setAmountError] = useState<string | null>(null);
  const [prepareServerError, setPrepareServerError] = useState<string | null>(
    null
  );
  const [isCalculatingMax, setIsCalculatingMax] = useState<boolean>(false);
  const [isPreparing, setIsPreparing] = useState<boolean>(false);

  // Bước 3 & Trạng thái gửi
  const [preparedTx, setPreparedTx] = useState<PrepareTxResponse | null>(null);
  const [preparedAmountEth, setPreparedAmountEth] = useState<string>("0");
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [isSigningOrSending, setIsSigningOrSending] = useState<boolean>(false);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [txStatus, setTxStatus] = useState<TxStatusResponse | null>(null);
  const [pollingError, setPollingError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<"from" | "to" | "hash" | null>(
    null
  );

  const clearPollTimer = (): void => {
    if (pollTimerRef.current !== null) {
      window.clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearPollTimer();
    };
  }, []);

  const clearAllSensitiveAndGoHome = (): void => {
    clearPollTimer();
    isPreparingRef.current = false;
    isSubmittingTxRef.current = false;
    setPassword("");
    setKeystorePreview(null);
    setUnlockedSigner(null);
    setPreparedTx(null);
    setTxHash(null);
    setTxStatus(null);
    setPollingError(null);
    setPrepareServerError(null);
    onBackHome();
  };

  const handleBack = (): void => {
    if (
      isUnlocking ||
      isPreparing ||
      isSigningOrSending ||
      (stage === "processing" && !pollingError)
    ) {
      return;
    }

    if (stage === "confirm") {
      setConfirmError(null);
      setStage("recipient");
      return;
    }

    if (stage === "recipient") {
      setUnlockedSigner(null);
      setPreparedTx(null);
      setRecipientError(null);
      setAmountError(null);
      setPrepareServerError(null);
      setStage("unlock");
      return;
    }

    clearAllSensitiveAndGoHome();
  };

  const handleFileChange = async (
    event: ChangeEvent<HTMLInputElement>
  ): Promise<void> => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }

    setUnlockError(null);
    setUnlockedSigner(null);

    try {
      const preview = await parseKeystoreFile(file);
      setKeystorePreview(preview);
      setIsLoadingBalance(true);
      const balance = await getBalance(preview.address);
      setSenderBalanceEth(balance.balanceEth);
      setSenderBalanceWei(balance.balanceWei);
    } catch (error: unknown) {
      setKeystorePreview(null);
      setSenderBalanceEth("0.0");
      setSenderBalanceWei("0");
      setUnlockError(
        error instanceof Error
          ? error.message
          : "Không thể đọc file keystore đã chọn."
      );
    } finally {
      setIsLoadingBalance(false);
    }
  };

  const handleUnlockSubmit = async (
    event: FormEvent<HTMLFormElement>
  ): Promise<void> => {
    event.preventDefault();
    if (!keystorePreview || !password || isUnlocking) {
      return;
    }

    setUnlockError(null);
    setIsUnlocking(true);
    setUnlockProgress(0);

    try {
      const signer = await unlockKeystoreWallet(
        keystorePreview.rawJson,
        keystorePreview.address,
        password,
        (percent) => setUnlockProgress(percent)
      );

      setUnlockedSigner(signer);
      setPassword("");
      setStage("recipient");
    } catch (error: unknown) {
      setUnlockError(
        error instanceof Error ? error.message : "Sai mật khẩu"
      );
    } finally {
      setIsUnlocking(false);
    }
  };

  const validateRecipientInput = (rawValue: string): string | null => {
    if (!unlockedSigner) {
      return null;
    }

    try {
      const checked = validateAndChecksumAddress(rawValue, "ví nhận");
      ensureNotSelfTransfer(unlockedSigner.address, checked);
      return checked;
    } catch (error: unknown) {
      setRecipientError(
        error instanceof Error ? error.message : "Địa chỉ ví không hợp lệ"
      );
      return null;
    }
  };

  const handleMaxAmount = async (): Promise<void> => {
    if (!unlockedSigner || isCalculatingMax || isPreparing) {
      return;
    }

    setAmountError(null);
    setPrepareServerError(null);
    setIsCalculatingMax(true);

    try {
      const [latestBalance, fees] = await Promise.all([
        getBalance(unlockedSigner.address),
        getFees(),
      ]);
      setSenderBalanceEth(latestBalance.balanceEth);
      setSenderBalanceWei(latestBalance.balanceWei);

      const balanceWei = BigInt(latestBalance.balanceWei);
      const estimatedFeeWei =
        STANDARD_TRANSFER_GAS_LIMIT * BigInt(fees.maxFeePerGas);
      const maxWei =
        balanceWei > estimatedFeeWei ? balanceWei - estimatedFeeWei : 0n;

      setAmountInput(formatEther(maxWei));
      if (maxWei === 0n) {
        setAmountError("Số dư không đủ để trả phí gas ước tính.");
      }
    } catch (error: unknown) {
      setPrepareServerError(getReadableApiErrorMessage(error));
    } finally {
      setIsCalculatingMax(false);
    }
  };

  const handlePrepareSubmit = async (
    event: FormEvent<HTMLFormElement>
  ): Promise<void> => {
    event.preventDefault();
    if (!unlockedSigner || isPreparing || isPreparingRef.current) {
      return;
    }

    setRecipientError(null);
    setAmountError(null);
    setPrepareServerError(null);

    const checkedRecipient = validateRecipientInput(recipientInput);
    if (!checkedRecipient) {
      return;
    }

    let amountWei: bigint;
    try {
      amountWei = parseStrictPositiveEthAmount(amountInput);
    } catch (error: unknown) {
      setAmountError(
        error instanceof Error ? error.message : "Số lượng ETH không hợp lệ."
      );
      return;
    }

    const balanceWei = BigInt(senderBalanceWei);
    if (amountWei > balanceWei) {
      setAmountError("Số dư ví không đủ để thực hiện giao dịch này.");
      return;
    }

    isPreparingRef.current = true;
    setIsPreparing(true);
    try {
      const normalizedAmount = amountInput.trim();
      const prepared = await prepareTx({
        from: unlockedSigner.address,
        to: checkedRecipient,
        amountEth: normalizedAmount,
      });

      setRecipientInput(prepared.to);
      setPreparedAmountEth(normalizedAmount);
      setPreparedTx(prepared);
      setConfirmError(null);
      setStage("confirm");
    } catch (error: unknown) {
      const message = getReadableApiErrorMessage(error);
      if (error instanceof ApiError) {
        if (error.code === "INVALID_ADDRESS" || error.code === "SELF_TRANSFER") {
          setRecipientError(message);
        } else if (
          error.code === "INSUFFICIENT_FUNDS" ||
          error.code === "INVALID_AMOUNT"
        ) {
          setAmountError(message);
        } else {
          setPrepareServerError(message);
        }
      } else {
        setPrepareServerError(message);
      }
    } finally {
      isPreparingRef.current = false;
      setIsPreparing(false);
    }
  };

  const startStatusPolling = (hash: string): void => {
    clearPollTimer();
    setPollingError(null);
    const startedAt = Date.now();

    const checkOnce = async (): Promise<void> => {
      try {
        const result = await getTxStatus(hash);
        setPollingError(null);
        setTxStatus(result);

        if (result.status === "confirmed" || result.status === "failed") {
          setStage("done");
          return;
        }

        if (Date.now() - startedAt >= TX_POLL_MAX_DURATION_MS) {
          setStage("done");
          return;
        }

        pollTimerRef.current = window.setTimeout(() => {
          void checkOnce();
        }, TX_POLL_INTERVAL_MS);
      } catch (error: unknown) {
        if (error instanceof ApiError && error.code === "TX_NOT_FOUND") {
          if (Date.now() - startedAt >= TX_POLL_MAX_DURATION_MS) {
            setTxStatus({
              status: "pending",
              blockNumber: null,
              gasUsed: null,
              explorerUrl: `${SEPOLIA_EXPLORER_TX_BASE}${hash}`,
            });
            setStage("done");
            return;
          }

          pollTimerRef.current = window.setTimeout(() => {
            void checkOnce();
          }, TX_POLL_INTERVAL_MS);
          return;
        }

        setPollingError(getReadableApiErrorMessage(error));
      }
    };

    pollTimerRef.current = window.setTimeout(() => {
      void checkOnce();
    }, TX_POLL_INTERVAL_MS);
  };

  const handleConfirmAndSign = async (): Promise<void> => {
    if (
      !unlockedSigner ||
      !preparedTx ||
      isSigningOrSending ||
      isSubmittingTxRef.current
    ) {
      return;
    }

    isSubmittingTxRef.current = true;
    setConfirmError(null);
    setIsSigningOrSending(true);

    try {
      if (String(preparedTx.chainId) !== SEPOLIA_CHAIN_ID_STR) {
        throw new Error(
          "Dữ liệu giao dịch không thuộc mạng Sepolia (Chain ID: 11155111). Đã hủy ký giao dịch."
        );
      }

      const expectedTo = validateAndChecksumAddress(recipientInput, "ví nhận");
      const preparedTo = validateAndChecksumAddress(preparedTx.to, "ví nhận");
      if (preparedTo !== expectedTo) {
        throw new Error(
          "Địa chỉ ví nhận từ máy chủ không khớp với địa chỉ bạn đã nhập. Đã hủy ký giao dịch."
        );
      }

      const expectedValueWei = parseStrictPositiveEthAmount(preparedAmountEth);
      if (
        preparedAmountEth !== amountInput.trim() ||
        BigInt(preparedTx.valueWei) !== expectedValueWei
      ) {
        throw new Error(
          "Số lượng ETH từ máy chủ không khớp với số tiền bạn đã nhập. Đã hủy ký giao dịch."
        );
      }

      const signedHex = await signEip1559Transaction(unlockedSigner, {
        to: preparedTx.to,
        valueWei: preparedTx.valueWei,
        nonce: preparedTx.nonce,
        gasLimit: preparedTx.gasLimit,
        maxFeePerGas: preparedTx.maxFeePerGas,
        maxPriorityFeePerGas: preparedTx.maxPriorityFeePerGas,
        chainId: preparedTx.chainId,
      });

      const sendResult = await sendTx({ signedTransaction: signedHex });
      setTxHash(sendResult.hash);
      setTxStatus(null);
      setPollingError(null);
      setStage("processing");
      startStatusPolling(sendResult.hash);
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        setConfirmError(error.message);
      } else if (error instanceof Error) {
        setConfirmError(error.message);
      } else {
        setConfirmError("Không thể ký hoặc gửi giao dịch. Vui lòng thử lại.");
      }
    } finally {
      isSubmittingTxRef.current = false;
      setIsSigningOrSending(false);
    }
  };

  const handleCopyValue = async (
    value: string,
    key: "from" | "to" | "hash"
  ): Promise<void> => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 2000);
    } catch {
      setConfirmError("Trình duyệt không cho phép sao chép tự động.");
    }
  };

  const stepNumber =
    stage === "unlock" ? 1 : stage === "recipient" ? 2 : 3;
  const showStepper =
    stage === "unlock" || stage === "recipient" || stage === "confirm";

  return (
    <div className="flex w-full flex-col items-start gap-8 md:gap-16">
      <SubHeader
        title="Chuyển ETH"
        onBack={handleBack}
        disabled={
          isUnlocking ||
          isPreparing ||
          isSigningOrSending ||
          (stage === "processing" && !pollingError)
        }
      />

      {showStepper && (
        <>
          <div className="flex w-full items-start gap-8" aria-label="Tiến trình">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className={`h-[4px] flex-1 rounded-card ${
                  stepNumber >= idx ? "bg-purple" : "bg-border"
                }`}
              />
            ))}
          </div>
          <p className="w-full text-[14px] leading-[24px] text-muted">
            Bước {stepNumber} / 3
          </p>
        </>
      )}

      {stage === "unlock" && (
        <>
          <h2 className="w-full text-[24px] leading-[32px] font-semibold text-text">
            Chọn ví gửi
          </h2>

          <Card className="p-16 md:p-24">
            <form
              onSubmit={(e) => void handleUnlockSubmit(e)}
              className="flex w-full flex-col items-start gap-16"
            >
              <div className="flex w-full flex-col items-start gap-8">
                <label className="w-full text-[14px] leading-[24px] font-medium text-text">
                  Ví gửi
                </label>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={(e) => void handleFileChange(e)}
                  className="hidden"
                />

                <button
                  type="button"
                  disabled={isUnlocking}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex min-h-[56px] w-full cursor-pointer items-center justify-between gap-8 rounded-card border border-border bg-bg p-16 text-left text-[16px] leading-[24px] transition-colors hover:border-purple focus:border-purple focus:outline-none disabled:cursor-not-allowed disabled:opacity-42"
                >
                  <span
                    className={`truncate ${
                      keystorePreview ? "text-text" : "text-muted"
                    }`}
                  >
                    {keystorePreview
                      ? `${formatDisplayWalletName(keystorePreview.filename)} · ${formatShortAddress(keystorePreview.address)}`
                      : "Chọn file keystore JSON (.json)"}
                  </span>
                </button>
              </div>

              <div className="flex w-full items-center justify-between text-[14px] leading-[24px]">
                <span className="text-muted">Khả dụng</span>
                <span className="font-medium text-text">
                  {isLoadingBalance
                    ? "Đang tải..."
                    : `${senderBalanceEth} ETH`}
                </span>
              </div>

              <Input
                label="Mật khẩu ví"
                type="password"
                placeholder="••••••••••••"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (unlockError) {
                    setUnlockError(null);
                  }
                }}
                disabled={isUnlocking}
                hasError={Boolean(unlockError)}
                autoComplete="current-password"
              />

              {unlockError && (
                <ErrorMessage variant="error" message={unlockError} />
              )}

              {isUnlocking && (
                <ErrorMessage
                  variant="loading"
                  message={`Đang giải mã keystore (${unlockProgress}%)...`}
                />
              )}

              <Button
                type="submit"
                variant="primary"
                fullWidth
                isLoading={isUnlocking}
                disabled={
                  !keystorePreview ||
                  !password ||
                  isLoadingBalance ||
                  isUnlocking
                }
              >
                {isUnlocking
                  ? `Đang mở khóa (${unlockProgress}%)...`
                  : "Mở khóa & tiếp tục"}
              </Button>
            </form>
          </Card>

          <ErrorMessage
            variant="info"
            message="Mật khẩu chỉ dùng để ký giao dịch trên thiết bị."
          />
        </>
      )}

      {stage === "recipient" && keystorePreview && (
        <>
          <h2 className="w-full text-[24px] leading-[32px] font-semibold text-text">
            Bạn muốn gửi đến đâu?
          </h2>

          <Card className="p-16 md:p-24">
            <form
              onSubmit={(e) => void handlePrepareSubmit(e)}
              className="flex w-full flex-col items-start gap-16"
            >
              <div className="flex w-full items-center justify-between gap-8 text-[14px] leading-[24px]">
                <span className="text-muted">Ví gửi</span>
                <span className="truncate font-medium text-text">
                  {formatDisplayWalletName(keystorePreview.filename)}
                </span>
              </div>

              <Input
                label="Địa chỉ nhận"
                placeholder="0x78ef...23ab"
                mono
                value={recipientInput}
                onChange={(e) => {
                  setRecipientInput(e.target.value);
                  if (recipientError) {
                    setRecipientError(null);
                  }
                  if (prepareServerError) {
                    setPrepareServerError(null);
                  }
                }}
                disabled={isPreparing}
                hasError={Boolean(recipientError)}
                autoComplete="off"
              />

              {recipientError && (
                <ErrorMessage variant="error" message={recipientError} />
              )}

              <div className="flex w-full flex-col items-start gap-8">
                <label
                  htmlFor="transfer-amount-input"
                  className="w-full text-[14px] leading-[24px] font-medium text-text"
                >
                  Số ETH
                </label>

                <div className="flex w-full items-stretch gap-8">
                  <div
                    className={[
                      "flex min-h-[56px] min-w-0 flex-1 items-center rounded-card border bg-bg p-16 transition-colors",
                      amountError
                        ? "border-error"
                        : "border-border hover:border-purple focus-within:border-purple",
                    ].join(" ")}
                  >
                    <input
                      id="transfer-amount-input"
                      type="text"
                      inputMode="decimal"
                      placeholder="0.0500"
                      value={amountInput}
                      onChange={(e) => {
                        setAmountInput(e.target.value);
                        if (amountError) {
                          setAmountError(null);
                        }
                        if (prepareServerError) {
                          setPrepareServerError(null);
                        }
                      }}
                      disabled={isPreparing}
                      className="min-w-0 flex-1 bg-transparent font-sans text-[16px] leading-[24px] text-text placeholder:text-muted focus:outline-none"
                    />
                  </div>

                  <Button
                    variant="secondary"
                    onClick={() => void handleMaxAmount()}
                    disabled={isPreparing || isCalculatingMax}
                    isLoading={isCalculatingMax}
                    className="shrink-0 px-16"
                  >
                    Tối đa
                  </Button>
                </div>

                <p className="w-full text-[14px] leading-[24px] text-muted">
                  Khả dụng: {senderBalanceEth} ETH
                </p>
              </div>

              {amountError && (
                <ErrorMessage variant="error" message={amountError} />
              )}

              {prepareServerError && (
                <ErrorMessage variant="error" message={prepareServerError} />
              )}

              <Button
                type="submit"
                variant="primary"
                fullWidth
                isLoading={isPreparing}
                disabled={
                  !recipientInput.trim() ||
                  !amountInput.trim() ||
                  Boolean(recipientError) ||
                  Boolean(amountError) ||
                  isPreparing
                }
              >
                {isPreparing ? "Đang kiểm tra..." : "Xem lại giao dịch"}
              </Button>
            </form>
          </Card>

          <p className="w-full text-[14px] leading-[24px] text-muted">
            Chỉ gửi ETH đến địa chỉ trên mạng Sepolia.
          </p>
        </>
      )}

      {stage === "confirm" && unlockedSigner && preparedTx && (
        <>
          <h2 className="w-full text-[24px] leading-[32px] font-semibold text-text">
            Kiểm tra trước khi gửi
          </h2>

          <Card className="gap-16 p-16 md:p-24">
            <div className="flex w-full flex-col gap-16 md:flex-row md:items-center md:justify-between">
              <div className="flex items-center justify-between gap-8 md:flex-1">
                <div className="min-w-0">
                  <p className="text-[14px] leading-[24px] text-muted">
                    Ví gửi
                  </p>
                  <p
                    className="font-mono text-[14px] leading-[24px] text-text"
                    title={unlockedSigner.address}
                  >
                    {formatShortAddress(unlockedSigner.address)}
                  </p>
                </div>
                <Button
                  variant="icon"
                  aria-label="Sao chép địa chỉ ví gửi"
                  onClick={() =>
                    void handleCopyValue(unlockedSigner.address, "from")
                  }
                  className="h-[56px] w-[44px] min-w-[44px]"
                >
                  {copiedKey === "from" ? (
                    <IconCheck className="size-6" />
                  ) : (
                    <IconCopy className="size-6" />
                  )}
                </Button>
              </div>

              <div className="flex items-center justify-start md:justify-center">
                <IconSend className="size-6" />
              </div>

              <div className="flex items-center justify-between gap-8 md:flex-1">
                <div className="min-w-0">
                  <p className="text-[14px] leading-[24px] text-muted">
                    Ví nhận
                  </p>
                  <p
                    className="font-mono text-[14px] leading-[24px] text-text"
                    title={preparedTx.to}
                  >
                    {formatShortAddress(preparedTx.to)}
                  </p>
                </div>
                <Button
                  variant="icon"
                  aria-label="Sao chép địa chỉ ví nhận"
                  onClick={() => void handleCopyValue(preparedTx.to, "to")}
                  className="h-[56px] w-[44px] min-w-[44px]"
                >
                  {copiedKey === "to" ? (
                    <IconCheck className="size-6" />
                  ) : (
                    <IconCopy className="size-6" />
                  )}
                </Button>
              </div>
            </div>

            <div className="flex w-full flex-col gap-8 text-[14px] leading-[24px]">
              <div className="flex w-full items-center justify-between gap-8">
                <span className="text-muted">Số lượng</span>
                <span className="font-medium text-text">
                  {preparedAmountEth} ETH
                </span>
              </div>

              <div className="flex w-full items-center justify-between gap-8">
                <span className="text-muted">Phí gas ước tính</span>
                <span className="font-medium text-text">
                  {preparedTx.estimatedFeeEth} ETH
                </span>
              </div>

              <div className="flex w-full items-center justify-between gap-8">
                <span className="text-muted">Tổng thanh toán</span>
                <span className="text-[18px] leading-[28px] font-semibold text-cyan">
                  {preparedTx.totalRequiredEth} ETH
                </span>
              </div>
            </div>

            <ErrorMessage
              variant="info"
              message="Giao dịch blockchain không thể hoàn tác. Hãy kiểm tra kỹ địa chỉ nhận."
            />

            {confirmError && (
              <ErrorMessage variant="error" message={confirmError} />
            )}

            <Button
              variant="primary"
              fullWidth
              isLoading={isSigningOrSending}
              onClick={() => void handleConfirmAndSign()}
            >
              {isSigningOrSending ? "Đang ký & gửi..." : "Xác nhận chuyển ETH"}
            </Button>

            <Button
              variant="secondary"
              fullWidth
              disabled={isSigningOrSending}
              onClick={() => {
                setConfirmError(null);
                setStage("recipient");
              }}
            >
              Chỉnh sửa
            </Button>
          </Card>
        </>
      )}

      {stage === "processing" && preparedTx && (
        <>
          <Card className="gap-16 p-16 md:p-24">
            <div className="flex w-full flex-col items-center gap-16">
              <div className="flex size-[64px] items-center justify-center rounded-full bg-raised">
                <IconLoader className="size-[32px]" />
              </div>

              <h2 className="w-full text-center text-[24px] leading-[32px] font-semibold text-text">
                Đang gửi giao dịch...
              </h2>

              <p className="w-full text-center text-[14px] leading-[24px] text-muted">
                Đang chờ xác nhận trên mạng Sepolia.
              </p>
            </div>

            <p className="w-full text-[36px] leading-[48px] font-semibold text-text">
              {preparedAmountEth} ETH
            </p>

            <div className="flex w-full items-center justify-between gap-8">
              <div className="min-w-0 flex-1">
                <p className="text-[14px] leading-[24px] text-muted">Đến ví</p>
                <p
                  className="font-mono text-[14px] leading-[24px] text-text"
                  title={preparedTx.to}
                >
                  {formatShortAddress(preparedTx.to)}
                </p>
              </div>
              <Button
                variant="icon"
                aria-label="Sao chép địa chỉ ví nhận"
                onClick={() => void handleCopyValue(preparedTx.to, "to")}
                className="h-[56px] w-[44px] min-w-[44px]"
              >
                {copiedKey === "to" ? (
                  <IconCheck className="size-6" />
                ) : (
                  <IconCopy className="size-6" />
                )}
              </Button>
            </div>

            {pollingError ? (
              <>
                <ErrorMessage variant="error" message={pollingError} />

                {txHash && (
                  <a
                    href={`${SEPOLIA_EXPLORER_TX_BASE}${txHash}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[56px] w-full items-center justify-center rounded-card border border-border bg-raised p-16 text-[16px] leading-[24px] font-semibold text-text transition-colors hover:border-purple"
                  >
                    Xem trên Etherscan
                  </a>
                )}

                <Button
                  variant="primary"
                  fullWidth
                  onClick={() => {
                    if (txHash) {
                      startStatusPolling(txHash);
                    }
                  }}
                >
                  Thử kiểm tra lại
                </Button>

                <Button
                  variant="secondary"
                  fullWidth
                  onClick={clearAllSensitiveAndGoHome}
                >
                  Về màn hình chính
                </Button>
              </>
            ) : (
              <Button variant="primary" fullWidth isLoading disabled>
                Đang xử lý...
              </Button>
            )}
          </Card>

          <p className="w-full text-[14px] leading-[24px] text-muted">
            Vui lòng không đóng trang. Thường chỉ mất vài giây.
          </p>
        </>
      )}

      {stage === "done" && txHash && txStatus && (
        <Card className="gap-16 p-16 md:p-24">
          <div className="flex w-full flex-col items-center gap-16">
            <div
              className={`flex size-[64px] items-center justify-center rounded-full ${
                txStatus.status === "failed"
                  ? "bg-danger-bg"
                  : txStatus.status === "pending"
                    ? "bg-raised"
                    : "bg-[#142b24]"
              }`}
            >
              {txStatus.status === "confirmed" ? (
                <IconCheck className="size-[32px]" />
              ) : (
                <IconAlert className="size-[32px]" />
              )}
            </div>

            <h2 className="w-full text-center text-[24px] leading-[32px] font-semibold text-text">
              {txStatus.status === "failed"
                ? "Giao dịch thất bại"
                : txStatus.status === "pending"
                  ? "Giao dịch vẫn đang chờ xác nhận"
                  : "Chuyển ETH thành công"}
            </h2>

            <p className="w-full text-center text-[14px] leading-[24px] text-muted">
              {txStatus.status === "failed"
                ? "Giao dịch đã được ghi nhận nhưng thực thi không thành công."
                : txStatus.status === "pending"
                  ? "Mạng Sepolia đang xử lý lâu hơn dự kiến. Bạn có thể theo dõi trạng thái trực tiếp trên Etherscan."
                  : "Giao dịch đã được xác nhận trên Sepolia."}
            </p>
          </div>

          <div className="flex w-full items-center justify-between gap-8 text-[14px] leading-[24px]">
            <span className="text-muted">Đã gửi</span>
            <span className="text-[18px] leading-[28px] font-semibold text-cyan">
              {preparedAmountEth} ETH
            </span>
          </div>

          <div className="flex w-full items-center justify-between gap-8">
            <div className="min-w-0 flex-1">
              <p className="text-[14px] leading-[24px] text-muted">
                Mã giao dịch
              </p>
              <p
                className="font-mono text-[14px] leading-[24px] text-text"
                title={txHash}
              >
                {formatShortAddress(txHash)}
              </p>
            </div>
            <Button
              variant="icon"
              aria-label="Sao chép mã giao dịch"
              onClick={() => void handleCopyValue(txHash, "hash")}
              className="h-[56px] w-[44px] min-w-[44px]"
            >
              {copiedKey === "hash" ? (
                <IconCheck className="size-6" />
              ) : (
                <IconCopy className="size-6" />
              )}
            </Button>
          </div>

          <div className="flex w-full items-center justify-between gap-8 text-[14px] leading-[24px]">
            <span className="text-muted">Số block</span>
            <span className="font-medium text-text">
              {txStatus.blockNumber !== null
                ? txStatus.blockNumber.toLocaleString("en-US")
                : txStatus.status === "pending"
                  ? "Đang chờ..."
                  : "—"}
            </span>
          </div>

          <a
            href={txStatus.explorerUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[56px] w-full items-center justify-center rounded-card bg-purple p-16 text-[16px] leading-[24px] font-semibold text-text transition-all duration-150 hover:bg-hover active:scale-[0.97]"
          >
            Xem trên Etherscan
          </a>

          <Button
            variant="secondary"
            fullWidth
            onClick={clearAllSensitiveAndGoHome}
          >
            Về màn hình chính
          </Button>
        </Card>
      )}
    </div>
  );
}
