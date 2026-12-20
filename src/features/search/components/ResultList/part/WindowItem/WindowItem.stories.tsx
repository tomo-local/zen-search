import type { Meta, StoryObj } from "@storybook/react";
import { action } from "storybook/actions";

import WindowItem, { type WindowItemProps } from "./WindowItem";

const meta: Meta = {
  component: WindowItem,
};

export default meta;

type Story = StoryObj<WindowItemProps>;

export const Default: Story = {
  args: {
    item: {
      title: "GitHub and 12 more tabs",
      data: { number: 2, current: false },
    },
    onClick: action("clicked"),
    selected: false,
  },
};

export const Current: Story = {
  args: {
    item: {
      title: "Example Domain",
      data: { number: 1, current: true },
    },
    onClick: action("clicked"),
    selected: false,
  },
};
