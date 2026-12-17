import { Router, type NextFunction, type Request, type Response } from "express";
import {
  broadcastSignedTransfer,
  fetchTransactionStatus,
  type PrepareTxResult,
  prepareTransferTransaction,
  type SendTxResult,
  type TxStatusResult,
} from "../services/sepolia.js";
import { AppError } from "../utils/errors.js";
import {
  assertNoSensitiveFields,
  ensureNotSelfTransfer,
  parseStrictPositiveEthAmount,
  validateAndChecksumAddress,
  validateSignedTxHex,
  validateTxHash,
} from "../utils/validation.js";

export const txRouter = Router();

function getJsonBodyRecord(body: unknown): Record<string, unknown> {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new AppError(
      400,
      "INVALID_SIGNED_TX",
      "Body JSON không hợp lệ. Vui lòng gửi một JSON object."
    );
  }
  assertNoSensitiveFields(body);
  return body as Record<string, unknown>;
}

/**
 * POST /api/tx/prepare
 * Kiểm tra địa chỉ, số ETH > 0, không tự chuyển, đủ số dư + phí gas và trả về thông số ký.
 */
txRouter.post(
  "/prepare",
  async (
    req: Request,
    res: Response<PrepareTxResult>,
    next: NextFunction
  ): Promise<void> => {
    try {
      const body = getJsonBodyRecord(req.body);
      const rawFrom = typeof body.from === "string" ? body.from : "";
      const rawTo = typeof body.to === "string" ? body.to : "";

      const fromAddress = validateAndChecksumAddress(rawFrom, "ví gửi");
      const toAddress = validateAndChecksumAddress(rawTo, "ví nhận");
      ensureNotSelfTransfer(fromAddress, toAddress);
      const amountWei = parseStrictPositiveEthAmount(body.amountEth);

      const prepared = await prepareTransferTransaction(
        fromAddress,
        toAddress,
        amountWei
      );

      res.status(200).json(prepared);
    } catch (error: unknown) {
      next(error);
    }
  }
);

/**
 * POST /api/tx/send
 * Nhận giao dịch đã ký trên trình duyệt, kiểm tra hợp lệ và đúng Sepolia rồi phát lên mạng.
 */
txRouter.post(
  "/send",
  async (
    req: Request,
    res: Response<SendTxResult>,
    next: NextFunction
  ): Promise<void> => {
    try {
      const body = getJsonBodyRecord(req.body);
      const signedTxHex = validateSignedTxHex(body.signedTransaction);
      const result = await broadcastSignedTransfer(signedTxHex);

      res.status(200).json(result);
    } catch (error: unknown) {
      next(error);
    }
  }
);

/**
 * GET /api/tx/:hash
 * Tra cứu trạng thái giao dịch (pending, confirmed, failed) và block number trên Sepolia.
 */
txRouter.get(
  "/:hash",
  async (
    req: Request,
    res: Response<TxStatusResult>,
    next: NextFunction
  ): Promise<void> => {
    try {
      const rawHash =
        typeof req.params.hash === "string" ? req.params.hash : "";
      const txHash = validateTxHash(rawHash);
      const result = await fetchTransactionStatus(txHash);

      res.status(200).json(result);
    } catch (error: unknown) {
      next(error);
    }
  }
);
