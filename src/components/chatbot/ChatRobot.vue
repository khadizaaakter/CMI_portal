<script setup>
import { onBeforeUnmount, onMounted, ref } from "vue";

import { ChatIcon } from "@/components/chatbot/icons";

/* The animated robot on the chat button: "Ai Robot Vector Art" by Abdul Latif,
   lottiefiles.com/free-animation/ai-robot-vector-art-uD5dnmVYlT (Lottie Simple License).
   Loaded after the page; until then, or if it can't load, the plain chat icon shows. */
const box = ref(null);
const ready = ref(false);
let animation = null;
let mounted = true;

onMounted(async () => {
  try {
    const [{ default: lottie }, { default: animationData }] = await Promise.all([
      import("lottie-web/build/player/lottie_light"),
      import("@/assets/lottie/chat-robot.json"),
    ]);
    if (!mounted) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    animation = lottie.loadAnimation({
      container: box.value,
      renderer: "svg",
      loop: !still,
      autoplay: !still,
      animationData,
    });
    if (still) animation.goToAndStop(0, true);
    ready.value = true;
  } catch {
    /* the plain icon stays */
  }
});

onBeforeUnmount(() => {
  mounted = false;
  animation?.destroy();
});
</script>

<template>
  <span class="chat-robot" aria-hidden="true">
    <ChatIcon v-if="!ready" />
    <span ref="box" class="chat-robot-box"></span>
  </span>
</template>

<style scoped>
.chat-robot {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
}

.chat-robot-box:empty {
  display: none;
}

.chat-robot-box {
  height: 84%;
  aspect-ratio: 682 / 902;
}
</style>
