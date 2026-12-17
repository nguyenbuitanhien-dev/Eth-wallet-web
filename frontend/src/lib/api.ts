export type BackendErrorCode =
  | "INVALID_ADDRESS"
  | "INVALID_AMOUNT"
  | "SELF_TRANSFER"
  | "INSUFFICIENT_FUNDS"
  | "FORBIDDEN_SECRET_FIELD"
  | "INVALID_SIGNED_TX"
  | "WRONG_CHAIN"
  | "TX_NOT_FOUND"
  | "CORS_FORBIDDEN"
  | "RATE_LIMITED"
  | "RPC_UNAVAILABLE"
  | "INTERNAL_ERROR";

export type ApiErrorCode = BackendErrorCode | "NETWORK_ERROR" | "TIMEOUT";

export interface HealthResponse {
  status: "ok";
  chainId: string;
  blockNumber: number;
}

export interface BalanceResponse {
  address: string;
  balanceEth: string;
  balanceWei: string;
}

export interface FeesResponse {
  maxFeePerGas: string;
  maxPriorityFeePerGas: string;
  estimatedFeeEth: string;
}

export interface PrepareTxRequest {
  from: string;
  to: string;
  amountEth: string;
}

export interface PrepareTxResponse {
  nonce: number;
  gasLimit: string;
  maxFeePerGas: string;
  maxPriorityFeePerGas: string;
  chainId: string;
  to: string;
  valueWei: string;
  estimatedFeeEth: string;
  totalRequiredEth: string;
}

export interface SendTxRequest {
  signedTransaction: string;
}

export interface SendTxResponse {
  hash: string;
}

export type TxLifecycleStatus = "pending" | "confirmed" | "failed";

export interface TxStatusResponse {
  status: TxLifecycleStatus;
  blockNumber: number | null;
  gasUsed: string | null;
  explorerUrl: string;
}

interface RawBackendError {
  code: string;
  message?: string;
}

const REQUEST_TIMEOUT_MS = 15_000;

export const ERROR_MESSAGE_MAP: Record<ApiErrorCode, string> = {
  INVALID_ADDRESS:
    "Địa chỉ ví Ethereum không hợp lệ. Vui lòng kiểm tra lại định dạng 0x (42 ký tự).",
  INVALID_AMOUNT:
    "Số lượng ETH không hợp lệ. Vui lòng nhập số dương (tối đa 18 chữ số thập phân).",
  SELF_TRANSFER:
    "Không thể chuyển ETH cho chính địa chỉ ví gửi. Vui lòng chọn ví nhận khác.",
  INSUFFICIENT_FUNDS:
    "Số dư ví không đủ để thanh toán số ETH muốn gửi và phí gas ước tính.",
  FORBIDDEN_SECRET_FIELD:
    "Yêu cầu bị từ chối vì chứa dữ liệu nhạy cảm. Khóa ví chỉ được xử lý trên trình duyệt.",
  INVALID_SIGNED_TX:
    "Dữ liệu giao dịch đã ký hoặc mã hash không hợp lệ. Vui lòng thử ký lại.",
  WRONG_CHAIN:
    "Giao dịch không thuộc mạng Sepolia (Chain ID: 11155111). Vui lòng kiểm tra lại cấu hình mạng.",
  TX_NOT_FOUND:
    "Không tìm thấy giao dịch trên mạng Sepolia. Nếu vừa gửi, vui lòng chờ thêm vài giây.",
  CORS_FORBIDDEN:
    "Trình duyệt bị chặn bởi cấu hình CORS của máy chủ. Vui lòng kiểm tra ALLOWED_ORIGINS.",
  RATE_LIMITED:
    "Bạn thao tác quá nhanh nên tạm thời bị giới hạn tần suất. Vui lòng chờ ít phút rồi thử lại.",
  RPC_UNAVAILABLE:
    "Không thể kết nối tới mạng Sepolia qua RPC node. Vui lòng thử lại sau ít phút.",
  INTERNAL_ERROR:
    "Máy chủ đang gặp sự cố nội bộ. Vui lòng thử lại sau.",
  TIMEOUT:
    "Yêu cầu tới máy chủ bị quá thời gian chờ (15 giây). Máy chủ có thể đang khởi động, thử lại sau ít giây.",
  NETWORK_ERROR:
    "Không thể kết nối tới máy chủ backend (máy chủ có thể đang khởi động, thử lại sau ít giây).",
};

export type ConnectionStatus = "loading" | "connected" | "error";

export interface ConnectionUpdate {
  status: ConnectionStatus;
  chainId?: string;
  errorMessage?: string | null;
}

export type ConnectionStateListener = (update: ConnectionUpdate) => void;

const connectionListeners = new Set<ConnectionStateListener>();

export function registerConnectionListener(
  listener: ConnectionStateListener
): () => void {
  connectionListeners.add(listener);
  return () => {
    connectionListeners.delete(listener);
  };
}

function notifyConnection(update: ConnectionUpdate): void {
  for (const listener of connectionListeners) {
    listener(update);
  }
}

export class ApiError extends Error {
  public readonly code: ApiErrorCode;
  public readonly status?: number;

  constructor(code: ApiErrorCode, message?: string, status?: number) {
    super(message || ERROR_MESSAGE_MAP[code]);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
  }
}

function getApiBaseUrl(): string {
  const rawUrl = import.meta.env.VITE_API_URL?.trim();
  if (!rawUrl) {
    throw new ApiError(
      "INTERNAL_ERROR",
      "Thiếu cấu hình VITE_API_URL trong file .env của frontend."
    );
  }
  return rawUrl.replace(/\/+$/, "");
}

function isKnownBackendCode(code: string): code is BackendErrorCode {
  return code in ERROR_MESSAGE_MAP && code !== "NETWORK_ERROR" && code !== "TIMEOUT";
}

function mapBackendCodeToMessage(
  code: string,
  backendMessage?: string
): { mappedCode: ApiErrorCode; message: string } {
  if (isKnownBackendCode(code)) {
    const trimmedServerMsg = backendMessage?.trim();
    if (
      (code === "INSUFFICIENT_FUNDS" ||
        code === "INVALID_ADDRESS" ||
        code === "INVALID_AMOUNT") &&
      trimmedServerMsg
    ) {
      return { mappedCode: code, message: trimmedServerMsg };
    }
    return { mappedCode: code, message: ERROR_MESSAGE_MAP[code] };
  }

  return {
    mappedCode: "INTERNAL_ERROR",
    message: ERROR_MESSAGE_MAP.INTERNAL_ERROR,
  };
}

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === "AbortError") ||
    (error instanceof Error && error.name === "AbortError")
  );
}

async function requestJson<TResponse>(
  path: string,
  init?: RequestInit
): Promise<TResponse> {
  const baseUrl = getApiBaseUrl();
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => {
    controller.abort();
  }, REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${baseUrl}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
    });

    const rawText = await response.text();
    let parsedJson: unknown = null;

    if (rawText) {
      try {
        parsedJson = JSON.parse(rawText);
      } catch {
        parsedJson = null;
      }
    }

    if (!response.ok) {
      if (
        typeof parsedJson === "object" &&
        parsedJson !== null &&
        "code" in parsedJson &&
        typeof (parsedJson as RawBackendError).code === "string"
      ) {
        const errPayload = parsedJson as RawBackendError;
        const { mappedCode, message } = mapBackendCodeToMessage(
          errPayload.code,
          errPayload.message
        );
        if (mappedCode !== "RPC_UNAVAILABLE" && mappedCode !== "CORS_FORBIDDEN") {
          notifyConnection({ status: "connected", errorMessage: null });
        }
        throw new ApiError(mappedCode, message, response.status);
      }

      if (response.status === 429) {
        notifyConnection({ status: "connected", errorMessage: null });
        throw new ApiError("RATE_LIMITED", ERROR_MESSAGE_MAP.RATE_LIMITED, 429);
      }
      if (response.status === 403) {
        throw new ApiError("CORS_FORBIDDEN", ERROR_MESSAGE_MAP.CORS_FORBIDDEN, 403);
      }
      if (response.status === 503) {
        throw new ApiError("RPC_UNAVAILABLE", ERROR_MESSAGE_MAP.RPC_UNAVAILABLE, 503);
      }

      throw new ApiError(
        "INTERNAL_ERROR",
        ERROR_MESSAGE_MAP.INTERNAL_ERROR,
        response.status
      );
    }

    if (parsedJson === null) {
      throw new ApiError(
        "INTERNAL_ERROR",
        "Phản hồi từ máy chủ không đúng định dạng JSON."
      );
    }

    notifyConnection({ status: "connected", errorMessage: null });
    return parsedJson as TResponse;
  } catch (error: unknown) {
    if (error instanceof ApiError) {
      throw error;
    }

    if (isAbortError(error)) {
      notifyConnection({
        status: "error",
        errorMessage: ERROR_MESSAGE_MAP.TIMEOUT,
      });
      throw new ApiError("TIMEOUT", ERROR_MESSAGE_MAP.TIMEOUT);
    }

    notifyConnection({
      status: "error",
      errorMessage: ERROR_MESSAGE_MAP.NETWORK_ERROR,
    });
    throw new ApiError("NETWORK_ERROR", ERROR_MESSAGE_MAP.NETWORK_ERROR);
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export function getReadableApiErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.message;
  }
  return ERROR_MESSAGE_MAP.INTERNAL_ERROR;
}

export async function health(): Promise<HealthResponse> {
  try {
    const result = await requestJson<HealthResponse>("/api/health", {
      method: "GET",
    });
    notifyConnection({
      status: "connected",
      chainId: result.chainId,
      errorMessage: null,
    });
    return result;
  } catch (error: unknown) {
    notifyConnection({
      status: "error",
      errorMessage: getReadableApiErrorMessage(error),
    });
    throw error;
  }
}

export async function getBalance(address: string): Promise<BalanceResponse> {
  return requestJson<BalanceResponse>(
    `/api/balance/${encodeURIComponent(address.trim())}`,
    { method: "GET" }
  );
}

export async function getFees(): Promise<FeesResponse> {
  return requestJson<FeesResponse>("/api/fees", { method: "GET" });
}

export async function prepareTx(
  payload: PrepareTxRequest
): Promise<PrepareTxResponse> {
  return requestJson<PrepareTxResponse>("/api/tx/prepare", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function sendTx(
  payload: SendTxRequest
): Promise<SendTxResponse> {
  return requestJson<SendTxResponse>("/api/tx/send", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getTxStatus(hash: string): Promise<TxStatusResponse> {
  return requestJson<TxStatusResponse>(
    `/api/tx/${encodeURIComponent(hash.trim())}`,
    { method: "GET" }
  );
}
