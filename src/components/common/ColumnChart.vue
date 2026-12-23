<script setup>
/**
 * Single-series column chart (SVG, no chart library).
 * points: [{ label, value, tip? }] — label sits under the column, tip shows on hover.
 * color:  fill of the columns (one hue: a single series has no legend).
 */
import { onBeforeUnmount, onMounted, ref } from "vue";

const props = defineProps({
  points: { type: Array, default: () => [] },
  height: { type: Number, default: 200 },
  unit: { type: String, default: "" },
  color: { type: String, default: "#1565c0" },
});

/* viewBox width follows the real container width, so 1 unit = 1px and
   text/columns keep their size instead of scaling with the panel */
const root = ref(null);
const W = ref(600);
let observer = null;

onMounted(() => {
  const measure = () => {
    if (root.value) W.value = Math.max(240, Math.round(root.value.clientWidth));
  };
  measure();
  observer = new ResizeObserver(measure);
  observer.observe(root.value);
});

onBeforeUnmount(() => observer?.disconnect());

const PAD = { top: 22, right: 8, bottom: 26, left: 30 };
const hover = ref(null);
const hoverIndex = ref(-1);
const gradientId = `col-grad-${Math.random().toString(36).slice(2, 9)}`;

const plotH = () => props.height - PAD.top - PAD.bottom;
const plotW = () => W.value - PAD.left - PAD.right;

/* a "nice" top for the axis: 1, 2, 5 × 10^n */
const maxValue = () => {
  const max = Math.max(0, ...props.points.map((p) => p.value || 0));
  if (max <= 4) return 4;
  const pow = 10 ** Math.floor(Math.log10(max));
  const step = [1, 2, 5, 10].find((s) => s * pow >= max / 4) * pow;
  return Math.ceil(max / step) * step;
};

const ticks = () => {
  const top = maxValue();
  return [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(top * f));
};

const y = (v) => PAD.top + plotH() - (v / maxValue()) * plotH();

const slot = () => plotW() / Math.max(1, props.points.length);

/* the single highest month gets a direct label */
const peakIndex = () => {
  let best = -1;
  props.points.forEach((p, i) => {
    if ((p.value || 0) > 0 && (best < 0 || p.value > props.points[best].value)) best = i;
  });
  return best;
};

const bars = () =>
  props.points.map((p, i) => {
    const w = Math.min(36, slot() * 0.62);
    const x = PAD.left + slot() * i + (slot() - w) / 2;
    const top = y(p.value || 0);
    return { ...p, x, w, top, h: PAD.top + plotH() - top, cx: x + w / 2 };
  });

/* column with only the top corners rounded, anchored to the baseline */
const barPath = (b) => {
  if (b.h <= 0) return "";
  const r = Math.min(4, b.w / 2, b.h);
  const base = b.top + b.h;
  return `M${b.x},${base}V${b.top + r}Q${b.x},${b.top} ${b.x + r},${b.top}` +
    `H${b.x + b.w - r}Q${b.x + b.w},${b.top} ${b.x + b.w},${b.top + r}V${base}Z`;
};

const tipStyle = () =>
  hover.value
    ? {
        left: `${(hover.value.cx / W.value) * 100}%`,
        top: `${(hover.value.top / props.height) * 100}%`,
      }
    : {};

const enter = (b, i) => {
  hover.value = b;
  hoverIndex.value = i;
};

const leave = () => {
  hover.value = null;
  hoverIndex.value = -1;
};
</script>

<template>
  <div ref="root" class="column-chart" @mouseleave="leave">
    <svg
      :viewBox="`0 0 ${W} ${height}`"
      :height="height"
      role="img"
      :aria-label="points.map((p) => `${p.label}: ${p.value}`).join(', ')"
    >
      <defs>
        <linearGradient :id="gradientId" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" :stop-color="color" stop-opacity="1" />
          <stop offset="100%" :stop-color="color" stop-opacity="0.55" />
        </linearGradient>
      </defs>

      <!-- recessive grid + y labels -->
      <g v-for="t in ticks()" :key="t">
        <line
          :x1="PAD.left"
          :x2="W - PAD.right"
          :y1="y(t)"
          :y2="y(t)"
          class="grid"
          :class="{ base: t === 0 }"
        />
        <text :x="PAD.left - 6" :y="y(t) + 3" class="axis" text-anchor="end">
          {{ t }}
        </text>
      </g>

      <g v-for="(b, i) in bars()" :key="i">
        <!-- hover wash over the whole slot -->
        <rect
          v-if="hoverIndex === i"
          :x="PAD.left + slot() * i + 2"
          :y="PAD.top"
          :width="slot() - 4"
          :height="plotH()"
          rx="6"
          class="wash"
          :style="{ fill: color }"
        />
        <path
          :d="barPath(b)"
          class="bar"
          :style="{ fill: `url(#${gradientId})`, '--i': i }"
          :class="{ dim: hoverIndex >= 0 && hoverIndex !== i }"
        />
        <text
          v-if="i === peakIndex() && hoverIndex < 0"
          :x="b.cx"
          :y="b.top - 6"
          class="peak"
          text-anchor="middle"
        >
          {{ b.value }}
        </text>
        <text :x="b.cx" :y="height - 8" class="axis" text-anchor="middle">
          {{ b.label }}
        </text>
        <!-- hit target: the whole column slot, taller than the mark -->
        <rect
          :x="PAD.left + slot() * i"
          :y="PAD.top"
          :width="slot()"
          :height="plotH()"
          class="hit"
          @mouseenter="enter(b, i)"
        />
      </g>
    </svg>

    <div v-if="hover" class="tip" :style="tipStyle()">
      <strong>{{ hover.value }}</strong> {{ unit }}
      <span>{{ hover.tip || hover.label }}</span>
    </div>
  </div>
</template>

<style scoped lang="scss">
.column-chart {
  position: relative;
  width: 100%;

  svg {
    display: block;
    width: 100%;
    overflow: visible;
  }
}

.grid {
  stroke: var(--chart-grid, #edf3fb);
  stroke-width: 1;

  &.base {
    stroke: var(--chart-base, #cfdcec);
  }
}

.axis {
  font-size: 11px;
  fill: var(--chart-axis, #6b87a6);
  font-variant-numeric: tabular-nums;
}

.peak {
  font-size: 11px;
  font-weight: 700;
  fill: var(--chart-ink, #0d2f5e);
}

.wash {
  opacity: 0.08;
}

.bar {
  transform-box: fill-box;
  transform-origin: bottom;
  animation: grow 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) both;
  animation-delay: calc(var(--i) * 35ms);
  transition: opacity 0.15s ease;

  &.dim {
    opacity: 0.45;
  }
}

@keyframes grow {
  from {
    transform: scaleY(0);
  }
  to {
    transform: scaleY(1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .bar {
    animation: none;
  }
}

.hit {
  fill: transparent;
}

.tip {
  position: absolute;
  z-index: 2;
  transform: translate(-50%, calc(-100% - 8px));
  padding: 6px 10px;
  border-radius: 8px;
  background: var(--chart-tip, #0d2f5e);
  color: #fff;
  font-size: 12px;
  white-space: nowrap;
  pointer-events: none;
  box-shadow: 0 6px 16px -6px rgba(13, 47, 94, 0.5);

  span {
    display: block;
    font-size: 11px;
    opacity: 0.8;
  }
}
</style>
