import { actionService } from "@/services/action";
import { bookmarkService } from "@/services/bookmark";
import { commandService } from "@/services/command";
import { historyService } from "@/services/history";
import { sessionService } from "@/services/session";
import { storageService } from "@/services/storage";
import { suggestionService } from "@/services/suggestion";
import { tabService } from "@/services/tab";
import { usageService } from "@/services/usage";
import { windowService } from "@/services/window";

const resultServiceDependencies = {
  actionService,
  bookmarkService,
  commandService,
  historyService,
  sessionService,
  storageService,
  suggestionService,
  tabService,
  usageService,
  windowService,
};

export default resultServiceDependencies;
