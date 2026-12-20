/**
 * Command Service - 検索欄から選んだコマンドを実行するサービス（background だけで使う）
 */

import { COMMANDS } from "./constants";
import commandServiceDependencies from "./container";
import { findCommand } from "./helper";
import type { CommandService } from "./interface";
import { CommandServiceError, logger, toError } from "./internal";
import type * as Type from "./types";

/** サービスを作る。commands と deps はテストで差し替える */
export const createCommandService = (
  deps: Type.CommandServiceDependencies,
  commands: readonly Type.Command[] = COMMANDS,
): CommandService => ({
  list: () => commands.map(({ id, labelKey }) => ({ id, labelKey })),
  run: async ({ commandId }: Type.RunCommandRequest): Promise<void> => {
    const command = findCommand(commands, commandId);
    if (!command) {
      throw new CommandServiceError(`Unknown command: ${commandId}`);
    }
    try {
      await command.run(deps);
    } catch (error) {
      logger.error("Failed to run command:", error);
      throw new CommandServiceError(
        `Failed to run command: ${commandId}`,
        toError(error),
      );
    }
  },
});

/** Commandサービスのシングルトンインスタンス。 */
export const commandService = createCommandService(commandServiceDependencies);
