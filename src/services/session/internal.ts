import { ServiceError, toError } from "../core/error";
import { ServiceLogger } from "../core/logger";

/** Error class for SessionService operations. */
export class SessionServiceError extends ServiceError {
  readonly code = "SESSION_SERVICE_ERROR";
}

export { toError };

/** Logger instance for use within SessionService. */
export const logger = new ServiceLogger("SessionService");
