import { isError } from "ethers";

export type ErrorCode =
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
  | "INTERNAL_ERROR"
  | "PAYLOAD_TOO_LARGE"
  | "NOT_FOUND";

export interface ApiErrorBody {
  code: ErrorCode;
  message: string;
}

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ErrorCode;

  constructor(statusCode: number, code: ErrorCode, message: string) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

function isEntityTooLargeError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }
  const record = error as Record<string, unknown>;
  return record.type === "entity.too.large" || record.status === 413;
}

function isMalformedJsonError(error: unknown): boolean {
  return (
    error instanceof SyntaxError &&
    "status" in error &&
    error.status === 400
  );
}

/**
 * Chuẩn hóa mọi lỗi trong Backend về định dạng JSON thống nhất { code, message } bằng tiếng Việt.
 */
export function toHttpError(error: unknown): {
  statusCode: number;
  body: ApiErrorBody;
} {
  if (error instanceof AppError) {
    return {
      statusCode: error.statusCode,
      body: {
        code: error.code,
        message: error.message,
      },
    };
  }

  if (isEntityTooLargeError(error)) {
    return {
      statusCode: 413,
      body: {
        code: "PAYLOAD_TOO_LARGE",
        message: "Kích thước dữ liệu gửi lên vượt quá giới hạn 10kb.",
      },
    };
  }

  if (isMalformedJsonError(error)) {
    return {
      statusCode: 400,
      body: {
        code: "INTERNAL_ERROR",
        message: "Dữ liệu JSON gửi lên không đúng cú pháp.",
      },
    };
  }

  if (isError(error, "INSUFFICIENT_FUNDS")) {
    return {
      statusCode: 400,
      body: {
        code: "INSUFFICIENT_FUNDS",
        message:
          "Số dư ví không đủ để thanh toán số ETH muốn gửi và phí gas.",
      },
    };
  }

  if (isError(error, "INVALID_ARGUMENT")) {
    const lowerMsg = error.message.toLowerCase();
    if (
      lowerMsg.includes("invalid address") ||
      lowerMsg.includes("bad address checksum") ||
      lowerMsg.includes("bad icap checksum")
    ) {
      return {
        statusCode: 400,
        body: {
          code: "INVALID_ADDRESS",
          message: "Địa chỉ ví Ethereum không hợp lệ.",
        },
      };
    }

    return {
      statusCode: 400,
      body: {
        code: "INVALID_SIGNED_TX",
        message: `Dữ liệu giao dịch không hợp lệ: ${error.shortMessage || error.message}`,
      },
    };
  }

  if (
    isError(error, "NETWORK_ERROR") ||
    isError(error, "TIMEOUT") ||
    isError(error, "SERVER_ERROR")
  ) {
    return {
      statusCode: 503,
      body: {
        code: "RPC_UNAVAILABLE",
        message:
          "Không thể kết nối tới RPC node Sepolia. Vui lòng kiểm tra RPC_URL hoặc thử lại sau.",
      },
    };
  }

  if (error instanceof Error) {
    return {
      statusCode: 500,
      body: {
        code: "INTERNAL_ERROR",
        message: error.message || "Đã xảy ra lỗi hệ thống trên máy chủ.",
      },
    };
  }

  return {
    statusCode: 500,
    body: {
      code: "INTERNAL_ERROR",
      message: "Đã xảy ra lỗi không xác định trên máy chủ.",
    },
  };
}
