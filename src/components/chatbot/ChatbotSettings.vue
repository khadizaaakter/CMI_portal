<script setup>
import { onBeforeUnmount, onMounted, reactive, ref } from "vue";
import { Modal, message } from "ant-design-vue";

import {
  chatbotOverview,
  clearChatbotCache,
  saveChatbotSettings,
  startIngest,
  stepIngest,
  stopIngest,
} from "@/api/chatbot";
import { listStudies } from "@/api/cmi";
import { errorMessage } from "@/utilities/api";

const emit = defineEmits(["summary"]);

const pipeline = ref(null);
const cache = ref(null);
const saved = ref(null); // settings as stored
const form = reactive({ openai_api_key: "" });
const loadError = ref("");
const busy = ref(false);
const saving = ref(false);

const PROVIDERS = [
  { value: "openai", label: "OpenAI" },
  { value: "ollama", label: "Ollama" },
];

const showSettings = (settings) => {
  saved.value = settings;
  const { openai_api_key_set, openai_api_key_masked, ...fields } = settings;
  Object.assign(form, fields, { openai_api_key: "" });
};

const showSummary = () =>
  emit("summary", `${saved.value.llm_provider} · ${cache.value.entries} cached`);

const load = async () => {
  loadError.value = "";
  try {
    const overview = await chatbotOverview();
    pipeline.value = overview.pipeline;
    cache.value = overview.cache;
    showSettings(overview.settings);
    showSummary();
    work();
  } catch (error) {
    loadError.value = errorMessage(error, "Could not load the chatbot settings");
  }
};

/* ---------- ingest ---------- */

const max = ref(null);
const studyId = ref(undefined);
const studyOptions = ref([]);
let mounted = true;
let working = false;

const running = () => Boolean(pipeline.value?.job.running);

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/* The server indexes for a few seconds per call, so this screen keeps calling
   while a run is on. Leaving pauses it; coming back carries on. */
const work = async () => {
  if (working) return;
  working = true;
  let failures = 0;
  while (mounted && running()) {
    const before = pipeline.value.job.files;
    try {
      pipeline.value = await stepIngest();
      failures = 0;
      /* another window is doing the work: just watch */
      if (running() && pipeline.value.job.files === before) await wait(3000);
    } catch (error) {
      if (++failures === 3) {
        message.error(errorMessage(error, "Ingest interrupted. Reload the page to continue."));
        break;
      }
      await wait(4000);
    }
  }
  working = false;
  if (mounted && !running()) refreshCache();
};

const ingest = async (mode) => {
  busy.value = true;
  try {
    pipeline.value = await startIngest(mode, { max: max.value, studyId: studyId.value });
    if (!running()) message.info(pipeline.value.job.message);
    work();
  } catch (error) {
    message.error(errorMessage(error, "Could not start the ingest"));
  } finally {
    busy.value = false;
  }
};

const stop = async () => {
  try {
    pipeline.value = await stopIngest();
  } catch (error) {
    message.error(errorMessage(error));
  }
};

let searchId = 0;
let searchTimer = null;
const searchStudies = (text) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(async () => {
    const current = ++searchId;
    try {
      const { items } = await listStudies({ search: text.trim(), per_page: 20 });
      if (current !== searchId) return;
      studyOptions.value = items.map((s) => ({ value: s.id, label: s.topic }));
    } catch (error) {
      message.error(errorMessage(error));
    }
  }, 300);
};

const stages = () => {
  const { job, documents, chunks } = pipeline.value;
  return [
    { name: "Read", value: job.files, note: job.total ? `of ${job.total} files · library ${documents}` : `files · library ${documents}` },
    { name: "Chunk", value: job.chunks, note: "chunks this run" },
    { name: "Index", value: job.indexed, note: `indexed · collection ${chunks.toLocaleString()}` },
  ];
};

const PROBLEM_LABELS = {
  failed: "Could not be read",
  empty: "No text",
  unsupported: "Not readable",
  skipped: "Skipped",
};

/* ---------- cache ---------- */

const refreshCache = async () => {
  try {
    cache.value = (await chatbotOverview()).cache;
    showSummary();
  } catch (error) {
    message.error(errorMessage(error));
  }
};

const clearCache = () =>
  Modal.confirm({
    title: "Clear all cached answers?",
    content: "Repeated questions will get a fresh answer from the AI model.",
    okText: "Clear cache",
    onOk: async () => {
      try {
        cache.value = await clearChatbotCache();
        showSummary();
      } catch (error) {
        message.error(errorMessage(error));
      }
    },
  });

const cacheStats = () => [
  { label: "Entries", value: cache.value.entries },
  { label: "Hits", value: cache.value.hits },
  { label: "TTL", value: `${Math.round(cache.value.ttl_sec / 86400)} days` },
  { label: "Status", value: cache.value.enabled ? "On" : "Off" },
];

/* ---------- settings ---------- */

const save = async () => {
  saving.value = true;
  try {
    const overview = await saveChatbotSettings({ ...form });
    pipeline.value = overview.pipeline;
    cache.value = overview.cache;
    showSettings(overview.settings);
    showSummary();
    message.success("Settings saved");
  } catch (error) {
    message.error(errorMessage(error, "Could not save the settings"));
  } finally {
    saving.value = false;
  }
};

onMounted(load);
onBeforeUnmount(() => {
  mounted = false;
  clearTimeout(searchTimer);
});
</script>

<template>
  <div v-if="loadError" class="cb-banner is-error">
    {{ loadError }}
    <button type="button" class="cb-btn" @click="load">Try again</button>
  </div>
  <div v-else-if="!saved" class="cb-loading"><a-spin /></div>

  <form v-else class="cb-grid" @submit.prevent="save">
    <section class="cb-card">
      <div class="cb-card-head">
        <h3>Pipeline</h3>
        <span class="cb-job" :class="{ 'is-running': running(), 'is-error': pipeline.job.error }">
          {{ running() ? "Running" : "Idle" }} · {{ pipeline.job.message }}
        </span>
      </div>
      <div class="cb-stages">
        <article
          v-for="stage in stages()"
          :key="stage.name"
          class="cb-stage"
          :class="{ 'is-active': running() || stage.value }"
        >
          <h4>{{ stage.name }}</h4>
          <p class="cb-stage-value">{{ stage.value }}</p>
          <p class="cb-muted">{{ stage.note }}</p>
        </article>
      </div>
      <p v-if="running()" class="cb-hint">
        Keep this page open: the ingest pauses when you leave and continues when you come back.
      </p>
      <p v-else-if="pipeline.waitingDocuments" class="cb-hint">
        {{ pipeline.waitingDocuments }} file(s) are not indexed yet. Use New files to add them.
      </p>
      <p v-if="pipeline.staleChunks && !running()" class="cb-hint is-warn">
        {{ pipeline.staleChunks.toLocaleString() }} chunks were made with another embed model.
        Re-index so they can be searched by meaning.
      </p>
      <details v-if="pipeline.problems.length" class="cb-problems">
        <summary>{{ pipeline.problems.length }} file(s) without text for the chatbot</summary>
        <ul>
          <li v-for="p in pipeline.problems" :key="p.id">
            <strong>{{ p.name }}</strong>
            <span class="cb-muted">{{ PROBLEM_LABELS[p.status] }}: {{ p.error }}</span>
          </li>
        </ul>
      </details>
    </section>

    <div class="cb-columns">
      <div class="cb-stack">
        <section class="cb-card">
          <div class="cb-card-head"><h3>Ingest</h3></div>
          <div class="cb-row">
            <label class="cb-max">
              <span>Max</span>
              <input v-model.number="max" type="number" min="1" placeholder="All" :disabled="running()" />
            </label>
            <button type="button" class="cb-btn is-primary" :disabled="busy || running()" @click="ingest('new')">
              New files
            </button>
            <button type="button" class="cb-btn" title="Read every file again" :disabled="busy || running()" @click="ingest('full')">
              Full ingest
            </button>
            <button v-if="running()" type="button" class="cb-btn" @click="stop">Stop</button>
            <button
              v-else
              type="button"
              class="cb-btn"
              title="Index the stored text again, for example after changing the embed model"
              :disabled="busy"
              @click="ingest('reindex')"
            >
              Re-index
            </button>
          </div>
          <div class="cb-row">
            <a-select
              v-model:value="studyId"
              class="cb-study"
              show-search
              allow-clear
              placeholder="Pick one study"
              aria-label="Study to ingest"
              :filter-option="false"
              :options="studyOptions"
              :disabled="running()"
              @focus="studyOptions.length || searchStudies('')"
              @search="searchStudies"
            />
            <button type="button" class="cb-btn" :disabled="busy || running() || !studyId" @click="ingest('study')">
              Ingest
            </button>
          </div>
          <label class="cb-toggle is-plain">
            <input v-model="form.include_spreadsheets" type="checkbox" />
            <span>
              <strong>Include spreadsheets (xlsx, csv)</strong>
              <span class="cb-muted">
                These can be raw survey data with respondents' names, which would be sent to the AI provider
              </span>
            </span>
          </label>
        </section>

        <section class="cb-card">
          <div class="cb-card-head"><h3>Ratings</h3></div>
          <label class="cb-toggle">
            <input v-model="form.feedback_enabled" type="checkbox" />
            <span>
              <strong>Enable chat ratings</strong>
              <span class="cb-muted">Show star ratings under assistant replies</span>
            </span>
          </label>
        </section>
      </div>

      <section class="cb-card">
        <div class="cb-card-head"><h3>LLM</h3></div>
        <label class="cb-field">
          <span>Provider</span>
          <a-select v-model:value="form.llm_provider" :options="PROVIDERS" />
        </label>
        <template v-if="form.llm_provider === 'openai'">
          <label class="cb-field">
            <span>API key{{ saved.openai_api_key_set ? ` (${saved.openai_api_key_masked})` : "" }}</span>
            <a-input
              v-model:value="form.openai_api_key"
              type="password"
              autocomplete="new-password"
              :placeholder="saved.openai_api_key_set ? 'Leave blank to keep' : 'sk-…'"
            />
          </label>
          <div class="cb-pair">
            <label class="cb-field">
              <span>Chat</span>
              <a-input v-model:value="form.openai_chat_model" />
            </label>
            <label class="cb-field">
              <span>Embed</span>
              <a-input v-model:value="form.openai_embed_model" />
            </label>
          </div>
        </template>
        <template v-else>
          <label class="cb-field">
            <span>Ollama URL</span>
            <a-input v-model:value="form.ollama_base_url" />
          </label>
          <div class="cb-pair">
            <label class="cb-field">
              <span>Chat</span>
              <a-input v-model:value="form.ollama_chat_model" />
            </label>
            <label class="cb-field">
              <span>Embed</span>
              <a-input v-model:value="form.ollama_embed_model" />
            </label>
          </div>
        </template>
      </section>
    </div>

    <section class="cb-card">
      <div class="cb-card-head"><h3>Answer cache</h3></div>
      <div class="cb-cache">
        <div v-for="stat in cacheStats()" :key="stat.label">
          <span class="cb-cache-value">{{ stat.value }}</span>
          <span class="cb-cache-label">{{ stat.label }}</span>
        </div>
      </div>
      <div class="cb-row">
        <button type="button" class="cb-btn is-narrow" :disabled="!cache.entries" @click="clearCache">
          Clear cache
        </button>
        <button type="button" class="cb-btn is-narrow is-ghost" @click="refreshCache">Refresh</button>
      </div>
    </section>

    <div class="cb-save">
      <p>Saves LLM provider, models, chat ratings and the spreadsheet option.</p>
      <button type="submit" class="cb-btn is-primary is-narrow" :disabled="saving">
        {{ saving ? "Saving…" : "Save settings" }}
      </button>
    </div>
  </form>
</template>
