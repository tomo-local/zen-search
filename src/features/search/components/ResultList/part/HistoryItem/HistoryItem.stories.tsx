import type { Meta, StoryObj } from "@storybook/react";
import { action } from "storybook/actions";

import HistoryItem, { type HistoryItemProps } from "./HistoryItem";

const meta: Meta = {
  component: HistoryItem,
};

export default meta;

type Story = StoryObj<HistoryItemProps>;

export const Default: Story = {
  args: {
    item: {
      data: {
        id: "1",
        title: "Example History Item",
        url: "https://example.com",
      },
    },
    onClick: action("clicked"),
    selected: false,
  },
};

export const WithoutTitle: Story = {
  args: {
    item: {
      data: {
        id: "2",
        title: "",
        url: "https://example.com/some/page",
      },
    },
    onClick: action("clicked"),
    selected: false,
  },
};
