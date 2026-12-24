<script setup>
import { onMounted, ref } from "vue";

import { chatSession, chatSessions } from "@/api/chatbot";
import AnswerDetails from "@/components/chatbot/AnswerDetails.vue";
import RichText from "@/components/chatbot/RichText";
import { errorMessage } from "@/utilities/api";

const sessions = ref([]);
const total = ref(0);
const page = ref(1);
const loading = ref(false);
const error = ref("");

const selectedId = ref(null);
const detail = ref(null);

const when = (date) => (date ? new Date(date).toLocaleString() : "—");

const stars = (n) => "★".repeat(n) + "☆".repeat(5 - n);

const load = async (nextPage = 1) => {
  loading.value = true;
  error.value = "";
  try {
    const result = await chatSessions(nextPage);
    sessions.value = nextPage === 1 ? result.items : [...sessions.value, ...result.items];
    total.value = result.total;
    page.value = nextPage;
  } catch (e) {
    error.value = errorMessage(e, "Could not load the chat history");
  } finally {
    loading.value = false;
  }
};

const open = async (id) => {
  selectedId.value = id;
  detail.value = null;
  error.value = "";
  try {
    const session = await chatSession(id);
    if (selectedId.value === id) detail.value = session;
  } catch (e) {
    if (selectedId.value === id) error.value = errorMessage(e, "Could not load this chat");
  }
};

onMounted(() => load());
</script>

<template>
  <section class="cb-card cb-history">
    <div class="cb-card-head">
      <span class="cb-pill">{{ total }} session{{ total === 1 ? "" : "s" }}</span>
      <button type="button" class="cb-btn is-narrow" :disabled="loading" @click="load()">
        {{ loading ? "Loading…" : "Refresh" }}
      </button>
    </div>

    <div v-if="error" class="cb-banner is-error">{{ error }}</div>

    <div class="cb-history-layout" :class="{ 'has-selection': selectedId }">
      <aside class="cb-sessions" aria-label="Chat sessions">
        <p v-if="!sessions.length && !loading" class="cb-empty">
          <strong>No sessions yet</strong>Chats will appear here.
        </p>
        <button
          v-for="s in sessions"
          :key="s.id"
          type="button"
          class="cb-session"
          :class="{ 'is-active': s.id === selectedId }"
          @click="open(s.id)"
        >
          <span class="cb-session-preview">{{ s.preview }}</span>
          <span class="cb-muted">{{ s.user }} · {{ s.messageCount }} msg · {{ when(s.updatedAt) }}</span>
        </button>
        <button
          v-if="sessions.length < total"
          type="button"
          class="cb-btn is-ghost"
          :disabled="loading"
          @click="load(page + 1)"
        >
          Load more
        </button>
      </aside>

      <div class="cb-transcript">
        <button v-if="selectedId" type="button" class="cb-btn is-narrow is-ghost cb-back" @click="selectedId = null">
          ← Back to sessions
        </button>
        <p v-if="!selectedId" class="cb-empty">
          <strong>Select a session</strong>Open a chat to read its answers, sources and ratings.
        </p>
        <div v-else-if="!detail && !error" class="cb-loading"><a-spin /></div>
        <template v-else-if="detail">
          <p class="cb-muted cb-transcript-head">
            {{ detail.user }} · started {{ when(detail.createdAt) }} · {{ detail.messageCount }} messages
          </p>
          <article v-for="m in detail.messages" :key="m.id" class="cb-bubble" :class="`is-${m.role}`">
            <template v-if="m.role === 'assistant'">
              <RichText :text="m.content" />
              <div v-if="m.rating" class="cb-meta">
                <span class="cb-meta-label">User rating</span>
                <p class="cb-rating">{{ stars(m.rating) }} ({{ m.rating }}/5)</p>
                <p v-if="m.ratingComment">{{ m.ratingComment }}</p>
              </div>
              <AnswerDetails :sources="m.sources" :related="m.related" readonly />
            </template>
            <p v-else>{{ m.content }}</p>
          </article>
        </template>
      </div>
    </div>
  </section>
</template>
