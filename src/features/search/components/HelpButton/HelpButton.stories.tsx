import type { Meta, StoryObj } from "@storybook/react";
import { action } from "storybook/actions";

import HelpButton, { type HelpButtonProps } from "./HelpButton";

const meta: Meta = {
  component: HelpButton,
};

export default meta;

type Story = StoryObj<HelpButtonProps>;

export const Default: Story = {
  args: {
    label: "Show keyboard shortcuts",
    pressed: false,
    onClick: action("clicked"),
  },
};
