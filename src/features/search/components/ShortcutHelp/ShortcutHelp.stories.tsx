import type { Meta, StoryObj } from "@storybook/react";
import { action } from "storybook/actions";

import ShortcutHelp, { type ShortcutHelpProps } from "./ShortcutHelp";

const meta: Meta = {
  component: ShortcutHelp,
};

export default meta;

type Story = StoryObj<ShortcutHelpProps>;

export const Default: Story = {
  args: {
    title: "Keyboard shortcuts",
    closeLabel: "Close",
    sections: [
      {
        title: "Move",
        items: [
          { keys: ["↑", "↓"], description: "Move the selection up / down" },
          { keys: ["PageUp", "PageDown"], description: "Move 5 results" },
        ],
      },
      {
        title: "General",
        items: [
          { keys: ["Ctrl+/"], description: "Show / hide this list" },
          { keys: ["Esc"], description: "Close this list, then the popup" },
        ],
      },
    ],
    onClose: action("closed"),
  },
};
