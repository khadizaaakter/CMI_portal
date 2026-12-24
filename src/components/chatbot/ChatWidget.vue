<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { CloseOutlined, ExpandAltOutlined } from "@ant-design/icons-vue";

import ChatPanel from "@/components/chatbot/ChatPanel.vue";
import ChatRobot from "@/components/chatbot/ChatRobot.vue";
import { useChatbotStore } from "@/stores/chatbot";
import { useLoginStore } from "@/stores/login";

/* The round button at the bottom right of every page and the chat it opens.
   It sits beside RouterView in App.vue, so changing page keeps it open. */
const route = useRoute();
const store = useChatbotStore();
const login = useLoginStore();
const button = ref(null);

/* the AI Chatbot page is the same chat at full size */
const visible = () =>
  login.isLoggedIn &&
  login.can("chatbot-view") &&
  Boolean(route.name) &&
  route.name !== "login" &&
  !route.meta.chatbot;

const close = () => {
  store.open = false;
  button.value?.focus();
};

const onKeydown = (event) => {
  if (event.key === "Escape" && store.open && visible()) close();
};

onMounted(() => window.addEventListener("keydown", onKeydown));
onBeforeUnmount(() => window.removeEventListener("keydown", onKeydown));

/* leaves room under the page so the button never covers its last row */
watch(
  visible,
  (on) => document.body.classList.toggle("has-chat-button", on),
  { immediate: true }
);

/* the next person to sign in must not see this conversation */
watch(
  () => login.isLoggedIn,
  (on) => {
    if (!on) store.clear();
  }
);
</script>

<template>
  <div v-if="visible()" class="chat-widget">
    <transition name="chat-pop">
      <div v-if="store.open" id="chat-window" class="chat-window" role="dialog" aria-label="AI Chatbot">
        <ChatPanel>
          <template #actions>
            <RouterLink
              :to="{ name: 'chatbot' }"
              class="cb-icon-btn"
              title="Open full page"
              aria-label="Open full page"
            >
              <ExpandAltOutlined />
            </RouterLink>
            <button type="button" class="cb-icon-btn" title="Close" aria-label="Close chat" @click="close">
              <CloseOutlined />
            </button>
          </template>
        </ChatPanel>
      </div>
    </transition>

    <button
      ref="button"
      type="button"
      class="chat-button"
      :class="{ 'is-open': store.open }"
      :title="store.open ? 'Close chat' : 'Ask CMI'"
      :aria-label="store.open ? 'Close chat' : 'Open AI chatbot'"
      :aria-expanded="store.open"
      aria-controls="chat-window"
      @click="store.open = !store.open"
    >
      <CloseOutlined v-if="store.open" />
      <ChatRobot v-show="!store.open" />
    </button>
  </div>
</template>

<style scoped lang="scss">
.chat-widget {
  position: fixed;
  right: calc(24px + env(safe-area-inset-right, 0px));
  bottom: calc(24px + env(safe-area-inset-bottom, 0px));
  z-index: 50; /* above the page header, below the mobile menu */
}

.chat-button {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 72px;
  height: 72px;
  padding: 0;
  margin-left: auto;
  border: 0;
  border-radius: 50%;
  background: linear-gradient(145deg, #2196f3, #0d47a1);
  color: #fff;
  font-size: 28px;
  cursor: pointer;
  box-shadow: 0 12px 28px -8px rgba(13, 71, 161, 0.65);
  transition: transform 0.2s ease, box-shadow 0.2s ease;

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 16px 32px -8px rgba(13, 71, 161, 0.75);
  }

  &:focus-visible {
    outline: 3px solid #90caf9;
    outline-offset: 3px;
  }

  &.is-open {
    width: 58px;
    height: 58px;
    font-size: 20px;
  }
}

.chat-window {
  position: absolute;
  right: 0;
  bottom: 72px;
  width: 410px;
  height: min(640px, calc(100dvh - 120px));
  transform-origin: bottom right;
}

.chat-pop-enter-active,
.chat-pop-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}

.chat-pop-enter-from,
.chat-pop-leave-to {
  opacity: 0;
  transform: translateY(12px) scale(0.97);
}

/* phones: the chat covers the screen and is closed from its header */
@media (max-width: 640px) {
  .chat-widget {
    right: calc(16px + env(safe-area-inset-right, 0px));
    bottom: calc(16px + env(safe-area-inset-bottom, 0px));
  }

  .chat-window {
    position: fixed;
    inset: 0;
    width: auto;
    height: 100dvh;

    :deep(.cb-shell) {
      border: 0;
      border-radius: 0;
    }
  }

  .chat-button.is-open {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .chat-button,
  .chat-pop-enter-active,
  .chat-pop-leave-active {
    transition: none;
  }
}
</style>
