<script setup>
import { ref } from "vue";
import { useRoute } from "vue-router";

import "@/assets/css/chatbot.scss";
import MainLayout from "@/components/layouts/main_layout.vue";
import ChatbotHistory from "@/components/chatbot/ChatbotHistory.vue";
import ChatbotSettings from "@/components/chatbot/ChatbotSettings.vue";
import ChatPanel from "@/components/chatbot/ChatPanel.vue";
import { ChatIcon, GearIcon } from "@/components/chatbot/icons";
import { can } from "@/utilities/permissions";

const route = useRoute();

const isAdmin = () => route.name === "chatbot-admin";

const tab = ref("settings"); // settings | history
const summary = ref(""); // "openai · 46 cached"

/* Ant Design fields in the chatbot's font and size; colours come from App.vue */
const theme = {
  token: {
    controlHeight: 38,
    fontSize: 15,
    fontFamily: '"DM Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif',
  },
};
</script>

<template>
  <MainLayout title="AI Chatbot">
    <div class="cb-page" :class="{ 'is-admin': isAdmin() }">
      <!-- chat | admin, only for those who have both -->
      <nav v-if="can('chatbot-admin')" class="cb-switch" aria-label="AI Chatbot">
        <RouterLink :to="{ name: 'chatbot' }" :class="{ 'is-on': !isAdmin() }" title="Chat" aria-label="Chat">
          <ChatIcon />
        </RouterLink>
        <RouterLink :to="{ name: 'chatbot-admin' }" :class="{ 'is-on': isAdmin() }" title="Admin" aria-label="Admin">
          <GearIcon />
        </RouterLink>
      </nav>

      <ChatPanel v-if="!isAdmin()" :class="{ 'has-switch': can('chatbot-admin') }" />

      <section v-else class="cb-shell cb-admin">
        <header class="cb-header has-switch">
          <div class="cb-header-main">
            <p class="cb-eyebrow">Admin</p>
            <h2>{{ tab === "history" ? "History" : "Admin" }}</h2>
          </div>
          <span v-if="summary && tab === 'settings'" class="cb-pill">{{ summary }}</span>
        </header>

        <div class="cb-admin-body">
          <div class="cb-tabs" role="tablist" aria-label="Admin sections">
            <button type="button" role="tab" :aria-selected="tab === 'settings'" @click="tab = 'settings'">
              Ingest &amp; settings
            </button>
            <button type="button" role="tab" :aria-selected="tab === 'history'" @click="tab = 'history'">
              Chat history
            </button>
          </div>
          <a-config-provider :theme="theme">
            <ChatbotSettings v-if="tab === 'settings'" @summary="summary = $event" />
            <ChatbotHistory v-else />
          </a-config-provider>
        </div>
      </section>
    </div>
  </MainLayout>
</template>
