<script setup>
import FileTypeIcon from "@/components/common/FileTypeIcon.vue";

/* radius and size are % of the panel's shorter side, so the rings scale with it */
const RINGS = [
  { radius: 20, size: 4.8, seconds: 40, start: -90, files: ["pdf", "xlsx", "docx"] },
  { radius: 32, size: 5.2, seconds: 60, start: -55, reverse: true, files: ["jpg", "png", "pptx", "csv"] },
  { radius: 44, size: 5.6, seconds: 80, start: -20, files: ["zip", "txt", "mp4", "mp3", "svg"] },
];

/* wide, still rings that carry the orbit across the rest of the page */
const ECHOES = [58, 76, 98, 124, 154];

const ringStyle = (ring) => ({
  "--radius": `${ring.radius}cqmin`,
  "--size": `max(18px, ${ring.size}cqmin)`,
  "--duration": `${ring.seconds}s`,
  "--direction": ring.reverse ? "reverse" : "normal",
});
</script>

<template>
  <div class="orbit-panel">
    <!-- decoration only, so screen readers skip it -->
    <div class="layer" aria-hidden="true">
      <span v-for="(radius, i) in ECHOES" :key="radius" class="echo"
        :style="{ '--radius': `${radius}cqmin`, opacity: 1 - i * 0.16 }"></span>
      <span class="halo"></span>

      <div v-for="ring in RINGS" :key="ring.radius" class="layer" :style="ringStyle(ring)">
        <span class="track"></span>
        <span v-for="(type, i) in ring.files" :key="type" class="orbit-item"
          :style="{ '--angle': `${(360 / ring.files.length) * i + ring.start}deg` }">
          <FileTypeIcon :type="type" />
        </span>
        <span v-for="(type, i) in ring.files" :key="`${type}-link`" class="link"
          :style="{ '--angle': `${(360 / ring.files.length) * i + ring.start}deg` }"></span>
      </div>
    </div>

    <div class="center">
      <slot />
    </div>
  </div>
</template>

<style scoped lang="scss">
.orbit-panel {
  position: relative;
  container-type: size;
}

.layer {
  position: absolute;
  inset: 0;
}

.echo,
.halo,
.link,
.track,
.orbit-item,
.center {
  position: absolute;
  top: 50%;
  left: 50%;
}

.echo {
  width: calc(var(--radius) * 2);
  height: calc(var(--radius) * 2);
  margin: calc(var(--radius) * -1) 0 0 calc(var(--radius) * -1);
  border-radius: 50%;
  border: 1px solid rgba(144, 202, 249, 0.13);
}

/* soft light breathing behind the centre */
.halo {
  width: 64cqmin;
  height: 64cqmin;
  margin: -32cqmin 0 0 -32cqmin;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(66, 165, 245, 0.42), rgba(66, 165, 245, 0.12) 45%, transparent 70%);
  animation: breathe 7s ease-in-out infinite;
}

/* line from the centre to a file, turning together with it */
.link {
  width: var(--radius);
  height: 1px;
  transform-origin: 0 50%;
  background: linear-gradient(90deg, transparent 35%, rgba(144, 202, 249, 0.4));
  transform: rotate(var(--angle));
  animation: link var(--duration) linear infinite var(--direction);
}

.track {
  width: calc(var(--radius) * 2);
  height: calc(var(--radius) * 2);
  margin: calc(var(--radius) * -1) 0 0 calc(var(--radius) * -1);
  border-radius: 50%;
  border: 1px solid rgba(144, 202, 249, 0.16);

  /* a streak of light travelling along the ring */
  &::after {
    content: "";
    position: absolute;
    inset: -1px;
    border-radius: inherit;
    background: conic-gradient(transparent 50%, rgba(144, 202, 249, 0.75) 92%, transparent);
    /* feathered on both sides so the arc has no jagged edge */
    -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 1.5px), transparent);
    mask: radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 1.5px), transparent);
    animation: streak calc(var(--duration) / 4) linear infinite var(--direction);
  }
}

.orbit-item {
  z-index: 1;
  will-change: transform;
  width: var(--size);
  height: calc(var(--size) * 1.24);
  margin: calc(var(--size) * -0.62) 0 0 calc(var(--size) * -0.5);
  /* resting place, used when motion is turned off */
  transform: rotate(var(--angle)) translateX(var(--radius)) rotate(calc(var(--angle) * -1));
  animation: orbit var(--duration) linear infinite var(--direction);
}

.center {
  z-index: 1;
  transform: translate(-50%, -50%);
}

@keyframes breathe {
  50% {
    opacity: 0.65;
    transform: scale(1.12);
  }
}

@keyframes link {
  to {
    transform: rotate(calc(var(--angle) + 360deg));
  }
}

@keyframes streak {
  to {
    transform: rotate(360deg);
  }
}

/* the last rotate cancels the first, which keeps each logo upright */
@keyframes orbit {
  from {
    transform: rotate(var(--angle)) translateX(var(--radius)) rotate(calc(var(--angle) * -1));
  }

  to {
    transform: rotate(calc(var(--angle) + 360deg)) translateX(var(--radius)) rotate(calc(var(--angle) * -1 - 360deg));
  }
}

@media (prefers-reduced-motion: reduce) {

  .halo,
  .link,
  .track::after,
  .orbit-item {
    animation: none;
  }
}
</style>
