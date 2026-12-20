import type { Meta, StoryObj } from "@storybook/react";
import { action } from "storybook/actions";

import CommandItem, { type CommandItemProps } from "./CommandItem";

const meta: Meta = {
  component: CommandItem,
};

export default meta;

type Story = StoryObj<CommandItemProps>;

export const Default: Story = {
  args: {
    item: {
      data: {
        label: "Open keyboard shortcut settings",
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
        label: "Open keyboard shortcut settings",
      },
    },
    selected: true,
    onClick: action("clicked"),
  },
};
