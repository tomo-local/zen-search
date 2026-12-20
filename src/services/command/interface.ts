import type * as Type from "./types";

/** Runs commands chosen from the search box (background only). */
export interface CommandService {
  /** Lists the registered commands (id and label key). */
  list: () => Type.CommandInfo[];
  /** Runs the command with the given id. Rejects when the id is unknown or the command fails. */
  run: (request: Type.RunCommandRequest) => Promise<void>;
}
