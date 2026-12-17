import { Router, type NextFunction, type Request, type Response } from "express";
import { type BalanceResult, fetchBalance } from "../services/sepolia.js";
import { validateAndChecksumAddress } from "../utils/validation.js";

export const balanceRouter = Router();

/**
 * GET /api/balance/:address
 * Kiểm tra địa chỉ ví hợp lệ và trả về số dư ETH, Wei trên Sepolia.
 */
balanceRouter.get(
  "/:address",
  async (
    req: Request,
    res: Response<BalanceResult>,
    next: NextFunction
  ): Promise<void> => {
    try {
      const rawAddress =
        typeof req.params.address === "string" ? req.params.address : "";
      const checksumAddress = validateAndChecksumAddress(rawAddress);
      const balance = await fetchBalance(checksumAddress);

      res.status(200).json(balance);
    } catch (error: unknown) {
      next(error);
    }
  }
);
