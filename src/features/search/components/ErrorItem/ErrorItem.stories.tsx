import type { Meta, StoryObj } from "@storybook/react";
import { action } from "storybook/actions";

import ErrorItem, { type ErrorItemProps } from "./ErrorItem";

const meta: Meta = {
  component: ErrorItem,
};

export default meta;

type Story = StoryObj<ErrorItemProps>;

export const Default: Story = {
  args: {
    message: "Search timed out",
    selected: false,
    onRetry: action("retry"),
  },
};
