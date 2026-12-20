import type { Meta, StoryObj } from "@storybook/react";

import HighlightedText, { type HighlightedTextProps } from "./HighlightedText";

const meta: Meta = {
  component: HighlightedText,
};

export default meta;

type Story = StoryObj<HighlightedTextProps>;

export const Default: Story = {
  args: {
    text: "React – A JavaScript library for building user interfaces",
    ranges: [{ start: 0, end: 5 }],
  },
};

export const SeveralWords: Story = {
  args: {
    text: "useEffect – React docs",
    ranges: [
      { start: 3, end: 9 },
      { start: 12, end: 17 },
    ],
  },
};

export const NoMatch: Story = {
  args: {
    text: "Plain title",
  },
};
