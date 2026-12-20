import { actionService } from "@/services/action";
import { bookmarkService } from "@/services/bookmark";
import { historyService } from "@/services/history";
import { sessionService } from "@/services/session";
import { storageService } from "@/services/storage";
import { suggestionService } from "@/services/suggestion";
import { tabService } from "@/services/tab";

const resultServiceDependencies = {
  actionService,
  bookmarkService,
  historyService,
  sessionService,
  storageService,
  suggestionService,
  tabService,
};

export default resultServiceDependencies;
