import type * as Type from "./types";

/** Runs commands chosen from the search box (background only). */
export interface CommandService {
  /** Lists the registered commands (id and label key). */
  list: () => Type.CommandInfo[];
  /** Returns the commands matching the text after `>`, in list order, with translated labels (counts included). */
  search: (request: Type.SearchCommandsRequest) => Promise<Type.CommandRow[]>;
  /** Runs the command with the given id. Rejects when the id is unknown, runs in the UI, or fails. */
  run: (request: Type.RunCommandRequest) => Promise<void>;
}
