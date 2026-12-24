<script setup>
import { RouterView } from "vue-router";

import ChatWidget from "@/components/chatbot/ChatWidget.vue";

/* fields must stand out on the pale page: a visible border and readable hint
   text (the hand-made search boxes use the same two colours) */
const fieldTokens = {
  colorBorder: "#6b96c9",
  colorTextPlaceholder: "#4f6b8a",
};

const themeConfig = {
  token: {
    colorPrimary: "#0D47A1",
    colorInfo: "#2196F3",
    colorLink: "#0D47A1",
    colorLinkHover: "#2196F3",
    borderRadius: 10,
    fontFamily: `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`,
  },
  components: {
    Input: fieldTokens,
    Select: fieldTokens,
    DatePicker: fieldTokens,
    Menu: {
      darkItemBg: "transparent",
      darkSubMenuItemBg: "transparent",
      darkItemSelectedBg: "#2196F3",
      darkItemHoverBg: "rgba(255, 255, 255, 0.12)",
      darkItemColor: "rgba(227, 242, 253, 0.78)",
      darkItemHoverColor: "#ffffff",
      darkItemSelectedColor: "#ffffff",
      itemBorderRadius: 10,
      itemMarginInline: 12,
      itemHeight: 44,
    },
    Layout: {
      headerBg: "#ffffff",
      bodyBg: "#F4F8FE",
      siderBg: "transparent",
    },
  },
};
</script>

<template>
  <a-config-provider :theme="themeConfig">
    <RouterView />
    <ChatWidget />
  </a-config-provider>
</template>
