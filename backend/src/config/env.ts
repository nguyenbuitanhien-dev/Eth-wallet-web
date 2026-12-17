import dotenv from "dotenv";

dotenv.config({ quiet: true });

export interface BackendEnvConfig {
  port: number;
  rpcUrl: string;
  allowedOrigins: string[];
}

function parsePort(rawPort: string | undefined): number {
  const trimmed = rawPort?.trim();
  if (!trimmed) {
    return 3001;
  }

  const parsed = Number(trimmed);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
    throw new Error(
      "Biến môi trường PORT không hợp lệ (cần là số nguyên từ 1 đến 65535)."
    );
  }

  return parsed;
}

function parseRpcUrl(rawRpcUrl: string | undefined): string {
  const trimmed = rawRpcUrl?.trim();
  if (!trimmed) {
    throw new Error(
      "Thiếu biến môi trường bắt buộc RPC_URL trong file .env. Vui lòng tạo file .env từ .env.example và điền RPC URL mạng Sepolia."
    );
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(trimmed);
  } catch {
    throw new Error(
      "RPC_URL trong file .env không đúng định dạng URL (phải bắt đầu bằng https:// hoặc http://)."
    );
  }

  if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
    throw new Error("RPC_URL phải sử dụng giao thức http:// hoặc https://.");
  }

  return trimmed;
}

function parseAllowedOrigins(rawOrigins: string | undefined): string[] {
  const trimmed = rawOrigins?.trim();
  if (!trimmed) {
    throw new Error(
      "Thiếu biến môi trường bắt buộc ALLOWED_ORIGINS trong file .env (ví dụ: http://localhost:5173)."
    );
  }

  const origins = trimmed
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);

  if (origins.length === 0) {
    throw new Error("ALLOWED_ORIGINS không được để trống.");
  }

  return origins.map((origin) => {
    let parsed: URL;
    try {
      parsed = new URL(origin);
    } catch {
      throw new Error(`ALLOWED_ORIGINS chứa URL không hợp lệ: "${origin}".`);
    }

    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      throw new Error(
        `ALLOWED_ORIGINS chỉ chấp nhận http:// hoặc https://: "${origin}".`
      );
    }

    return parsed.origin;
  });
}

let cachedEnvConfig: BackendEnvConfig | null = null;

/**
 * Đọc và kiểm tra toàn bộ biến môi trường bắt buộc của Backend.
 */
export function loadEnvConfig(): BackendEnvConfig {
  const config: BackendEnvConfig = {
    port: parsePort(process.env.PORT),
    rpcUrl: parseRpcUrl(process.env.RPC_URL),
    allowedOrigins: parseAllowedOrigins(process.env.ALLOWED_ORIGINS),
  };

  cachedEnvConfig = config;
  return config;
}

/**
 * Lấy cấu hình môi trường đã nạp (hoặc nạp mới nếu chưa khởi tạo).
 */
export function getEnvConfig(): BackendEnvConfig {
  if (!cachedEnvConfig) {
    return loadEnvConfig();
  }
  return cachedEnvConfig;
}
