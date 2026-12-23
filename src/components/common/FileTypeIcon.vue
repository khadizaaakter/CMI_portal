<script setup>
import { computed } from "vue";

const props = defineProps({
  type: { type: String, required: true },
});

/* light, main and dark shade (the dark one is the 3D edge), label and centre drawing */
const TYPES = {
  pdf: { shades: ["#FF7B74", "#E5252A", "#8E0F14"], label: "PDF", glyph: "text" },
  xlsx: { shades: ["#4CCB85", "#12894A", "#07502A"], label: "XLS", glyph: "grid" },
  docx: { shades: ["#6FA8FF", "#1F66D6", "#0D3A85"], label: "DOC", glyph: "text" },
  jpg: { shades: ["#FFC861", "#F08C00", "#9A5400"], label: "JPG", glyph: "image" },
  png: { shades: ["#CF8CEB", "#8E44AD", "#54226B"], label: "PNG", glyph: "image" },
  pptx: { shades: ["#FF9A76", "#D9481F", "#86260B"], label: "PPT", glyph: "chart" },
  csv: { shades: ["#7FE0A0", "#2E9E5B", "#165C32"], label: "CSV", glyph: "grid" },
  zip: { shades: ["#FFD966", "#D19A0C", "#7D5A00"], label: "ZIP", glyph: "zip" },
  txt: { shades: ["#A9C0CC", "#5F7F8E", "#344A55"], label: "TXT", glyph: "text" },
  mp4: { shades: ["#FF7FAE", "#D81B60", "#820B38"], label: "MP4", glyph: "play" },
  mp3: { shades: ["#5FDCE6", "#0097A7", "#005561"], label: "MP3", glyph: "note" },
  svg: { shades: ["#A98BF0", "#5E35B1", "#351A70"], label: "SVG", glyph: "shapes" },
};

const file = computed(() => TYPES[props.type] ?? TYPES.txt);

const PAGE = "M8 2h17l11 11v27a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6V8a6 6 0 0 1 6-6z";
</script>

<template>
  <svg class="file-icon" viewBox="0 0 42 52" aria-hidden="true" :style="{ '--glow': file.shades[1] }">
    <defs>
      <linearGradient :id="`file-body-${type}`" x1="0" y1="0" x2="0.7" y2="1">
        <stop offset="0" :stop-color="file.shades[0]" />
        <stop offset="0.65" :stop-color="file.shades[1]" />
      </linearGradient>
      <linearGradient :id="`file-shine-${type}`" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fff" stop-opacity="0.5" />
        <stop offset="1" stop-color="#fff" stop-opacity="0" />
      </linearGradient>
    </defs>

    <!-- stacked darker copies give the page its thickness -->
    <path v-for="n in 4" :key="n" :d="PAGE" :fill="file.shades[2]" :transform="`translate(${5 - n} ${5 - n})`" />
    <path :d="PAGE" :fill="`url(#file-body-${type})`" />
    <!-- glossy top and lit edge -->
    <path d="M8 2h17l11 11v5C26 25 12 25 2 20V8a6 6 0 0 1 6-6z" :fill="`url(#file-shine-${type})`" />
    <path d="M2.6 38V8A5.4 5.4 0 0 1 8 2.6h16.5" fill="none" stroke="#fff" stroke-opacity="0.65"
      stroke-width="1" stroke-linecap="round" />
    <!-- folded corner -->
    <path d="M25 2l11 11h-7a4 4 0 0 1-4-4z" fill="#fff" fill-opacity="0.75" />

    <g stroke="#fff" fill="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
      <path v-if="file.glyph === 'text'" d="M10 15h9M10 20.5h18M10 26h13" fill="none" />
      <path v-else-if="file.glyph === 'grid'" d="M11 13.5h16v13H11zM11 20h16M19 13.5v13" fill="none" />
      <template v-else-if="file.glyph === 'image'">
        <circle cx="13" cy="14" r="2.3" stroke="none" />
        <path d="M8 27.5l7.5-9 4 4.5 4-5.5 7 10z" stroke="none" />
      </template>
      <path v-else-if="file.glyph === 'chart'" d="M12 27v-7M19 27V13M26 27v-9" fill="none" stroke-width="4"
        stroke-linecap="butt" />
      <path v-else-if="file.glyph === 'zip'" d="M16.5 6h2M20 10h2M16.5 14h2M20 18h2M17 22.5h4.5V28H17z"
        fill="none" />
      <path v-else-if="file.glyph === 'play'" d="M14.5 14l11 6.5-11 6.5z" />
      <template v-else-if="file.glyph === 'note'">
        <path d="M15.5 25.5V15l9.5-2v10.5" fill="none" />
        <circle cx="13.5" cy="25.5" r="2" />
        <circle cx="23" cy="23.5" r="2" />
      </template>
      <template v-else>
        <circle cx="14.5" cy="16" r="4.5" fill="none" />
        <path d="M19 19h9v8h-9z" fill="none" />
      </template>
    </g>

    <text x="19" y="41" text-anchor="middle" fill="#fff" font-size="11" font-weight="800"
      font-family="Segoe UI, Arial, sans-serif">{{ file.label }}</text>
  </svg>
</template>

<style scoped>
.file-icon {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
  /* lifted off the panel, with a glow in the file's own colour */
  filter: drop-shadow(0 8px 8px rgba(2, 10, 30, 0.5)) drop-shadow(0 0 10px var(--glow));
}
</style>
