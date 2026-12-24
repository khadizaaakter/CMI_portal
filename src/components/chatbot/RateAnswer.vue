<script setup>
import { ref } from "vue";

import { rateAnswer } from "@/api/chatbot";
import { errorMessage } from "@/utilities/api";

const props = defineProps({
  /* a store message; the rating is kept on it so it survives page changes */
  message: { type: Object, required: true },
});

const rating = ref(props.message.rating || 0);
const comment = ref(props.message.ratingComment || "");
const saving = ref(false);
const error = ref("");

const save = async () => {
  saving.value = true;
  error.value = "";
  try {
    await rateAnswer(props.message.id, rating.value, comment.value.trim());
    Object.assign(props.message, { rating: rating.value, ratingComment: comment.value.trim() });
  } catch (e) {
    error.value = errorMessage(e, "Could not save the rating");
  } finally {
    saving.value = false;
  }
};
</script>

<template>
  <div class="cb-meta">
    <span class="cb-meta-label">Rate this answer</span>
    <div class="cb-stars" role="group" aria-label="Rating">
      <button
        v-for="n in 5"
        :key="n"
        type="button"
        :class="{ 'is-on': rating >= n }"
        :aria-label="`${n} star${n === 1 ? '' : 's'}`"
        :aria-pressed="rating === n"
        :disabled="saving"
        @click="rating = n"
      >
        ★
      </button>
    </div>
    <template v-if="rating">
      <textarea
        v-model="comment"
        class="cb-rate-comment"
        rows="2"
        maxlength="1000"
        placeholder="Optional comment"
        aria-label="Comment"
        :disabled="saving"
      ></textarea>
      <div class="cb-rate-actions">
        <button type="button" class="cb-btn" :disabled="saving" @click="save">
          {{ saving ? "Saving…" : message.rating ? "Update rating" : "Submit rating" }}
        </button>
        <span v-if="message.rating" class="cb-muted">Saved</span>
      </div>
    </template>
    <p v-if="error" class="cb-error-text">{{ error }}</p>
  </div>
</template>
