import type { Meta, StoryObj } from "@storybook/react";
import { action } from "storybook/actions";

import CopyItem, { type CopyItemProps } from "./CopyItem";

const meta: Meta = {
  component: CopyItem,
};

export default meta;

type Story = StoryObj<CopyItemProps>;

export const Default: Story = {
  args: {
    item: {
      data: {
        label: "UUID",
        value: "3f2b8c1e-6a4d-4e2f-9b7a-1c5d8e0f2a3b",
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
        label: "Base64",
        value: "aGVsbG8gd29ybGQ=",
      },
    },
    selected: true,
    onClick: action("clicked"),
  },
};
