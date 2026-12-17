import { getAddress, type HDNodeWallet, isError, Wallet } from "ethers";
import { validateAndChecksumAddress } from "./validation";

export interface GeneratedKeystoreWallet {
  address: string;
  encryptedJson: string;
  filename: string;
}

export interface ParsedKeystorePreview {
  filename: string;
  address: string;
  rawJson: string;
}

export interface SignEip1559Params {
  to: string;
  valueWei: string;
  nonce: number;
  gasLimit: string;
  maxFeePerGas: string;
  maxPriorityFeePerGas: string;
  chainId: string;
}

export type BrowserWalletSigner = Wallet | HDNodeWallet;

/**
 * Rút gọn địa chỉ ví hoặc mã giao dịch dạng 0x12ab...89cd.
 */
export function formatShortAddress(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length <= 12) {
    return trimmed;
  }
  return `${trimmed.slice(0, 6)}...${trimmed.slice(-4)}`;
}

/**
 * Loại bỏ dấu tiếng Việt và ký tự đặc biệt trong tên ví khi tạo tên file.
 */
export function sanitizeWalletNameForFilename(walletName: string): string {
  const normalized = walletName
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return normalized || "vi-sepolia";
}

/**
 * Tạo tên file keystore tải về dạng tenvi-0x12ab...89cd.json.
 */
export function buildKeystoreDownloadFilename(
  walletName: string,
  address: string
): string {
  const safeName = sanitizeWalletNameForFilename(walletName);
  const shortAddr = formatShortAddress(address).toLowerCase();
  return `${safeName}-${shortAddr}.json`;
}

/**
 * Tạo ví Ethereum ngẫu nhiên và mã hóa thành keystore JSON hoàn toàn trên trình duyệt.
 * Không lưu hay trả về private key hoặc mnemonic.
 */
export async function createEncryptedWallet(
  walletName: string,
  password: string,
  onProgress?: (percent: number) => void
): Promise<GeneratedKeystoreWallet> {
  const wallet = Wallet.createRandom();
  const address = wallet.address;

  const encryptedJson = await wallet.encrypt(password, (progress: number) => {
    const percent = Math.min(100, Math.max(0, Math.round(progress * 100)));
    onProgress?.(percent);
  });

  return {
    address,
    encryptedJson,
    filename: buildKeystoreDownloadFilename(walletName, address),
  };
}

/**
 * Kích hoạt tải file keystore JSON về máy từ trình duyệt (không dùng fs).
 */
export function downloadKeystoreJson(
  filename: string,
  encryptedJson: string
): void {
  const blob = new Blob([encryptedJson], {
    type: "application/json;charset=utf-8",
  });
  const objectUrl = URL.createObjectURL(blob);

  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  window.setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, 1000);
}

/**
 * Đọc và kiểm tra sơ bộ file keystore JSON người dùng tải lên trên trình duyệt.
 */
export async function parseKeystoreFile(
  file: File
): Promise<ParsedKeystorePreview> {
  const rawJson = await file.text();
  let parsed: unknown;

  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error("File được chọn không phải là JSON hợp lệ.");
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error("Cấu trúc file keystore JSON không hợp lệ.");
  }

  const record = parsed as Record<string, unknown>;
  if (record.version !== 3 || (!record.Crypto && !record.crypto)) {
    throw new Error(
      "File không đúng chuẩn Web3 Secret Storage v3 keystore."
    );
  }

  if (typeof record.address !== "string" || !record.address.trim()) {
    throw new Error("File keystore thiếu trường địa chỉ ví (address).");
  }

  const address = validateAndChecksumAddress(
    record.address,
    "ví trong file keystore"
  );

  return {
    filename: file.name,
    address,
    rawJson,
  };
}

/**
 * Giải mã file keystore bằng mật khẩu hoàn toàn trên trình duyệt
 * và đối chiếu địa chỉ giải mã phải khớp với địa chỉ trong file.
 */
export async function unlockKeystoreWallet(
  rawJson: string,
  expectedAddress: string,
  password: string,
  onProgress?: (percent: number) => void
): Promise<BrowserWalletSigner> {
  try {
    const wallet = await Wallet.fromEncryptedJson(
      rawJson,
      password,
      (progress: number) => {
        const percent = Math.min(100, Math.max(0, Math.round(progress * 100)));
        onProgress?.(percent);
      }
    );

    if (getAddress(wallet.address) !== getAddress(expectedAddress)) {
      throw new Error(
        "Địa chỉ ví giải mã không khớp với địa chỉ ghi trong file keystore."
      );
    }

    return wallet;
  } catch (error: unknown) {
    if (isError(error, "INVALID_ARGUMENT")) {
      const lower = error.message.toLowerCase();
      if (lower.includes("incorrect password") || lower.includes("password")) {
        throw new Error("Sai mật khẩu");
      }
      if (lower.includes("mismatch")) {
        throw new Error(
          "File keystore không nhất quán: địa chỉ không khớp với khóa giải mã."
        );
      }
    }

    if (error instanceof Error) {
      if (error.message.toLowerCase().includes("incorrect password")) {
        throw new Error("Sai mật khẩu");
      }
      throw error;
    }

    throw new Error("Không thể giải mã file keystore. Vui lòng thử lại.");
  }
}

/**
 * Ký giao dịch EIP-1559 hoàn toàn trên trình duyệt.
 */
export async function signEip1559Transaction(
  signer: BrowserWalletSigner,
  params: SignEip1559Params
): Promise<string> {
  return signer.signTransaction({
    type: 2,
    to: getAddress(params.to),
    value: BigInt(params.valueWei),
    nonce: params.nonce,
    gasLimit: BigInt(params.gasLimit),
    maxFeePerGas: BigInt(params.maxFeePerGas),
    maxPriorityFeePerGas: BigInt(params.maxPriorityFeePerGas),
    chainId: BigInt(params.chainId),
  });
}
