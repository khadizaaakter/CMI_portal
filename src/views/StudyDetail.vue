<script setup>
import { onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { message } from "ant-design-vue";
import dayjs from "dayjs";
import {
  ArrowLeftOutlined,
  DownloadOutlined,
  FileExcelOutlined,
  FileOutlined,
  FilePdfOutlined,
  FilePptOutlined,
  FileWordOutlined,
  InboxOutlined,
  RightOutlined,
} from "@ant-design/icons-vue";

import FilePreview from "@/components/common/FilePreview.vue";
import MainLayout from "@/components/layouts/main_layout.vue";
import { ATTACHMENT_TYPES, downloadAttachment, getStudy } from "@/api/cmi";
import { errorMessage } from "@/utilities/api";

const route = useRoute();
const router = useRouter();

const study = ref(null);
const loading = ref(true);

const load = async () => {
  const { id } = route.params;
  if (!id) return;
  loading.value = true;
  study.value = null;
  try {
    study.value = await getStudy(id);
  } catch (error) {
    message.error(errorMessage(error));
  } finally {
    loading.value = false;
  }
};

onMounted(load);
watch(() => route.params.id, load);

/* ---------- details ---------- */
const formatDate = (date, format) => (date ? dayjs(date).format(format) : "—");

const fields = () => [
  { label: "Business", value: study.value.business },
  { label: "Study Type", value: study.value.studyType },
  { label: "Brand", value: study.value.brand },
  { label: "Category", value: study.value.category },
  { label: "Completion Time", value: formatDate(study.value.completionDate, "MMMM YYYY") },
  { label: "Added On", value: formatDate(study.value.createdAt, "D MMMM YYYY") },
  { label: "Last Updated", value: formatDate(study.value.updatedAt, "D MMMM YYYY") },
];

/* ---------- files ---------- */
const FILE_META = {
  pdf: { icon: FilePdfOutlined, cls: "ft-pdf" },
  excel: { icon: FileExcelOutlined, cls: "ft-excel" },
  word: { icon: FileWordOutlined, cls: "ft-word" },
  ppt: { icon: FilePptOutlined, cls: "ft-ppt" },
};

const fileMeta = (type) => FILE_META[type] || { icon: FileOutlined, cls: "ft-other" };

/* the file open in the preview: { type, file } */
const previewing = ref(null);

/* ids are only unique within one attachment type */
const downloading = ref(null);

const download = async (type, file) => {
  downloading.value = `${type}-${file.id}`;
  try {
    await downloadAttachment(type, file);
  } catch (error) {
    message.error(errorMessage(error, "Could not download the file"));
  } finally {
    downloading.value = null;
  }
};

/* ---------- navigation ---------- */
const fromDashboard = () => route.query.from === "dashboard";

const goBusinessUnits = () => router.push({ name: "business-units" });

const goBusiness = () =>
  router.push({
    name: "business-detail",
    params: { businessId: route.params.businessId },
  });

/* back to where the study was opened: the dashboard's All studies, or the business */
const goBack = () =>
  fromDashboard()
    ? router.push({ name: "home", query: { card: "studies" } })
    : goBusiness();
</script>

<template>
  <MainLayout title="Study Details">
    <nav class="crumbs" aria-label="Breadcrumb">
      <button type="button" class="crumb-link" @click="goBusinessUnits">Business Units</button>
      <RightOutlined class="crumb-sep" />
      <button type="button" class="crumb-link" @click="goBusiness">
        {{ study?.business || "Business" }}
      </button>
      <RightOutlined class="crumb-sep" />
      <span class="crumb-current">Study Details</span>

      <a-button class="back-btn" @click="goBack">
        <template #icon><ArrowLeftOutlined /></template>
        {{ fromDashboard() ? "Back to Dashboard" : "Back" }}
      </a-button>
    </nav>

    <a-spin v-if="loading" class="block py-16" />

    <div v-else-if="!study" class="empty-state">
      <InboxOutlined class="empty-icon" />
      <p class="empty-title">Study not found</p>
    </div>

    <template v-else>
      <section class="panel">
        <p class="kicker">Research Topic</p>
        <h2 class="topic">{{ study.topic }}</h2>

        <dl class="fields">
          <div v-for="field in fields()" :key="field.label" class="field">
            <dt>{{ field.label }}</dt>
            <dd>{{ field.value || "—" }}</dd>
          </div>
        </dl>
      </section>

      <div class="files-grid">
        <section v-for="(slot, type) in ATTACHMENT_TYPES" :key="type" class="panel">
          <h3 class="files-title">
            {{ slot.label }}
            <span class="files-count">{{ study.files[type].length }}</span>
          </h3>

          <p v-if="!study.files[type].length" class="no-files">No files attached</p>

          <ul v-else class="file-list">
            <li v-for="file in study.files[type]" :key="file.id" class="file-row">
              <button
                type="button"
                class="file-open"
                :aria-label="`Preview ${file.name}`"
                @click="previewing = { type, file }"
              >
                <span class="file-icon" :class="fileMeta(file.type).cls">
                  <component :is="fileMeta(file.type).icon" />
                </span>
                <span class="file-text">
                  <span class="file-name" :title="file.name">{{ file.name }}</span>
                  <span class="file-date">{{ formatDate(file.date, "D MMMM YYYY") }}</span>
                </span>
              </button>
              <a-button
                type="text"
                class="file-dl"
                :loading="downloading === `${type}-${file.id}`"
                :aria-label="`Download ${file.name}`"
                @click="download(type, file)"
              >
                <template #icon><DownloadOutlined /></template>
              </a-button>
            </li>
          </ul>
        </section>
      </div>
    </template>

    <FilePreview :target="previewing" @close="previewing = null" />
  </MainLayout>
</template>

<style scoped lang="scss">
$brand-900: #0d47a1;
$brand-700: #1565c0;
$brand-200: #90caf9;
$brand-50: #e3f2fd;
$ink: #0d2f5e;
$muted: #58728f;
$label: #005dc7;
$line: #e7effb;

/* ---------- breadcrumb + back ---------- */
.crumbs {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  margin-bottom: 14px;
  font-size: 12.5px;
}

.crumb-link {
  padding: 0;
  border: none;
  background: none;
  font: inherit;
  font-weight: 700;
  color: $brand-700;
  cursor: pointer;

  &:hover {
    text-decoration: underline;
  }
}

.crumb-sep {
  font-size: 9px;
  color: #a9c0dc;
}

.crumb-current {
  font-weight: 600;
  color: #000;
}

.back-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 38px;
  margin-inline-start: auto;
  padding: 0 20px;
  border: none !important;
  border-radius: 999px;
  background: linear-gradient(120deg, #b93c08, #d9500b) !important;
  color: #fff !important;
  font-size: 13.5px;
  font-weight: 700;

  &:hover,
  &:focus-visible {
    filter: brightness(1.1);
  }
}

/* ---------- details ---------- */
.panel {
  min-width: 0;
  padding: 20px 22px;
  border: 1px solid $line;
  border-radius: 14px;
  background: #fff;
}

.kicker {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: $label;
}

.topic {
  margin: 4px 0 18px;
  font-size: 19px;
  font-weight: 700;
  line-height: 1.4;
  color: $ink;
  overflow-wrap: anywhere;
}

.fields {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
  gap: 18px 24px;
  margin: 0;
  padding-top: 18px;
  border-top: 1px solid $line;

  dt {
    font-size: 14px;
    font-weight: 600;
    color: $label;
  }

  dd {
    margin: 3px 0 0;
    font-size: 16px;
    font-weight: 600;
    color: $ink;
    overflow-wrap: anywhere;
  }
}

/* ---------- files ---------- */
.files-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(280px, 100%), 1fr));
  gap: 14px;
  margin-top: 14px;
}

.files-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 12px;
  font-size: 15px;
  font-weight: 700;
  color: $ink;
}

.files-count {
  padding: 1px 9px;
  border-radius: 999px;
  background: $brand-50;
  font-size: 12px;
  color: $brand-700;
}

.no-files {
  margin: 0;
  font-size: 13px;
  color: $muted;
}

.file-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.file-row {
  display: flex;
  align-items: center;
  gap: 11px;
}

.file-open {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  gap: 11px;
  min-width: 0;
  padding: 0;
  border: none;
  border-radius: 10px;
  background: none;
  font: inherit;
  text-align: start;
  cursor: pointer;

  &:hover .file-name {
    color: $brand-700;
    text-decoration: underline;
  }

  &:focus-visible {
    outline: 2px solid $brand-700;
    outline-offset: 3px;
  }
}

.file-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  flex-shrink: 0;
  border-radius: 10px;
  font-size: 17px;

  &.ft-pdf {
    background: #ffebee;
    color: #c62828;
  }

  &.ft-excel {
    background: #e8f5e9;
    color: #2e7d32;
  }

  &.ft-word {
    background: #e3f2fd;
    color: #1565c0;
  }

  &.ft-ppt {
    background: #fff3e0;
    color: #e65100;
  }

  &.ft-other {
    background: #eceff1;
    color: #546e7a;
  }
}

.file-text {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
}

.file-name {
  font-size: 13px;
  font-weight: 600;
  color: $ink;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-date {
  font-size: 12px;
  color: $muted;
}

.file-dl {
  flex-shrink: 0;
  border-radius: 10px;
  background: $brand-50;
  color: $brand-700;

  &:hover {
    background: $brand-900 !important;
    color: #fff !important;
  }
}

/* ---------- not found ---------- */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 70px 16px;
}

.empty-icon {
  font-size: 34px;
  color: $brand-200;
}

.empty-title {
  margin: 0;
  font-size: 14px;
  font-weight: 700;
  color: $muted;
}
</style>
