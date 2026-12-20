import { actionService } from "@/services/action";
import { bookmarkService } from "@/services/bookmark";
import { commandService } from "@/services/command";
import { historyService } from "@/services/history";
import { sessionService } from "@/services/session";
import { storageService } from "@/services/storage";
import { suggestionService } from "@/services/suggestion";
import { tabService } from "@/services/tab";
import { usageService } from "@/services/usage";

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
};

export default resultServiceDependencies;
