import type { Meta, StoryObj } from "@storybook/react";
import { action } from "storybook/actions";
import { getDefaultSearchKeywords } from "@/services/storage/helper";

import SearchKeywordsPanel, {
  type SearchKeywordsPanelProps,
} from "./SearchKeywordsPanel";

const meta: Meta = {
  component: SearchKeywordsPanel,
};

export default meta;

type Story = StoryObj<SearchKeywordsPanelProps>;

export const Default: Story = {
  args: {
    keywords: getDefaultSearchKeywords(),
    onSave: async (next) => {
      action("save")(next);
      return true;
    },
    onBack: action("back"),
  },
};

export const Empty: Story = {
  args: {
    ...Default.args,
    keywords: [],
  },
};
