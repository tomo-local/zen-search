import { ServiceError, toError } from "../core/error";
import { ServiceLogger } from "../core/logger";

/** Error class for UsageService operations. */
export class UsageServiceError extends ServiceError {
  readonly code = "USAGE_SERVICE_ERROR";
}

export { toError };

/** Logger instance for use within UsageService. */
export const logger = new ServiceLogger("UsageService");
