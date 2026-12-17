import { Router, type NextFunction, type Request, type Response } from "express";
import {
  type FeeEstimateResult,
  fetchFeeEstimate,
} from "../services/sepolia.js";

export const feesRouter = Router();

/**
 * GET /api/fees
 * Trả về thông số phí gas ước tính cho giao dịch chuyển ETH thường (gas limit 21000).
 */
feesRouter.get(
  "/",
  async (
    _req: Request,
    res: Response<FeeEstimateResult>,
    next: NextFunction
  ): Promise<void> => {
    try {
      const fees = await fetchFeeEstimate();
      res.status(200).json(fees);
    } catch (error: unknown) {
      next(error);
    }
  }
);
