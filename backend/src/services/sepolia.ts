import {
  FetchRequest,
  formatEther,
  getAddress,
  JsonRpcProvider,
  Network,
  Transaction,
} from "ethers";
import { getEnvConfig } from "../config/env.js";
import { AppError } from "../utils/errors.js";
import { ensureNotSelfTransfer } from "../utils/validation.js";

export const SEPOLIA_CHAIN_ID = 11155111n;
export const SEPOLIA_EXPLORER_TX_URL = "https://sepolia.etherscan.io/tx";
export const STANDARD_TRANSFER_GAS_LIMIT = 21000n;
const RPC_TIMEOUT_MS = 10_000;
const TX_LOOKUP_RETRY_DELAY_MS = 2_500;
const TX_LOOKUP_MAX_ATTEMPTS = 4;

export interface SepoliaConnectionInfo {
  chainId: bigint;
  blockNumber: number;
}

export interface BalanceResult {
  address: string;
  balanceEth: string;
  balanceWei: string;
}

export interface FeeEstimateResult {
  maxFeePerGas: string;
  maxPriorityFeePerGas: string;
  estimatedFeeEth: string;
}

export interface PrepareTxResult {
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

export interface SendTxResult {
  hash: string;
}

export interface TxStatusResult {
  status: "pending" | "confirmed" | "failed";
  blockNumber: number | null;
  gasUsed: string | null;
  explorerUrl: string;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Khởi tạo JsonRpcProvider kết nối tới mạng Ethereum Sepolia với timeout 10 giây.
 */
export function createSepoliaProvider(rpcUrl: string): JsonRpcProvider {
  const sepoliaNetwork = Network.from(Number(SEPOLIA_CHAIN_ID));
  const request = new FetchRequest(rpcUrl);
  request.timeout = RPC_TIMEOUT_MS;

  return new JsonRpcProvider(request, sepoliaNetwork, {
    staticNetwork: sepoliaNetwork,
  });
}

function getConfiguredProvider(): JsonRpcProvider {
  const { rpcUrl } = getEnvConfig();
  return createSepoliaProvider(rpcUrl);
}

/**
 * Xác nhận RPC node hoạt động và đúng Chain ID Sepolia (11155111).
 */
export async function verifySepoliaConnection(
  rpcUrl: string
): Promise<SepoliaConnectionInfo> {
  const provider = createSepoliaProvider(rpcUrl);

  try {
    const [chainIdHex, blockNumber] = await Promise.all([
      provider.send("eth_chainId", []) as Promise<string>,
      provider.getBlockNumber(),
    ]);

    const chainId = BigInt(chainIdHex);
    if (chainId !== SEPOLIA_CHAIN_ID) {
      throw new AppError(
        503,
        "RPC_UNAVAILABLE",
        `RPC_URL không thuộc mạng Sepolia! Chain ID hiện tại là ${chainId.toString()}, yêu cầu ${SEPOLIA_CHAIN_ID.toString()}.`
      );
    }

    return { chainId, blockNumber };
  } catch (error: unknown) {
    if (error instanceof AppError) {
      throw error;
    }

    const detail = error instanceof Error ? error.message : "Lỗi kết nối RPC";
    throw new AppError(
      503,
      "RPC_UNAVAILABLE",
      `Không thể kết nối tới Sepolia RPC (${detail}). Vui lòng kiểm tra lại RPC_URL trong .env.`
    );
  }
}

async function ensureSepoliaNode(provider: JsonRpcProvider): Promise<void> {
  const chainIdHex = (await provider.send("eth_chainId", [])) as string;
  const remoteChainId = BigInt(chainIdHex);

  if (remoteChainId !== SEPOLIA_CHAIN_ID) {
    throw new AppError(
      503,
      "RPC_UNAVAILABLE",
      `RPC node không thuộc mạng Sepolia (Chain ID: ${remoteChainId.toString()}).`
    );
  }
}

/**
 * Lấy số dư ETH và Wei của địa chỉ đã chuẩn hóa trên Sepolia.
 */
export async function fetchBalance(address: string): Promise<BalanceResult> {
  const provider = getConfiguredProvider();
  const [, balanceWei] = await Promise.all([
    ensureSepoliaNode(provider),
    provider.getBalance(address),
  ]);

  return {
    address,
    balanceEth: formatEther(balanceWei),
    balanceWei: balanceWei.toString(),
  };
}

/**
 * Lấy phí gas ước tính cho một giao dịch chuyển ETH thường (gasLimit = 21000).
 */
export async function fetchFeeEstimate(): Promise<FeeEstimateResult> {
  const provider = getConfiguredProvider();
  const [, feeData] = await Promise.all([
    ensureSepoliaNode(provider),
    provider.getFeeData(),
  ]);

  const maxFeePerGas = feeData.maxFeePerGas ?? feeData.gasPrice;
  if (maxFeePerGas === null) {
    throw new AppError(
      503,
      "RPC_UNAVAILABLE",
      "Không thể lấy thông tin phí gas từ RPC node Sepolia."
    );
  }

  const maxPriorityFeePerGas = feeData.maxPriorityFeePerGas ?? 0n;
  const estimatedFeeWei = STANDARD_TRANSFER_GAS_LIMIT * maxFeePerGas;

  return {
    maxFeePerGas: maxFeePerGas.toString(),
    maxPriorityFeePerGas: maxPriorityFeePerGas.toString(),
    estimatedFeeEth: formatEther(estimatedFeeWei),
  };
}

/**
 * Chuẩn bị thông số giao dịch (nonce, gasLimit, phí gas, chainId) và kiểm tra số dư.
 */
export async function prepareTransferTransaction(
  fromAddress: string,
  toAddress: string,
  amountWei: bigint
): Promise<PrepareTxResult> {
  const provider = getConfiguredProvider();
  const [, balanceWei, nonce, feeData] = await Promise.all([
    ensureSepoliaNode(provider),
    provider.getBalance(fromAddress),
    provider.getTransactionCount(fromAddress, "pending"),
    provider.getFeeData(),
  ]);

  if (balanceWei < amountWei) {
    throw new AppError(
      400,
      "INSUFFICIENT_FUNDS",
      `Số dư ví gửi không đủ. Hiện có ${formatEther(balanceWei)} ETH, cần ít nhất ${formatEther(amountWei)} ETH (chưa tính phí gas).`
    );
  }

  const gasLimit = await provider.estimateGas({
    from: fromAddress,
    to: toAddress,
    value: amountWei,
  });

  const maxFeePerGas = feeData.maxFeePerGas ?? feeData.gasPrice;
  if (maxFeePerGas === null) {
    throw new AppError(
      503,
      "RPC_UNAVAILABLE",
      "Không thể lấy thông tin phí gas từ RPC node Sepolia."
    );
  }

  const maxPriorityFeePerGas = feeData.maxPriorityFeePerGas ?? 0n;
  const estimatedFeeWei = gasLimit * maxFeePerGas;
  const totalRequiredWei = amountWei + estimatedFeeWei;

  if (balanceWei < totalRequiredWei) {
    throw new AppError(
      400,
      "INSUFFICIENT_FUNDS",
      `Số dư không đủ để trả số ETH muốn gửi và phí gas ước tính. Hiện có ${formatEther(balanceWei)} ETH, tổng cần tối thiểu ${formatEther(totalRequiredWei)} ETH.`
    );
  }

  return {
    nonce,
    gasLimit: gasLimit.toString(),
    maxFeePerGas: maxFeePerGas.toString(),
    maxPriorityFeePerGas: maxPriorityFeePerGas.toString(),
    chainId: SEPOLIA_CHAIN_ID.toString(),
    to: toAddress,
    valueWei: amountWei.toString(),
    estimatedFeeEth: formatEther(estimatedFeeWei),
    totalRequiredEth: formatEther(totalRequiredWei),
  };
}

/**
 * Giải mã kiểm tra giao dịch đã ký (hợp lệ, đúng Sepolia, > 0, không tự chuyển) và phát tán lên mạng.
 */
export async function broadcastSignedTransfer(
  signedTxHex: string
): Promise<SendTxResult> {
  let parsedTx: Transaction;
  try {
    parsedTx = Transaction.from(signedTxHex);
  } catch {
    throw new AppError(
      400,
      "INVALID_SIGNED_TX",
      "Không thể giải mã giao dịch đã ký. Dữ liệu hex không hợp lệ."
    );
  }

  if (!parsedTx.isSigned()) {
    throw new AppError(
      400,
      "INVALID_SIGNED_TX",
      "Giao dịch chưa có chữ ký hợp lệ."
    );
  }

  if (parsedTx.chainId !== SEPOLIA_CHAIN_ID) {
    throw new AppError(
      400,
      "WRONG_CHAIN",
      `Giao dịch sai mạng: chainId nhận được là ${parsedTx.chainId.toString()}, yêu cầu mạng Sepolia (${SEPOLIA_CHAIN_ID.toString()}).`
    );
  }

  if (!parsedTx.to) {
    throw new AppError(
      400,
      "INVALID_SIGNED_TX",
      "Giao dịch thiếu địa chỉ ví nhận."
    );
  }

  if (parsedTx.value <= 0n) {
    throw new AppError(
      400,
      "INVALID_AMOUNT",
      "Số lượng ETH trong giao dịch phải lớn hơn 0."
    );
  }

  const recipientAddress = getAddress(parsedTx.to);
  ensureNotSelfTransfer(parsedTx.from, recipientAddress);

  const provider = getConfiguredProvider();
  await ensureSepoliaNode(provider);

  const txResponse = await provider.broadcastTransaction(signedTxHex);

  return {
    hash: txResponse.hash,
  };
}

/**
 * Tra cứu trạng thái giao dịch theo hash; nếu node chưa thấy ngay thì thử lại ngắn (~7.5 giây)
 * trước khi trả 404 TX_NOT_FOUND.
 */
export async function fetchTransactionStatus(
  txHash: string
): Promise<TxStatusResult> {
  const provider = getConfiguredProvider();
  await ensureSepoliaNode(provider);

  for (let attempt = 1; attempt <= TX_LOOKUP_MAX_ATTEMPTS; attempt += 1) {
    const [receipt, pendingTx] = await Promise.all([
      provider.getTransactionReceipt(txHash),
      provider.getTransaction(txHash),
    ]);

    if (receipt) {
      return {
        status: receipt.status === 1 ? "confirmed" : "failed",
        blockNumber: receipt.blockNumber,
        gasUsed: receipt.gasUsed.toString(),
        explorerUrl: `${SEPOLIA_EXPLORER_TX_URL}/${txHash}`,
      };
    }

    if (pendingTx) {
      return {
        status: "pending",
        blockNumber: null,
        gasUsed: null,
        explorerUrl: `${SEPOLIA_EXPLORER_TX_URL}/${txHash}`,
      };
    }

    if (attempt < TX_LOOKUP_MAX_ATTEMPTS) {
      await sleep(TX_LOOKUP_RETRY_DELAY_MS);
    }
  }

  throw new AppError(
    404,
    "TX_NOT_FOUND",
    "Không tìm thấy giao dịch với Transaction Hash này trên mạng Sepolia."
  );
}
