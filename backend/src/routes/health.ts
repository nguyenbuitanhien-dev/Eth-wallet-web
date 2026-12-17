import { Router, type NextFunction, type Request, type Response } from "express";
import { getEnvConfig } from "../config/env.js";
import { verifySepoliaConnection } from "../services/sepolia.js";

export const healthRouter = Router();

interface HealthResponse {
  status: "ok";
  chainId: string;
  blockNumber: number;
}

/**
 * GET /api/health
 * Gọi RPC thật kiểm tra Sepolia (11155111) và trả về blockNumber hiện tại.
 */
healthRouter.get(
  "/",
  async (
    _req: Request,
    res: Response<HealthResponse>,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { rpcUrl } = getEnvConfig();
      const info = await verifySepoliaConnection(rpcUrl);

      res.status(200).json({
        status: "ok",
        chainId: info.chainId.toString(),
        blockNumber: info.blockNumber,
      });
    } catch (error: unknown) {
      next(error);
    }
  }
);
