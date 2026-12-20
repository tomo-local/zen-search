import type { Meta, StoryObj } from "@storybook/react";
import { action } from "storybook/actions";

import SessionItem, { type SessionItemProps } from "./SessionItem";

const meta: Meta = {
  component: SessionItem,
};

export default meta;

type Story = StoryObj<SessionItemProps>;

export const Tab: Story = {
  args: {
    item: {
      data: {
        sessionId: "1",
        kind: "tab",
        title: "Example Closed Tab",
        tabCount: 1,
      },
    },
    onClick: action("clicked"),
    selected: false,
  },
};

export const Window: Story = {
  args: {
    item: {
      data: {
        sessionId: "2",
        kind: "window",
        title: "Example A / Example B / Example C",
        tabCount: 3,
      },
    },
    onClick: action("clicked"),
    selected: false,
  },
};
