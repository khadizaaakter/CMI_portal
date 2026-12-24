<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { EditOutlined } from "@ant-design/icons-vue";

import "@/assets/css/chatbot.scss";
import AnswerDetails from "@/components/chatbot/AnswerDetails.vue";
import RateAnswer from "@/components/chatbot/RateAnswer.vue";
import RichText from "@/components/chatbot/RichText";
import { SendIcon, SpeakerIcon } from "@/components/chatbot/icons";
import { useChatbotStore } from "@/stores/chatbot";

/* the chat itself; the page and the floating window put their own buttons in #actions */
const store = useChatbotStore();

const GREETING =
  "Ask about CMI studies: what was researched, when, for which brand, and what the briefs, proposals and final reports say.";

const input = ref("");
const list = ref(null);
const box = ref(null);

/* ---------- header ---------- */

const statusTone = () => {
  if (store.status === null) return "wait";
  if (!store.status) return "bad";
  return store.status.chunks ? "ok" : "warn";
};

const statusText = () => {
  if (store.status === null) return "Connecting…";
  if (!store.status) return "Chatbot offline";
  const { chunks, studies } = store.status;
  return chunks
    ? `${chunks.toLocaleString()} chunks`
    : `${studies.toLocaleString()} studies, files not ingested yet`;
};

const lastIngest = () => {
  if (!store.status?.chunks || !store.status.lastIngestAt) return "";
  const date = new Date(store.status.lastIngestAt);
  return date.toLocaleString(undefined, {
    year: date.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

/* ---------- asking ---------- */

const scrollToEnd = async (behavior = "smooth") => {
  await nextTick();
  list.value?.scrollTo({ top: list.value.scrollHeight, behavior });
};

/* a finished answer is shown from its question down, not from its last line */
const scrollToAnswer = async () => {
  await nextTick();
  const question = [...list.value.querySelectorAll(".is-user")].pop();
  const top = question.getBoundingClientRect().top - list.value.getBoundingClientRect().top;
  list.value.scrollBy({ top: top - 12, behavior: "smooth" });
};

watch(
  () => [store.messages.length, store.loading],
  () => (store.messages.at(-1)?.role === "assistant" ? scrollToAnswer() : scrollToEnd())
);

/* the box grows with its text up to the CSS max-height */
const fitBox = () => {
  if (!box.value) return;
  box.value.style.height = "auto";
  box.value.style.height = `${box.value.scrollHeight + 2}px`;
};

const ask = async (text) => {
  if (!text.trim() || store.loading) return;
  stopSpeaking();
  await store.ask(text);
  box.value?.focus({ preventScroll: true });
};

const submit = () => {
  const text = input.value;
  if (!text.trim() || store.loading) return;
  input.value = "";
  nextTick(fitBox);
  ask(text);
};

/* isComposing: Enter that only confirms a word in a Bangla keyboard */
const onEnter = (event) => {
  if (event.shiftKey || event.isComposing) return;
  event.preventDefault();
  submit();
};

const newChat = () => {
  stopSpeaking();
  store.newChat();
};

/* ---------- read aloud ---------- */

const speech = "speechSynthesis" in window ? window.speechSynthesis : null;
const speaking = ref(null);

const stopSpeaking = () => {
  speaking.value = null;
  speech?.cancel();
};

const toggleSpeak = (key, text) => {
  const wasSpeaking = speaking.value === key;
  stopSpeaking();
  if (wasSpeaking) return;

  const utterance = new SpeechSynthesisUtterance(text.replace(/[*`#]/g, ""));
  utterance.lang = /[\u0980-\u09ff]/.test(text) ? "bn-BD" : "en-US";
  const language = utterance.lang.slice(0, 2);
  const voice = speech.getVoices().find((v) => v.lang.toLowerCase().startsWith(language));
  if (voice) utterance.voice = voice;
  utterance.onend = utterance.onerror = () => {
    if (speaking.value === key) speaking.value = null;
  };
  speaking.value = key;
  speech.speak(utterance);
};

onMounted(() => {
  store.loadStatus();
  scrollToEnd("auto");
  /* on touch screens focusing would pop the keyboard up over the chat */
  if (window.matchMedia("(hover: hover)").matches) box.value?.focus({ preventScroll: true });
});

onBeforeUnmount(stopSpeaking);
</script>

<template>
  <section class="cb-shell" aria-label="AI Chatbot">
    <header class="cb-header">
      <div class="cb-header-main">
        <h2>Ask CMI</h2>
        <p class="cb-status">
          <span class="cb-dot" :class="`is-${statusTone()}`"></span>
          <span>{{ statusText() }}</span>
          <template v-if="lastIngest()">
            <span aria-hidden="true">·</span>
            <span>Last ingest {{ lastIngest() }}</span>
          </template>
        </p>
      </div>
      <button
        v-if="store.messages.length"
        type="button"
        class="cb-icon-btn"
        title="New chat"
        aria-label="New chat"
        @click="newChat"
      >
        <EditOutlined />
      </button>
      <slot name="actions"></slot>
    </header>

    <div ref="list" class="cb-messages" aria-live="polite">
      <article class="cb-bubble is-assistant">
        <RichText :text="GREETING" />
        <div v-if="speech" class="cb-bubble-actions">
          <button
            type="button"
            class="cb-speak"
            :class="{ 'is-on': speaking === 'greeting' }"
            :aria-label="speaking === 'greeting' ? 'Stop reading aloud' : 'Read aloud'"
            @click="toggleSpeak('greeting', GREETING)"
          >
            <span v-if="speaking === 'greeting'" class="cb-stop"></span>
            <SpeakerIcon v-else />
          </button>
        </div>
      </article>

      <article
        v-for="(m, i) in store.messages"
        :key="i"
        class="cb-bubble"
        :class="`is-${m.role}`"
      >
        <template v-if="m.role === 'assistant'">
          <RichText :text="m.content" />
          <div v-if="m.cached || speech" class="cb-bubble-actions">
            <span v-if="m.cached" class="cb-instant" title="Returned from the answer cache">
              Instant
            </span>
            <button
              v-if="speech"
              type="button"
              class="cb-speak"
              :class="{ 'is-on': speaking === i }"
              :aria-label="speaking === i ? 'Stop reading aloud' : 'Read aloud'"
              @click="toggleSpeak(i, m.content)"
            >
              <span v-if="speaking === i" class="cb-stop"></span>
              <SpeakerIcon v-else />
            </button>
          </div>
          <AnswerDetails
            :sources="m.sources"
            :related="m.related"
            :disabled="store.loading"
            @ask="ask"
          />
          <RateAnswer v-if="store.status?.feedbackEnabled" :message="m" />
        </template>
        <p v-else>{{ m.content }}</p>
      </article>

      <article v-if="store.loading" class="cb-bubble is-assistant is-thinking">
        <p>Searching CMI studies…</p>
      </article>
    </div>

    <div v-if="store.error" class="cb-banner is-error" role="alert">{{ store.error }}</div>

    <form class="cb-composer" autocomplete="off" @submit.prevent="submit">
      <textarea
        ref="box"
        v-model="input"
        rows="1"
        maxlength="2000"
        placeholder="Ask CMI"
        aria-label="Ask a question"
        enterkeyhint="send"
        @input="fitBox"
        @keydown.enter="onEnter"
      ></textarea>
      <button
        type="submit"
        class="cb-send"
        aria-label="Send"
        :disabled="store.loading || !input.trim()"
      >
        <SendIcon />
        <span>Send</span>
      </button>
    </form>
  </section>
</template>
