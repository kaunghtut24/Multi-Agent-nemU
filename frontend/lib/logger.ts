/**
 * Production-grade logging system
 * Features: structured logging, levels, request tracking, performance metrics
 */

export enum LogLevel {
  DEBUG = "DEBUG",
  INFO = "INFO",
  WARN = "WARN",
  ERROR = "ERROR",
  CRITICAL = "CRITICAL"
}

export interface LogContext {
  requestId?: string;
  userId?: string;
  endpoint?: string;
  duration?: number;
  metadata?: Record<string, any>;
}

export class Logger {
  private static readonly isDev = process.env.NODE_ENV !== "production";
  private static readonly logLevel = process.env.LOG_LEVEL || "INFO";

  static log(level: LogLevel, message: string, context?: LogContext, error?: Error) {
    const timestamp = new Date().toISOString();
    const logEntry = {
      timestamp,
      level,
      message,
      ...context,
      error: error ? {
        message: error.message,
        stack: this.isDev ? error.stack : undefined
      } : undefined
    };

    const levelIndex = Object.values(LogLevel).indexOf(level);
    const configIndex = Object.values(LogLevel).indexOf(this.logLevel as LogLevel);

    if (levelIndex >= configIndex) {
      const output = JSON.stringify(logEntry);

      if (level === LogLevel.ERROR || level === LogLevel.CRITICAL) {
        console.error(output);
      } else if (level === LogLevel.WARN) {
        console.warn(output);
      } else {
        console.log(output);
      }
    }
  }

  static debug(message: string, context?: LogContext) {
    this.log(LogLevel.DEBUG, message, context);
  }

  static info(message: string, context?: LogContext) {
    this.log(LogLevel.INFO, message, context);
  }

  static warn(message: string, context?: LogContext) {
    this.log(LogLevel.WARN, message, context);
  }

  static error(message: string, error?: Error, context?: LogContext) {
    this.log(LogLevel.ERROR, message, context, error);
  }

  static critical(message: string, error?: Error, context?: LogContext) {
    this.log(LogLevel.CRITICAL, message, context, error);
  }
}

/**
 * Generate unique request ID for tracking
 */
export function generateRequestId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Measure function execution time
 */
export function measureDuration(startTime: number): number {
  return Date.now() - startTime;
}
