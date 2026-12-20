import type { Meta, StoryObj } from "@storybook/react";
import { action } from "storybook/actions";

import OpenUrlItem, { type OpenUrlItemProps } from "./OpenUrlItem";

const meta: Meta = {
  component: OpenUrlItem,
};

export default meta;

type Story = StoryObj<OpenUrlItemProps>;

export const Default: Story = {
  args: {
    item: {
      data: {
        url: "https://github.com",
      },
    },
    selected: false,
    onClick: action("clicked"),
  },
};

export const Localhost: Story = {
  args: {
    item: {
      data: {
        url: "http://localhost:3000",
      },
    },
    selected: true,
    onClick: action("clicked"),
  },
};

export const KeywordSearch: Story = {
  args: {
    item: {
      data: {
        url: "https://github.com/search?q=react",
        label: "Search GitHub for “react”",
      },
    },
    selected: false,
    onClick: action("clicked"),
  },
};
