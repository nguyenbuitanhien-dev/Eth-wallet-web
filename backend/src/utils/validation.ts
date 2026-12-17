import { getAddress, isAddress, parseEther } from "ethers";
import { AppError } from "./errors.js";

const FORBIDDEN_SECRET_FIELDS = [
  "privateKey",
  "private_key",
  "mnemonic",
  "password",
  "keystore",
] as const;

/**
 * Từ chối mọi request chứa trường bí mật (không lặp lại giá trị bí mật trong thông báo lỗi).
 */
export function assertNoSensitiveFields(body: unknown): void {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return;
  }

  const record = body as Record<string, unknown>;
  for (const field of FORBIDDEN_SECRET_FIELDS) {
    if (field in record && record[field] !== undefined) {
      throw new AppError(
        400,
        "FORBIDDEN_SECRET_FIELD",
        `Backend tuyệt đối không tiếp nhận trường bí mật (${field}). Vui lòng chỉ tạo ví, giải mã và ký giao dịch trên trình duyệt.`
      );
    }
  }
}

/**
 * Chuẩn hóa chuỗi địa chỉ (trim và tự thêm tiền tố 0x nếu đủ 40 ký tự hex).
 */
export function normalizeAddressInput(input: string): string {
  const trimmed = input.trim();
  if (/^[0-9a-fA-F]{40}$/.test(trimmed)) {
    return `0x${trimmed}`;
  }
  return trimmed;
}

/**
 * Kiểm tra và chuẩn hóa địa chỉ ví Ethereum theo checksum EIP-55.
 */
export function validateAndChecksumAddress(
  input: string,
  roleLabel = "ví Ethereum"
): string {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new AppError(
      400,
      "INVALID_ADDRESS",
      `Địa chỉ ${roleLabel} không được để trống.`
    );
  }

  const normalized = normalizeAddressInput(trimmed);
  if (!isAddress(normalized)) {
    throw new AppError(
      400,
      "INVALID_ADDRESS",
      `Địa chỉ ${roleLabel} không hợp lệ ("${trimmed}"). Cần 40 ký tự hex hợp lệ.`
    );
  }

  return getAddress(normalized);
}

/**
 * Kiểm tra amountEth phải là chuỗi thập phân hợp lệ (> 0, tối đa 18 chữ số thập phân, không dùng số thực)
 * và chuyển sang Wei (bigint).
 */
export function parseStrictPositiveEthAmount(rawAmount: unknown): bigint {
  if (typeof rawAmount !== "string") {
    throw new AppError(
      400,
      "INVALID_AMOUNT",
      "Số lượng ETH (amountEth) phải là chuỗi thập phân hợp lệ (ví dụ: \"0.001\"), không dùng kiểu số thực."
    );
  }

  const trimmed = rawAmount.trim();
  if (!trimmed) {
    throw new AppError(
      400,
      "INVALID_AMOUNT",
      "Số lượng ETH không được để trống."
    );
  }

  if (!/^\d+(\.\d{1,18})?$/.test(trimmed)) {
    throw new AppError(
      400,
      "INVALID_AMOUNT",
      "Số lượng ETH không hợp lệ (chỉ nhận số dương, tối đa 18 chữ số thập phân)."
    );
  }

  let amountWei: bigint;
  try {
    amountWei = parseEther(trimmed);
  } catch {
    throw new AppError(
      400,
      "INVALID_AMOUNT",
      "Không thể chuyển đổi số lượng ETH sang đơn vị Wei."
    );
  }

  if (amountWei <= 0n) {
    throw new AppError(400, "INVALID_AMOUNT", "Số lượng ETH phải lớn hơn 0.");
  }

  return amountWei;
}

/**
 * Đảm bảo địa chỉ ví gửi và ví nhận không trùng nhau.
 */
export function ensureNotSelfTransfer(
  senderAddress: string,
  recipientAddress: string
): void {
  const normalizedSender = getAddress(senderAddress);
  const normalizedRecipient = getAddress(recipientAddress);

  if (normalizedSender === normalizedRecipient) {
    throw new AppError(
      400,
      "SELF_TRANSFER",
      "Không thể chuyển ETH cho chính địa chỉ ví gửi. Vui lòng chọn ví nhận khác."
    );
  }
}

/**
 * Kiểm tra định dạng chuỗi hex của giao dịch đã ký.
 */
export function validateSignedTxHex(rawSignedTx: unknown): string {
  if (typeof rawSignedTx !== "string") {
    throw new AppError(
      400,
      "INVALID_SIGNED_TX",
      "Chuỗi giao dịch đã ký (signedTransaction) phải là chuỗi hex."
    );
  }

  const trimmed = rawSignedTx.trim();
  if (!/^0x[0-9a-fA-F]+$/.test(trimmed) || trimmed.length % 2 !== 0) {
    throw new AppError(
      400,
      "INVALID_SIGNED_TX",
      "Chuỗi giao dịch đã ký (signedTransaction) không đúng định dạng hex."
    );
  }

  return trimmed;
}

/**
 * Kiểm tra định dạng Transaction Hash (0x + 64 ký tự hex).
 */
export function validateTxHash(rawHash: string): string {
  const trimmed = rawHash.trim();
  if (!/^0x[0-9a-fA-F]{64}$/.test(trimmed)) {
    throw new AppError(
      400,
      "INVALID_SIGNED_TX",
      "Transaction Hash không hợp lệ (cần bắt đầu bằng 0x và đủ 64 ký tự hex)."
    );
  }
  return trimmed.toLowerCase();
}
