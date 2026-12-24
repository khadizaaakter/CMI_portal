<script setup>
import { nextTick, onBeforeUnmount, ref, shallowRef, watch } from "vue";
import { message } from "ant-design-vue";
import { DownloadOutlined, ExportOutlined, FileUnknownOutlined } from "@ant-design/icons-vue";

import { downloadAttachment, fetchAttachment, saveFile } from "@/api/cmi";
import { errorMessage } from "@/utilities/api";
import {
  previewKind,
  readSheets,
  renderDocument,
  renderSlides,
  typedUrl,
} from "@/utilities/fileViewers";

const props = defineProps({
  /* { type, file } to show, or null when closed */
  target: { type: Object, default: null },
});
const emit = defineEmits(["close"]);

const kind = ref(null);
const loading = ref(false);
const progress = ref(0);
const problem = ref("");
const note = ref("");
const url = ref("");
const sheets = shallowRef([]);
const sheetIndex = ref(0);
const stage = ref(null);
const saving = ref(false);

/* not shown on screen: the loaded file, the running request, what to clean up */
let loaded = null;
let request = null;
let destroyViewer = null;

const reset = () => {
  request?.abort();
  request = null;
  destroyViewer?.();
  destroyViewer = null;
  if (url.value) URL.revokeObjectURL(url.value);
  loaded = null;
  kind.value = null;
  loading.value = false;
  progress.value = 0;
  problem.value = "";
  note.value = "";
  url.value = "";
  sheets.value = [];
  sheetIndex.value = 0;
};

const show = async (blob, name, isCurrent) => {
  if (kind.value === "pdf" || kind.value === "image") {
    url.value = typedUrl(blob, name);
  } else if (kind.value === "sheet") {
    const result = await readSheets(blob, name);
    if (!isCurrent()) return;
    sheets.value = result;
    note.value = /\.csv$/i.test(name)
      ? ""
      : "Values are shown without Excel formatting, so 25% may appear as 0.25.";
  } else {
    await nextTick();
    const el = stage.value;
    if (!el) return;
    if (kind.value === "document") {
      await renderDocument(blob, el);
      return;
    }
    const viewer = await renderSlides(blob, el, isCurrent);
    if (!isCurrent()) {
      viewer?.destroy();
      return;
    }
    destroyViewer = viewer.destroy;
    note.value = viewer.hasCharts
      ? "Charts are not shown in this preview. Download the file to see them."
      : "";
  }
};

const open = async ({ type, file }) => {
  kind.value = previewKind(file.name);
  if (!kind.value) {
    problem.value = "This type of file cannot be previewed. Download it to open it.";
    return;
  }
  if (kind.value === "pdf" && navigator.pdfViewerEnabled === false) {
    problem.value = "This browser cannot show PDF files here. Download the file to open it.";
    return;
  }

  const current = new AbortController();
  const isCurrent = () => request === current;
  request = current;
  loading.value = true;

  try {
    const result = await fetchAttachment(type, file, {
      signal: current.signal,
      onDownloadProgress: ({ loaded: done, total }) => {
        if (isCurrent() && total) progress.value = Math.round((done / total) * 100);
      },
    });
    if (!isCurrent()) return;
    loaded = result;
    await show(result.blob, file.name, isCurrent);
  } catch (error) {
    if (!isCurrent()) return;
    problem.value = loaded
      ? "This file could not be previewed. Download it to open it."
      : errorMessage(error, "Could not open the file");
  } finally {
    if (isCurrent()) loading.value = false;
  }
};

watch(
  () => props.target,
  (target) => {
    /* on closing, the content stays until the closing animation ends */
    if (!target) {
      request?.abort();
      request = null;
      return;
    }
    reset();
    open(target);
  }
);

const afterClose = () => {
  if (!props.target) reset();
};

onBeforeUnmount(reset);

const download = async () => {
  if (loaded) {
    saveFile(loaded);
    return;
  }
  saving.value = true;
  try {
    await downloadAttachment(props.target.type, props.target.file);
  } catch (error) {
    message.error(errorMessage(error, "Could not download the file"));
  } finally {
    saving.value = false;
  }
};

const loadingText = () => {
  if (!progress.value) return "Opening file…";
  return progress.value < 100 ? `Loading ${progress.value}%` : "Preparing preview…";
};

const sheet = () => sheets.value[sheetIndex.value];
</script>

<template>
  <a-modal
    :open="!!target"
    :footer="null"
    width="min(1120px, 96vw)"
    centered
    destroy-on-close
    wrap-class-name="file-preview"
    :after-close="afterClose"
    @cancel="emit('close')"
  >
    <template #title>
      <div class="head">
        <span class="name" :title="target?.file.name">{{ target?.file.name }}</span>
        <a v-if="kind === 'pdf' && url" class="action" :href="url" target="_blank" rel="noopener">
          <ExportOutlined /> <span class="action-text">Open in new tab</span>
        </a>
        <a-button type="primary" class="action download" aria-label="Download" :loading="saving" @click="download">
          <template #icon><DownloadOutlined /></template>
          <span class="action-text">Download</span>
        </a-button>
      </div>
    </template>

    <p v-if="note && !problem" class="note">{{ note }}</p>

    <div class="body">
      <div v-if="problem" class="state" role="alert">
        <FileUnknownOutlined class="state-icon" />
        <p>{{ problem }}</p>
      </div>

      <template v-else>
        <div v-if="loading" class="state cover" role="status">
          <a-spin />
          <p>{{ loadingText() }}</p>
        </div>

        <iframe v-if="kind === 'pdf' && url" class="pdf" :src="url" :title="target?.file.name" />

        <div v-else-if="kind === 'image' && url" class="scroll picture">
          <img :src="url" :alt="target?.file.name" />
        </div>

        <div v-else-if="kind === 'sheet' && sheet()" class="sheet">
          <div v-if="sheets.length > 1" class="tabs">
            <button
              v-for="(item, index) in sheets"
              :key="item.name"
              type="button"
              class="tab"
              :class="{ active: index === sheetIndex }"
              :aria-pressed="index === sheetIndex"
              @click="sheetIndex = index"
            >
              {{ item.name }}
            </button>
          </div>
          <div class="scroll">
            <p v-if="!sheet().rows.length" class="state">This sheet is empty.</p>
            <table v-else>
              <tbody>
                <tr v-for="(row, r) in sheet().rows" :key="r">
                  <th scope="row">{{ r + 1 }}</th>
                  <td v-for="(cell, c) in row" :key="c">{{ cell }}</td>
                </tr>
              </tbody>
            </table>
            <p v-if="sheet().total > sheet().rows.length" class="more">
              Showing the first {{ sheet().rows.length }} of {{ sheet().total }} rows. Download the
              file to see the rest.
            </p>
          </div>
        </div>

        <div
          v-else-if="kind === 'slides' || kind === 'document'"
          ref="stage"
          class="scroll stage"
          :class="kind"
          tabindex="0"
        />
      </template>
    </div>
  </a-modal>
</template>

<style scoped lang="scss">
$brand-700: #1565c0;
$brand-50: #e3f2fd;
$ink: #0d2f5e;
$muted: #58728f;
$line: #e7effb;
$canvas: #eef4fc;

.head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-inline-end: 34px;
}

.name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  font-size: 15px;
  font-weight: 700;
  color: $ink;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.action {
  flex-shrink: 0;
  font-size: 13px;
  font-weight: 600;
}

/* the base styles clear every button's background */
.download {
  border: none !important;
  background: $brand-700 !important;
  color: #fff !important;

  &:hover,
  &:focus-visible {
    background: #0d47a1 !important;
  }
}

.note {
  margin: 0 0 10px;
  padding: 8px 12px;
  border-radius: 8px;
  background: $brand-50;
  font-size: 13px;
  color: $ink;
}

.body {
  position: relative;
  height: 76vh;
  overflow: hidden;
  border: 1px solid $line;
  border-radius: 10px;
  background: $canvas;
}

.state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  height: 100%;
  padding: 24px;
  font-size: 14px;
  text-align: center;
  color: $muted;

  p {
    margin: 0;
  }
}

.cover {
  position: absolute;
  inset: 0;
  z-index: 1;
  background: $canvas;
}

.state-icon {
  font-size: 34px;
  color: #90caf9;
}

.pdf {
  display: block;
  width: 100%;
  height: 100%;
  border: none;
}

.scroll {
  height: 100%;
  overflow: auto;
}

.stage:focus-visible {
  outline: 2px solid $brand-700;
  outline-offset: -2px;
}

.picture {
  display: flex;
  padding: 16px;

  img {
    max-width: 100%;
    height: auto;
    margin: auto;
  }
}

.sheet {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: #fff;

  .scroll {
    flex: 1 1 auto;
    min-height: 0;
  }

  table {
    border-collapse: collapse;
    font-size: 13px;
    color: $ink;
  }

  th,
  td {
    max-width: 420px;
    padding: 6px 10px;
    border: 1px solid $line;
    text-align: start;
    vertical-align: top;
    white-space: pre-wrap;
    overflow-wrap: break-word;
  }

  th {
    position: sticky;
    inset-inline-start: 0;
    background: $canvas;
    font-weight: 600;
    color: $muted;
  }
}

.tabs {
  display: flex;
  flex-shrink: 0;
  gap: 6px;
  padding: 8px;
  overflow-x: auto;
  border-bottom: 1px solid $line;
}

.tab {
  padding: 4px 12px;
  border: none;
  border-radius: 999px;
  background: $brand-50;
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  color: $brand-700;
  cursor: pointer;

  &.active {
    background: $brand-700;
    color: #fff;
  }
}

.more {
  margin: 0;
  padding: 12px;
  font-size: 13px;
  color: $muted;
}

/* drawn by the libraries, so outside this component's scope */
.stage :deep(.chart-hidden) {
  border: 2px dashed #90caf9 !important;
  background: $brand-50;
  font-size: 18px !important;
  text-align: center;
  color: $brand-700 !important;
}

.document :deep(.docx-wrapper) {
  min-width: min-content;
  padding: 20px;
  background: $canvas;
}

@media (max-width: 640px) {
  /* Word pages keep their paper width, so let them fit the phone instead */
  .document :deep(.docx-wrapper) {
    min-width: 0;
    padding: 0;
  }

  .document :deep(section.docx) {
    width: 100% !important;
    padding: 16px !important;
    overflow-x: auto;
  }

  .action-text {
    display: none;
  }
}
</style>
