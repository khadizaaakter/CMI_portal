import { defineStore } from "pinia";

import { askChatbot, chatbotStatus } from "@/api/chatbot";
import { errorMessage } from "@/utilities/api";

/**
 * The running conversation. It lives here so the floating chat and the
 * AI Chatbot page show the same one, and it survives moving between pages.
 * Not persisted: a reload or sign-out starts fresh.
 */
const blank = () => ({
  messages: [],
  sessionId: null,
  loading: false,
  error: "",
  /* null until loaded; false when the API can't be reached */
  status: null,
  /* the floating window */
  open: false,
});

export const useChatbotStore = defineStore("chatbotStore", {
  state: blank,

  actions: {
    async loadStatus() {
      try {
        this.status = await chatbotStatus();
      } catch {
        this.status = false;
      }
    },

    async ask(text) {
      const question = text.trim();
      if (!question || this.loading) return;

      this.error = "";
      this.loading = true;
      this.messages.push({ role: "user", content: question });
      /* "New chat" or signing out while waiting: the late answer is dropped */
      const conversation = this.messages;

      try {
        const reply = await askChatbot(question, this.sessionId);
        if (this.messages !== conversation) return;
        this.sessionId = reply.sessionId;
        if (this.status) this.status.feedbackEnabled = reply.feedbackEnabled;
        this.messages.push({
          role: "assistant",
          content: reply.answer,
          id: reply.messageId,
          sources: reply.sources,
          related: reply.related,
          cached: reply.cached,
        });
      } catch (error) {
        if (this.messages !== conversation) return;
        this.error = errorMessage(error, "Could not get an answer");
      } finally {
        if (this.messages === conversation) this.loading = false;
      }
    },

    newChat() {
      Object.assign(this, blank(), { status: this.status, open: this.open });
    },

    clear() {
      Object.assign(this, blank());
    },
  },
});
