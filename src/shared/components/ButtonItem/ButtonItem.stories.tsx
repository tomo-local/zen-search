import type { Meta, StoryObj } from "@storybook/react";
import clsx from "clsx";
import { action } from "storybook/actions";

import ButtonItem, {
  type ButtonItemProps,
  defaultClassName,
} from "./ButtonItem";

const meta: Meta = {
  component: ButtonItem,
};

export default meta;

type Story = StoryObj<ButtonItemProps>;

export const Default: Story = {
  args: {
    className: clsx(
      defaultClassName.bg,
      defaultClassName.text,
      defaultClassName.border,
      defaultClassName.hover,
    ),
    onClick: action("clicked"),
    children: "Result Item",
    selected: false,
  },
};
