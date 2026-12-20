import type { Meta, StoryObj } from "@storybook/react";
import { action } from "storybook/actions";

import TabItem, { type TabItemProps } from "./TabItem";

const meta: Meta = {
  component: TabItem,
};

export default meta;

type Story = StoryObj<TabItemProps>;

export const Default: Story = {
  args: {
    item: {
      data: {
        id: 1,
        title:
          "あ\nあああああああああああああああああああああああああああああああああああああああああああああああああああああああああああああ",
        url: "https://example.com",
        favIconUrl:
          "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Ccircle cx='8' cy='8' r='8' fill='%2394a3b8'/%3E%3C/svg%3E",
      },
    },
    onClick: action("onClick"),
    onCloseTab: action("onCloseTab"),
    selected: false,
  },
};

export const Selected: Story = {
  args: {
    ...Default.args,
    selected: true,
  },
};

export const InOtherWindow: Story = {
  args: {
    ...Default.args,
    item: {
      data: {
        id: 2,
        title: "Example Domain",
        url: "https://example.com",
        windowNumber: 2,
      },
    },
  },
};

/** Shift+↑/↓ で選んだ行（枠とチェックの印） */
export const Marked: Story = {
  args: {
    ...Default.args,
    marked: true,
  },
};

/** 固定・ミュート・音を出している状態の印 */
export const WithStates: Story = {
  args: {
    ...Default.args,
    item: {
      data: {
        ...(Default.args?.item?.data as TabItemProps["item"]["data"]),
        title: "Pinned and muted tab",
        pinned: true,
        mutedInfo: { muted: true },
      },
    },
  },
};

export const Audible: Story = {
  args: {
    ...Default.args,
    item: {
      data: {
        ...(Default.args?.item?.data as TabItemProps["item"]["data"]),
        title: "Tab playing audio",
        audible: true,
      },
    },
  },
};
