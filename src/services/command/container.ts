import { bookmarkService } from "@/services/bookmark";
import { sessionService } from "@/services/session";
import { tabService } from "@/services/tab";
import { i18n } from "@/shared/lib/i18n";
import type { CommandServiceDependencies } from "./types";

const commandServiceDependencies: CommandServiceDependencies = {
  tabService,
  bookmarkService,
  sessionService,
  // キーは COMMANDS の labelKey（文字列）なので、型の付いた i18n.t に合わせて渡す
  translate: (key, substitutions) =>
    i18n.t(key as Parameters<typeof i18n.t>[0], substitutions as never),
};

export default commandServiceDependencies;
