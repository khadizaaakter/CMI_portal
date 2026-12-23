<script setup>
/**
 * Donut with a legend (SVG, no chart library).
 * slices: [{ name, value, color }] — colour follows the entity, passed in by the caller.
 * The legend names every slice, so identity never rests on colour alone.
 */
import { ref } from "vue";

const props = defineProps({
  slices: { type: Array, default: () => [] },
  centerLabel: { type: String, default: "total" },
});

const R = 64; /* ring radius */
const STROKE = 22;
const C = 2 * Math.PI * R;
const GAP = 2; /* surface gap between slices, in px along the ring */
const hoverIndex = ref(-1);

const total = () => props.slices.reduce((n, s) => n + (s.value || 0), 0);

const pct = (v) => (total() ? Math.round((v / total()) * 100) : 0);

/* each slice as a dash on the ring, starting at 12 o'clock */
const arcs = () => {
  let offset = 0;
  const many = props.slices.filter((s) => s.value > 0).length > 1;
  return props.slices.map((s) => {
    const len = total() ? (s.value / total()) * C : 0;
    const dash = Math.max(0, len - (many ? GAP : 0));
    const arc = { ...s, dash, offset };
    offset += len;
    return arc;
  });
};

const centerValue = () =>
  hoverIndex.value >= 0 ? props.slices[hoverIndex.value]?.value : total();

const centerText = () =>
  hoverIndex.value >= 0 ? props.slices[hoverIndex.value]?.name : props.centerLabel;
</script>

<template>
  <div class="donut">
    <div class="ring-wrap">
      <svg viewBox="0 0 160 160" role="img" :aria-label="slices.map((s) => `${s.name}: ${s.value}`).join(', ')">
        <circle cx="80" cy="80" :r="R" class="track" :stroke-width="STROKE" />
        <circle
          v-for="(a, i) in arcs()"
          :key="a.name"
          cx="80"
          cy="80"
          :r="R"
          fill="none"
          class="slice"
          :class="{ dim: hoverIndex >= 0 && hoverIndex !== i }"
          :stroke="a.color"
          :stroke-width="hoverIndex === i ? STROKE + 6 : STROKE"
          :stroke-dasharray="`${a.dash} ${C - a.dash}`"
          :stroke-dashoffset="-a.offset"
          transform="rotate(-90 80 80)"
          @mouseenter="hoverIndex = i"
          @mouseleave="hoverIndex = -1"
        />
      </svg>
      <div class="center">
        <strong>{{ centerValue() }}</strong>
        <span>{{ centerText() }}</span>
      </div>
    </div>

    <ul class="legend">
      <li
        v-for="(s, i) in slices"
        :key="s.name"
        :class="{ active: hoverIndex === i }"
        @mouseenter="hoverIndex = i"
        @mouseleave="hoverIndex = -1"
      >
        <span class="swatch" :style="{ background: s.color }"></span>
        <span class="name">{{ s.name }}</span>
        <span class="value">{{ s.value }}</span>
        <span class="pct">{{ pct(s.value) }}%</span>
      </li>
    </ul>
  </div>
</template>

<style scoped lang="scss">
.donut {
  display: flex;
  align-items: center;
  gap: 18px;
  flex-wrap: wrap;
}

.ring-wrap {
  position: relative;
  width: 160px;
  height: 160px;
  flex-shrink: 0;
  margin-inline: auto;

  svg {
    width: 100%;
    height: 100%;
    animation: spin-in 0.7s cubic-bezier(0.2, 0.8, 0.2, 1) both;
  }
}

@keyframes spin-in {
  from {
    transform: rotate(-60deg) scale(0.85);
    opacity: 0;
  }
  to {
    transform: none;
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ring-wrap svg {
    animation: none;
  }
}

.track {
  fill: none;
  stroke: var(--chart-track, #f0f5fb);
}

.slice {
  cursor: default;
  transition: stroke-width 0.15s ease, opacity 0.15s ease;

  &.dim {
    opacity: 0.35;
  }
}

.center {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 0 34px;
  text-align: center;
  pointer-events: none;

  strong {
    font-size: 24px;
    font-weight: 800;
    line-height: 1.1;
    color: var(--chart-ink, #0d2f5e);
  }

  span {
    max-width: 100%;
    font-size: 11px;
    color: var(--chart-axis, #6b87a6);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.legend {
  flex: 1;
  min-width: 170px;
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    display: grid;
    grid-template-columns: 12px minmax(0, 1fr) auto 42px;
    align-items: center;
    gap: 8px;
    padding: 6px 8px;
    border-radius: 8px;
    font-size: 12.5px;
    transition: background 0.15s ease;

    &.active {
      background: var(--chart-hover, #f3f8ff);
    }
  }
}

.swatch {
  width: 12px;
  height: 12px;
  border-radius: 4px;
}

.name {
  color: var(--chart-ink, #0d2f5e);
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.value {
  font-weight: 700;
  color: var(--chart-ink, #0d2f5e);
  font-variant-numeric: tabular-nums;
}

.pct {
  text-align: end;
  color: var(--chart-axis, #6b87a6);
  font-variant-numeric: tabular-nums;
}
</style>
