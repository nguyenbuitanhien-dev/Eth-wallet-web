import cors from "cors";
import { rateLimit } from "express-rate-limit";
import { getEnvConfig } from "../config/env.js";
import { AppError } from "../utils/errors.js";

/**
 * Middleware CORS chỉ cho phép origin thuộc ALLOWED_ORIGINS.
 * Request không gửi header Origin (như Postman, curl) vẫn được phép; Origin lạ bị chặn 403 CORS_FORBIDDEN.
 */
export function createCorsMiddleware(): ReturnType<typeof cors> {
  const { allowedOrigins } = getEnvConfig();

  return cors({
    origin: (origin, callback) => {
      if (!origin) {
        callback(null, true);
        return;
      }

      if (allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }

      callback(
        new AppError(
          403,
          "CORS_FORBIDDEN",
          `Origin "${origin}" không được phép truy cập API này.`
        )
      );
    },
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type"],
  });
}

/**
 * Rate limit cho nhóm GET (đủ rộng để Frontend polling trạng thái giao dịch mỗi 3 giây).
 */
export const getRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip: (req) => req.method !== "GET",
  handler: (_req, res) => {
    res.status(429).json({
      code: "RATE_LIMITED",
      message: "Bạn gửi quá nhiều yêu cầu truy vấn. Vui lòng thử lại sau ít phút.",
    });
  },
});

/**
 * Rate limit chặt hơn cho nhóm POST (prepare và send giao dịch).
 */
export const postRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip: (req) => req.method !== "POST",
  handler: (_req, res) => {
    res.status(429).json({
      code: "RATE_LIMITED",
      message:
        "Bạn gửi quá nhiều yêu cầu giao dịch trong thời gian ngắn. Vui lòng chờ 1 phút rồi thử lại.",
    });
  },
});
