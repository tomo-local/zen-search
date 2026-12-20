import { ServiceError, toError } from "../core/error";
import { ServiceLogger } from "../core/logger";

/** Error class for ChromePageService operations. */
export class ChromePageServiceError extends ServiceError {
  readonly code = "CHROMEPAGE_SERVICE_ERROR";
}

export { toError };

/** Logger instance for use within ChromePageService. */
export const logger = new ServiceLogger("ChromePageService");
