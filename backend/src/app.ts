import express, { type Express, type Request, type Response } from "express";
import helmet from "helmet";
import { errorHandler } from "./middleware/errorHandler.js";
import {
  createCorsMiddleware,
  getRateLimiter,
  postRateLimiter,
} from "./middleware/security.js";
import { balanceRouter } from "./routes/balance.js";
import { feesRouter } from "./routes/fees.js";
import { healthRouter } from "./routes/health.js";
import { txRouter } from "./routes/tx.js";

/**
 * Tạo và cấu hình Express app cùng toàn bộ middleware bảo mật và API routes.
 */
export function createApp(): Express {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use(helmet());
  app.use(createCorsMiddleware());
  app.use(express.json({ limit: "10kb" }));

  app.use("/api", getRateLimiter);
  app.use("/api", postRateLimiter);

  app.use("/api/health", healthRouter);
  app.use("/api/balance", balanceRouter);
  app.use("/api/fees", feesRouter);
  app.use("/api/tx", txRouter);

  app.use((_req: Request, res: Response) => {
    res.status(404).json({
      code: "NOT_FOUND",
      message: "Không tìm thấy endpoint API được yêu cầu.",
    });
  });

  app.use(errorHandler);

  return app;
}
