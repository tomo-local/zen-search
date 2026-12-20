import { ServiceError, toError } from "../core/error";
import { ServiceLogger } from "../core/logger";

/** Error class for WindowService operations. */
export class WindowServiceError extends ServiceError {
  readonly code = "WINDOW_SERVICE_ERROR";
}

export { toError };

/** Logger instance for use within WindowService. */
export const logger = new ServiceLogger("WindowService");
