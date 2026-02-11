/**
 * Logger Interface
 *
 * Injectable logger with a sensible console default.
 * Replace with pino, winston, or any structured logger in production.
 */

export interface Logger {
  debug(obj: Record<string, any>, message: string): void;
  info(obj: Record<string, any>, message: string): void;
  warn(obj: Record<string, any>, message: string): void;
  error(obj: Record<string, any>, message: string): void;
}

/**
 * Default console-based logger
 */
export const consoleLogger: Logger = {
  debug(obj, message) {
    console.debug(`[DEBUG] ${message}`, obj);
  },
  info(obj, message) {
    console.info(`[INFO] ${message}`, obj);
  },
  warn(obj, message) {
    console.warn(`[WARN] ${message}`, obj);
  },
  error(obj, message) {
    console.error(`[ERROR] ${message}`, obj);
  },
};
