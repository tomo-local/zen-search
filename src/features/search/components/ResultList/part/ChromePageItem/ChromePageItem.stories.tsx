import type { Meta, StoryObj } from "@storybook/react";
import { action } from "storybook/actions";

import ChromePageItem, { type ChromePageItemProps } from "./ChromePageItem";

const meta: Meta = {
  component: ChromePageItem,
};

export default meta;

type Story = StoryObj<ChromePageItemProps>;

export const Default: Story = {
  args: {
    item: {
      data: {
        title: "Settings",
        url: "chrome://settings",
      },
    },
    selected: false,
    onClick: action("clicked"),
  },
};

export const Selected: Story = {
  args: {
    item: {
      data: {
        title: "Extension keyboard shortcuts",
        url: "chrome://extensions/shortcuts",
      },
    },
    selected: true,
    onClick: action("clicked"),
  },
};
