import type { Result } from "@/services/result";

const tabItem: Result<"Tab"> = {
  id: "tab-1",
  type: "Tab",
  data: {
    id: 1,
    title: "Example Tab",
    url: "https://example.com",
    windowId: 1,
    favIconUrl:
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Ccircle cx='8' cy='8' r='8' fill='%2394a3b8'/%3E%3C/svg%3E",
  },
} as Result<"Tab">;

const bookmarkItem: Result<"Bookmark"> = {
  id: "bookmark-2",
  type: "Bookmark",
  data: {
    id: "2",
    title: "Example Bookmark",
    url: "https://example.com",
  },
} as Result<"Bookmark">;

const historyItem: Result<"History"> = {
  id: "history-3",
  type: "History",
  data: {
    id: "3",
    title: "Example History",
    url: "https://example.com",
  },
} as Result<"History">;

const suggestionItem: Result<"Suggestion"> = {
  id: "suggestion-Google-Example Suggestion",
  type: "Suggestion",
  data: {
    type: "Google",
    suggestion: "Example Suggestion",
    title: "Example Suggestion",
    url: "https://example.com",
    query: "Example Query",
  },
} as Result<"Suggestion">;

export { bookmarkItem, historyItem, suggestionItem, tabItem };
