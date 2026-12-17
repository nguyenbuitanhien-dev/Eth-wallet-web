import { getAddress, isAddress, parseEther } from "ethers";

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
 * Kiểm tra và chuẩn hóa địa chỉ ví Ethereum theo checksum EIP-55 trên trình duyệt.
 */
export function validateAndChecksumAddress(
  input: string,
  roleLabel = "ví Ethereum"
): string {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error(`Địa chỉ ${roleLabel} không được để trống.`);
  }

  const normalized = normalizeAddressInput(trimmed);
  if (!isAddress(normalized)) {
    throw new Error(
      `Địa chỉ ${roleLabel} không hợp lệ ("${trimmed}"). Cần bắt đầu bằng 0x và đủ 40 ký tự hex.`
    );
  }

  return getAddress(normalized);
}

/**
 * Kiểm tra chuỗi số ETH hợp lệ (> 0, tối đa 18 chữ số thập phân) và trả về Wei (bigint).
 */
export function parseStrictPositiveEthAmount(input: string): bigint {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error("Số lượng ETH không được để trống.");
  }

  if (!/^\d+(\.\d{1,18})?$/.test(trimmed)) {
    throw new Error(
      "Số lượng ETH không hợp lệ (chỉ nhập số dương, tối đa 18 chữ số thập phân)."
    );
  }

  let amountWei: bigint;
  try {
    amountWei = parseEther(trimmed);
  } catch {
    throw new Error("Số lượng ETH vượt quá giới hạn hợp lệ.");
  }

  if (amountWei <= 0n) {
    throw new Error("Số lượng ETH phải lớn hơn 0.");
  }

  return amountWei;
}

/**
 * Đảm bảo không chuyển ETH cho chính địa chỉ ví gửi.
 */
export function ensureNotSelfTransfer(
  senderAddress: string,
  recipientAddress: string
): void {
  if (getAddress(senderAddress) === getAddress(recipientAddress)) {
    throw new Error(
      "Không thể chuyển ETH cho chính địa chỉ ví gửi. Vui lòng chọn ví nhận khác."
    );
  }
}
