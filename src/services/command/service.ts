/**
 * Command Service - 検索欄から選んだコマンドを実行するサービス（background だけで使う）
 */

import { COMMANDS } from "./constants";
import commandServiceDependencies from "./container";
import { filterCommandRows, findCommand, once } from "./helper";
import type { CommandService } from "./interface";
import { CommandServiceError, logger, toError } from "./internal";
import type * as Type from "./types";

/** 状態を調べて、行に出す名前（翻訳済み・数つき）を作る。調べられなければ名前だけ */
const labelOf = async (
  command: Type.Command,
  deps: Type.CommandServiceDependencies,
): Promise<string> => {
  let status: Type.CommandStatus = {};
  try {
    status = (await command.status?.(deps)) ?? {};
  } catch (error) {
    logger.warn("Failed to get command status", {
      commandId: command.id,
      error: String(error),
    });
  }
  const label = deps.translate(status.labelKey ?? command.labelKey);
  return status.count === undefined
    ? label
    : deps.translate("commands.withCount", [label, String(status.count)]);
};

/** サービスを作る。commands と deps はテストで差し替える */
export const createCommandService = (
  deps: Type.CommandServiceDependencies,
  commands: readonly Type.Command[] = COMMANDS,
): CommandService => ({
  // 選んだタブへの操作（target: "tabs"）は対象が要るので、`>` の一覧には出さない
  list: () =>
    commands
      .filter((c) => c.target !== "tabs")
      .map(({ id, labelKey }) => ({ id, labelKey })),
  search: async ({ query }: Type.SearchCommandsRequest) => {
    // 一覧を作る間はウィンドウを一度だけ読む（数を出すコマンドが同じものを使う）
    const listDeps: Type.CommandServiceDependencies = {
      ...deps,
      tabService: {
        ...deps.tabService,
        getWindows: once(() => deps.tabService.getWindows()),
      },
    };
    const rows = await Promise.all(
      commands
        .filter((command) => command.target !== "tabs")
        .map(async (command) => ({
          id: command.id,
          label: await labelOf(command, listDeps),
        })),
    );
    return filterCommandRows(rows, query);
  },
  run: async ({
    commandId,
    tabIds = [],
  }: Type.RunCommandRequest): Promise<void> => {
    const command = findCommand(commands, commandId);
    if (!command) {
      throw new CommandServiceError(`Unknown command: ${commandId}`);
    }
    if (!command.run) {
      throw new CommandServiceError(`Command runs in the UI: ${commandId}`);
    }
    if (command.target === "tabs" && tabIds.length === 0) {
      throw new CommandServiceError(`No tabs given: ${commandId}`);
    }
    try {
      await command.run(deps, { tabIds });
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
