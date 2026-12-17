import type { NextFunction, Request, Response } from "express";
import { toHttpError } from "../utils/errors.js";

/**
 * Middleware bắt lỗi toàn cục cho Express, luôn trả JSON { code, message }
 * và tuyệt đối không ghi log body request.
 */
export function errorHandler(
  error: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const { statusCode, body } = toHttpError(error);

  if (statusCode >= 500) {
    console.error(`[${req.method} ${req.path}] ${body.code}: ${body.message}`);
  }

  res.status(statusCode).json(body);
}
