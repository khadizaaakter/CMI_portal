<script setup>
/* "Found in" and "Related" under an answer; used by the chat and its history */
defineProps({
  sources: { type: Array, default: () => [] },
  related: { type: Array, default: () => [] },
  /* history shows follow-up questions as plain labels */
  readonly: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
});

defineEmits(["ask"]);

const studyRoute = ({ businessId, studyId }) => ({
  name: "study-detail",
  params: { businessId, id: studyId },
});
</script>

<template>
  <div v-if="sources.length" class="cb-meta">
    <span class="cb-meta-label">Found in</span>
    <ul class="cb-found">
      <li v-for="s in sources" :key="s.studyId">
        <RouterLink :to="studyRoute(s)" class="cb-found-link">
          <span class="cb-found-title">{{ s.title }}</span>
          <span class="cb-found-detail">{{ s.detail }}</span>
        </RouterLink>
        <p v-if="s.snippet" class="cb-found-snippet">{{ s.snippet }}</p>
      </li>
    </ul>
  </div>

  <div v-if="related.length" class="cb-meta">
    <span class="cb-meta-label">Related</span>
    <div class="cb-chips">
      <template v-for="(item, i) in related" :key="i">
        <RouterLink
          v-if="item.kind === 'study'"
          :to="studyRoute(item)"
          class="cb-chip is-study"
          title="Open study"
        >
          <span class="cb-chip-kind">Study</span>
          <span>{{ item.label }}</span>
        </RouterLink>
        <span v-else-if="readonly" class="cb-chip is-static">
          <span class="cb-chip-kind">Ask</span>
          <span>{{ item.label }}</span>
        </span>
        <button
          v-else
          type="button"
          class="cb-chip"
          title="Ask this next"
          :disabled="disabled"
          @click="$emit('ask', item.query)"
        >
          <span class="cb-chip-kind">Ask</span>
          <span>{{ item.label }}</span>
        </button>
      </template>
    </div>
  </div>
</template>
