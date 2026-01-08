/**
 * Production-grade error handling
 * Features: error classification, recovery strategies, detailed messages
 */

export enum ErrorType {
  // Client errors
  VALIDATION_ERROR = "VALIDATION_ERROR",
  AUTH_ERROR = "AUTH_ERROR",
  NOT_FOUND = "NOT_FOUND",
  RATE_LIMIT = "RATE_LIMIT",

  // Server errors
  EXTERNAL_SERVICE_ERROR = "EXTERNAL_SERVICE_ERROR",
  DATABASE_ERROR = "DATABASE_ERROR",
  INTERNAL_ERROR = "INTERNAL_ERROR",

  // LLM specific
  LLM_ERROR = "LLM_ERROR",
  LLM_RATE_LIMIT = "LLM_RATE_LIMIT",
  LLM_TIMEOUT = "LLM_TIMEOUT",

  // Memory/Storage errors
  MEMORY_ERROR = "MEMORY_ERROR",
  STORAGE_ERROR = "STORAGE_ERROR",

  // Tool errors
  TOOL_ERROR = "TOOL_ERROR",

  // Network errors
  NETWORK_ERROR = "NETWORK_ERROR",
  TIMEOUT_ERROR = "TIMEOUT_ERROR"
}

export class AppError extends Error {
  constructor(
    public type: ErrorType,
    public message: string,
    public statusCode: number = 500,
    public context?: Record<string, any>,
    public originalError?: Error
  ) {
    super(message);
    this.name = "AppError";
  }

  toJSON() {
    return {
      type: this.type,
      message: this.message,
      statusCode: this.statusCode,
      ...(this.context && { context: this.context })
    };
  }
}

/**
 * Classify and handle different error types
 */
export function classifyError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error;
  }

  if (error instanceof Error) {
    const message = error.message.toLowerCase();

    // LLM errors
    if (message.includes("litellm") || message.includes("llm")) {
      if (message.includes("429") || message.includes("rate")) {
        return new AppError(
          ErrorType.LLM_RATE_LIMIT,
          "LLM service rate limited. Please try again later.",
          429,
          { retryAfter: 60 },
          error
        );
      }
      if (message.includes("timeout") || message.includes("timed out")) {
        return new AppError(
          ErrorType.LLM_TIMEOUT,
          "LLM request timed out. Please try again.",
          504,
          { timeout: 30000 },
          error
        );
      }
      return new AppError(
        ErrorType.LLM_ERROR,
        "LLM service error. Please try again.",
        503,
        { service: "litellm" },
        error
      );
    }

    // Auth errors
    if (message.includes("unauthorized") || message.includes("401")) {
      return new AppError(
        ErrorType.AUTH_ERROR,
        "Authentication failed. Please login again.",
        401,
        {},
        error
      );
    }

    // Memory/storage errors
    if (message.includes("memory") || message.includes("qdrant")) {
      return new AppError(
        ErrorType.MEMORY_ERROR,
        "Memory service error. Please try again.",
        503,
        { service: "memory" },
        error
      );
    }

    // Network errors
    if (message.includes("fetch") || message.includes("econnrefused")) {
      return new AppError(
        ErrorType.NETWORK_ERROR,
        "Network error. Please check your connection.",
        503,
        { retryable: true },
        error
      );
    }

    // Generic server error
    return new AppError(
      ErrorType.INTERNAL_ERROR,
      "An unexpected error occurred. Please try again.",
      500,
      {},
      error
    );
  }

  // Unknown error
  return new AppError(
    ErrorType.INTERNAL_ERROR,
    "An unknown error occurred.",
    500,
    {}
  );
}

/**
 * Check if error is retryable
 */
export function isRetryable(error: AppError): boolean {
  return [
    ErrorType.NETWORK_ERROR,
    ErrorType.TIMEOUT_ERROR,
    ErrorType.LLM_TIMEOUT,
    ErrorType.LLM_RATE_LIMIT,
    ErrorType.RATE_LIMIT
  ].includes(error.type);
}

/**
 * Get recommended retry delay in milliseconds
 */
export function getRetryDelay(attempt: number, error?: AppError): number {
  // Rate limit: use Retry-After
  if (error?.context?.retryAfter) {
    return error.context.retryAfter * 1000;
  }

  // Exponential backoff: 100ms, 200ms, 400ms, 800ms, 1600ms (max)
  const baseDelay = 100;
  const maxDelay = 5000;
  const delay = baseDelay * Math.pow(2, attempt);
  return Math.min(delay, maxDelay);
}

/**
 * Validation helpers
 */
export function validateRequiredFields(
  data: Record<string, any>,
  fields: string[]
): void {
  const missing = fields.filter(f => !data[f]);
  if (missing.length > 0) {
    throw new AppError(
      ErrorType.VALIDATION_ERROR,
      `Missing required fields: ${missing.join(", ")}`,
      400,
      { missing }
    );
  }
}

export function validateFileSize(
  size: number,
  maxSizeBytes: number = 10 * 1024 * 1024
): void {
  if (size > maxSizeBytes) {
    throw new AppError(
      ErrorType.VALIDATION_ERROR,
      `File too large. Maximum size: ${(maxSizeBytes / 1024 / 1024).toFixed(1)}MB`,
      413,
      { maxSize: maxSizeBytes, actualSize: size }
    );
  }
}
