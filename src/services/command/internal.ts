import { ServiceError, toError } from "../core/error";
import { ServiceLogger } from "../core/logger";

/** Error class for CommandService operations. */
export class CommandServiceError extends ServiceError {
  readonly code = "COMMAND_SERVICE_ERROR";
}

export { toError };

/** Logger instance for use within CommandService. */
export const logger = new ServiceLogger("CommandService");
