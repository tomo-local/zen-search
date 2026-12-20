import type {
  Action,
  CalculationRequest,
  CommandActionRequest,
  ConversionIntent,
  CopyActionRequest,
  OpenLinkRequest,
  OpenUrlRequest,
  ParseQueryIntentOptions,
  QueryIntent,
} from "./types";

/** Interprets the query and builds the action rows shown at the head of the results. */
export interface ActionService {
  /** Classifies the query (command, keyword, site:, utility, time zone, calculation, URL or plain text). Pure; see intent.ts for the order. */
  parseIntent(query: string, options?: ParseQueryIntentOptions): QueryIntent;
  /** Evaluates a mathematical expression or a unit conversion and returns the result. */
  calculate(request: CalculationRequest): Action<"Action.Calculation">;
  /** Returns true if the query is a valid mathematical expression or unit conversion. */
  isCalculation(query: string): boolean;
  /** Returns an action that opens the query as a URL, or null if the query does not look like a URL without a scheme. */
  openUrl(request: OpenUrlRequest): Action<"Action.OpenUrl"> | null;
  /** Returns an `Action.OpenUrl` row that opens the given URL (for example a keyword search). Modifier keys open it like any other URL row. */
  openLink(request: OpenLinkRequest): Action<"Action.OpenUrl">;
  /** Returns a row that runs the command with the given id when selected. */
  command(request: CommandActionRequest): Action<"Action.Command">;
  /** Returns a row that copies the value when selected. */
  copy(request: CopyActionRequest): Action<"Action.Copy">;
  /** Returns copy rows for a conversion (time zone, date math, color, Base64, URL encoding, UUID, Unix time). Empty when no value can be produced; never throws. */
  conversionRows(intent: ConversionIntent): Action<"Action.Copy">[];
}
