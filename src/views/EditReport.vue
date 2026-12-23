<script setup>
import { computed, onMounted, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { message } from "ant-design-vue";
import dayjs from "dayjs";
import {
  InboxOutlined,
  PaperClipOutlined,
  RightOutlined,
  UploadOutlined,
} from "@ant-design/icons-vue";

import MainLayout from "@/components/layouts/main_layout.vue";
import { can } from "@/utilities/permissions";
import {
  brandDropdown,
  ACCEPT,
  categoryDropdown,
  deleteAttachment,
  isAllowedFile,
  getStudy,
  listAttachments,
  studyTypeDropdown,
  updateStudy,
} from "@/api/cmi";
import { errorMessage, fieldErrors } from "@/utilities/api";

const route = useRoute();
const router = useRouter();

const study = ref(null);
const loading = ref(true);

/* the business is locked on edit; its name comes with the study */
const business = computed(() =>
  study.value
    ? { id: route.params.businessId, name: study.value.business || "Business" }
    : null
);

const canEdit = computed(() => can("study-edit"));

/* attachment fields: form key (API type) -> label */
const ATTACHMENTS = [
  { key: "brief", label: "Study Brief" },
  { key: "proposal", label: "Study Proposal" },
  { key: "reports", label: "Study Report" },
];

/* ---------- form state ---------- */
const form = reactive({
  topic: "",
  studyTypeId: undefined,
  brandId: undefined,
  categoryId: undefined,
  completionTime: null,
});

/* ---------- dropdown options ---------- */
const typeOptions = ref([]);
const brandOptions = ref([]);
const categoryOptions = ref([]);
const categoriesLoading = ref(false);

/* categories follow the picked brand */
watch(
  () => form.brandId,
  async (id) => {
    categoryOptions.value = [];
    if (!id) return;
    categoriesLoading.value = true;
    try {
      const list = await categoryDropdown(id);
      /* the study's own category, even if the dropdown leaves it out */
      categoryOptions.value =
        id === study.value?.brandId
          ? withCurrent(list, study.value.categoryId, study.value.category)
          : list;
    } catch (error) {
      message.error(errorMessage(error));
    } finally {
      categoriesLoading.value = false;
    }
  }
);

const onBrandChange = () => (form.categoryId = undefined);

/* the saved value stays readable by name even when a dropdown lacks it */
const withCurrent = (options, id, label) =>
  id === null || options.some((o) => o.value === id) || !label
    ? options
    : [{ value: id, label }, ...options];

/* select search matches the option label, not its id */
const filterOption = (input, option) =>
  option.label.toLowerCase().includes(input.toLowerCase());

/* per attachment: newly picked files + add / replace mode */
const files = reactive({
  brief: [],
  proposal: [],
  reports: [],
});

const mode = reactive({
  brief: "add",
  proposal: "add",
  reports: "add",
});

/* files already on the study, per slot, from the attachments API */
const existing = reactive({
  brief: [],
  proposal: [],
  reports: [],
});

const loadExisting = async () => {
  const results = await Promise.allSettled(
    ATTACHMENTS.map(({ key }) => listAttachments(route.params.id, key))
  );
  ATTACHMENTS.forEach(({ key }, i) => {
    existing[key] =
      results[i].status === "fulfilled"
        ? results[i].value
        : study.value?.files[key] || [];
  });
};

const errors = reactive({});
const saving = ref(false);

const resetForm = () => {
  const s = study.value;
  form.topic = s?.topic || "";
  form.studyTypeId = s?.studyTypeId ?? undefined;
  form.brandId = s?.brandId ?? undefined;
  form.categoryId = s?.categoryId ?? undefined;
  form.completionTime = s?.completionDate ? dayjs(s.completionDate) : null;

  for (const { key } of ATTACHMENTS) {
    files[key] = [];
    mode[key] = "add";
  }
  Object.keys(errors).forEach((k) => delete errors[k]);
};

const load = async () => {
  loading.value = true;
  try {
    study.value = await getStudy(route.params.id);

    const businessId = study.value.businessId || route.params.businessId;
    const [types, brands] = await Promise.all([
      studyTypeDropdown(),
      brandDropdown(businessId),
    ]);
    const s = study.value;
    typeOptions.value = withCurrent(types, s.studyTypeId, s.studyType);
    brandOptions.value = withCurrent(brands, s.brandId, s.brand);

    await loadExisting();
  } catch (error) {
    message.error(errorMessage(error));
  } finally {
    loading.value = false;
  }
  resetForm();
};

onMounted(load);

watch(() => route.params.id, load);

/* "Replace" swaps every existing file of that slot for the new picks */
const replacing = (key) => mode[key] === "replace";

const keptCount = (key) => (replacing(key) ? 0 : existing[key].length);

/* ant-design keeps the picked files in the list instead of uploading them;
   types the backend would reject are refused right away */
const holdFile = (key) => (file) => {
  if (!isAllowedFile(file.name)) {
    message.error(`${file.name}: only ${ACCEPT.replaceAll(",", ", ")} files are allowed`);
    return false;
  }
  files[key] = [...files[key], file];
  delete errors[key];
  return false;
};

const removeFile = (key) => (file) => {
  files[key] = files[key].filter((f) => f.uid !== file.uid);
};

/* ---------- save ---------- */
const validate = () => {
  Object.keys(errors).forEach((k) => delete errors[k]);

  if (!form.topic.trim()) errors.topic = "Study topic is required.";
  if (!form.studyTypeId) errors.studyTypeId = "Select a study type.";
  if (!form.brandId) errors.brandId = "Select a brand.";
  if (!form.categoryId) errors.categoryId = "Select a category.";
  if (!form.completionTime) errors.completionTime = "Select a complete date.";

  /* replacing with nothing would silently keep the old files */
  for (const { key } of ATTACHMENTS) {
    if (replacing(key) && !files[key].length) {
      errors[key] = "Attach the new file(s) that replace the old ones.";
    }
  }

  return !Object.keys(errors).length;
};

/* API field -> form error key */
const ERROR_KEYS = {
  study_topic: "topic",
  study_type_id: "studyTypeId",
  brand_id: "brandId",
  category_id: "categoryId",
  completion_date: "completionTime",
  study_brief: "brief",
  study_proposal: "proposal",
  study_reports: "reports",
};

const showServerErrors = (error) => {
  let shown = false;
  Object.entries(fieldErrors(error)).forEach(([field, msg]) => {
    const key = ERROR_KEYS[field.split(".")[0]];
    if (key) {
      errors[key] = msg;
      shown = true;
    }
  });
  if (!shown) message.error(errorMessage(error, "Could not update the report"));
};

const rawFiles = (key) => files[key].map((f) => f.originFileObj || f);

const save = async () => {
  if (!validate()) return;

  /* old files of each replaced slot, removed once the new ones are saved */
  const toRemove = ATTACHMENTS.flatMap(({ key }) =>
    replacing(key) ? existing[key].map((f) => ({ type: key, id: f.id })) : []
  );

  saving.value = true;
  try {
    await updateStudy(
      route.params.id,
      {
        study_topic: form.topic.trim(),
        study_type_id: form.studyTypeId,
        brand_id: form.brandId,
        category_id: form.categoryId,
        completion_date: form.completionTime.format("YYYY-MM"),
      },
      {
        brief: rawFiles("brief"),
        proposal: rawFiles("proposal"),
        reports: rawFiles("reports"),
      },
      { ...mode }
    );

    /* The backend may already have dropped them for mode=replace; a delete
       that finds nothing is harmless, so failures here are ignored. */
    await Promise.allSettled(
      toRemove.map(({ type, id }) => deleteAttachment(type, id))
    );

    message.success("Report updated");
    goToBusiness();
  } catch (error) {
    showServerErrors(error);
  } finally {
    saving.value = false;
  }
};

const goHome = () => router.push({ name: "business-units" });

const goToBusiness = () =>
  router.push({
    name: "business-detail",
    params: { businessId: route.params.businessId },
    query: route.query,
  });
</script>

<template>
  <MainLayout title="Edit Report">
    <a-spin v-if="loading" class="block py-16" />

    <!-- ---------- not found ---------- -->
    <div v-else-if="!business || !study || !canEdit" class="empty-state">
      <InboxOutlined class="empty-icon" />
      <p class="empty-title">
        {{ canEdit ? "Report not found" : "You don't have permission to edit studies" }}
      </p>
      <a-button type="primary" @click="goHome">Back to Business Units</a-button>
    </div>

    <template v-else>
      <!-- ---------- breadcrumb ---------- -->
      <nav class="crumbs" aria-label="Breadcrumb">
        <button type="button" class="crumb-link" @click="goHome">Business Units</button>
        <RightOutlined class="crumb-sep" />
        <button type="button" class="crumb-link" @click="goToBusiness">
          {{ business.name }}
        </button>
        <RightOutlined class="crumb-sep" />
        <span class="crumb-current">Edit Report</span>
      </nav>

      <!-- ---------- form ---------- -->
      <form class="form-card" @submit.prevent="save">
        <!-- two label + control pairs per row; attachments close the grid -->
        <div class="form-grid">
          <div class="field">
            <label class="field-label" for="business-name">Business Name</label>
            <div class="field-control">
              <a-input
                id="business-name"
                :value="business.name"
                disabled
                class="locked-input"
              />
            </div>
          </div>

          <div class="field">
            <label class="field-label" for="study-topic">
              Study Topic<span class="req">*</span>
            </label>
            <div class="field-control">
              <a-input
                id="study-topic"
                v-model:value="form.topic"
                placeholder="Study topic"
              />
              <p v-if="errors.topic" class="field-error">{{ errors.topic }}</p>
            </div>
          </div>

          <div class="field">
            <label class="field-label" for="study-type">
              Study Type<span class="req">*</span>
            </label>
            <div class="field-control">
              <a-select
                id="study-type"
                v-model:value="form.studyTypeId"
                class="full"
                placeholder="Qualitative / Quantitative / Mixed Method"
                :options="typeOptions"
              />
              <p v-if="errors.studyTypeId" class="field-error">
                {{ errors.studyTypeId }}
              </p>
            </div>
          </div>

          <div class="field">
            <label class="field-label" for="brand">
              Brand<span class="req">*</span>
            </label>
            <div class="field-control">
              <a-select
                id="brand"
                v-model:value="form.brandId"
                class="full"
                show-search
                placeholder="Select brand"
                :options="brandOptions"
                :filter-option="filterOption"
                @change="onBrandChange"
              />
              <p v-if="errors.brandId" class="field-error">{{ errors.brandId }}</p>
            </div>
          </div>

          <div class="field">
            <label class="field-label" for="category">
              Category<span class="req">*</span>
            </label>
            <div class="field-control">
              <a-select
                id="category"
                v-model:value="form.categoryId"
                class="full"
                show-search
                :placeholder="form.brandId ? 'Select category' : 'Select a brand first'"
                :disabled="!form.brandId"
                :loading="categoriesLoading"
                :options="categoryOptions"
                :filter-option="filterOption"
              />
              <p v-if="errors.categoryId" class="field-error">
                {{ errors.categoryId }}
              </p>
            </div>
          </div>

          <div class="field">
            <label class="field-label" for="complete-date">
              Complete Date<span class="req">*</span>
            </label>
            <div class="field-control">
              <a-date-picker
                id="complete-date"
                v-model:value="form.completionTime"
                picker="month"
                format="MMMM YYYY"
                class="full"
                placeholder="Month & year (e.g. August 2026)"
              />
              <p v-if="errors.completionTime" class="field-error">
                {{ errors.completionTime }}
              </p>
            </div>
          </div>

          <!-- brief + proposal share a row; study report takes the last one -->
          <div
            v-for="item in ATTACHMENTS.slice(0, 2)"
            :key="item.key"
            class="field"
          >
            <span class="field-label">{{ item.label }}</span>
            <div class="field-control">
              <a-upload
                multiple
                :accept="ACCEPT"
                :file-list="files[item.key]"
                :before-upload="holdFile(item.key)"
                :remove="removeFile(item.key)"
              >
                <a-button class="attach-btn">
                  <template #icon><UploadOutlined /></template>
                  Attachment
                </a-button>
              </a-upload>

              <a-radio-group v-model:value="mode[item.key]" class="attach-mode">
                <a-radio value="add">Add</a-radio>
                <a-radio value="replace">Replace</a-radio>
              </a-radio-group>

              <p v-if="errors[item.key]" class="field-error">
                {{ errors[item.key] }}
              </p>
              <p class="field-hint">
                <PaperClipOutlined />
                {{ keptCount(item.key) }} existing
                <template v-if="files[item.key].length">
                  + {{ files[item.key].length }} new
                </template>
              </p>
              <ul v-if="existing[item.key].length" class="existing-list">
                <li
                  v-for="f in existing[item.key]"
                  :key="f.id"
                  :class="{ 'is-removed': replacing(item.key) }"
                >
                  {{ f.name }}
                </li>
              </ul>
            </div>
          </div>

          <!-- study report keeps the same attachment controls -->
          <div class="field">
            <span class="field-label">Study Report</span>
            <div class="field-control">
              <a-upload
                multiple
                :accept="ACCEPT"
                :file-list="files.reports"
                :before-upload="holdFile('reports')"
                :remove="removeFile('reports')"
              >
                <a-button class="attach-btn">
                  <template #icon><UploadOutlined /></template>
                  Attachment
                </a-button>
              </a-upload>

              <a-radio-group
                v-model:value="mode.reports"
                class="attach-mode"
              >
                <a-radio value="add">Add</a-radio>
                <a-radio value="replace">Replace</a-radio>
              </a-radio-group>

              <p v-if="errors.reports" class="field-error">
                {{ errors.reports }}
              </p>
              <p class="field-hint">
                <PaperClipOutlined />
                {{ keptCount("reports") }} existing
                <template v-if="files.reports.length">
                  + {{ files.reports.length }} new
                </template>
              </p>
              <ul v-if="existing['reports'].length" class="existing-list">
                <li
                  v-for="f in existing['reports']"
                  :key="f.id"
                  :class="{ 'is-removed': replacing('reports') }"
                >
                  {{ f.name }}
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div class="form-actions">
          <a-button @click="goToBusiness">Cancel</a-button>
          <a-button
            type="primary"
            html-type="submit"
            class="save-btn"
            :loading="saving"
          >
            Save
          </a-button>
        </div>
      </form>
    </template>
  </MainLayout>
</template>

<style scoped lang="scss">
$brand-900: #0d47a1;
$brand-700: #1565c0;
$ink: #0d2f5e;
$muted: #6b87a6;
$border: #dfe4ea;

/* ---------- breadcrumb ---------- */
.crumbs {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-bottom: 14px;
  font-size: 12.5px;
  flex-wrap: wrap;
}

.crumb-link {
  max-width: 100%;
  padding: 0;
  border: none;
  background: none;
  font: inherit;
  font-weight: 600;
  color: $brand-700;
  text-align: start;
  overflow-wrap: anywhere;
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

/* ---------- form ---------- */
.form-card {
  width: 100%;
  padding: 28px clamp(16px, 3vw, 32px);
  border: 1px solid $border;
  background: #fff;
}

/* two fields per row; each column holds one label + control pair */
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: 32px;
  row-gap: 18px;
}

.field {
  display: flex;
  align-items: flex-start;
  gap: 14px;
}

.field-label {
  width: 140px;
  flex-shrink: 0;
  padding-top: 6px;
  text-align: start;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.3;
  color: $ink;
  overflow-wrap: break-word;
}

.req {
  margin-inline-start: 2px;
  color: #c62828;
}

.field-control {
  flex: 1 1 auto;
  min-width: 0;
}

.full {
  width: 100%;
  max-width: 100%;
}

.locked-input {
  color: $muted !important;
  background: #f5f7fa !important;
}

.field-hint {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  margin: 6px 0 0;
  font-size: 11.5px;
  color: $muted;
}

.field-error {
  margin: 6px 0 0;
  font-size: 11.5px;
  color: #c62828;
}

/* ---------- attachments ---------- */
/* upload buttons stretch like the other inputs so every control lines up */
.field-control :deep(.ant-upload-wrapper),
.field-control :deep(.ant-upload.ant-upload-select) {
  display: block;
  width: 100%;
}

.attach-btn {
  width: 100%;
  text-align: start;
}

/* files already attached; struck through while "Replace" is picked */
.existing-list {
  margin: 4px 0 0;
  padding: 0;
  list-style: none;
  font-size: 11.5px;
  color: $ink;

  li {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .is-removed {
    color: #c62828;
    text-decoration: line-through;
  }
}

/* the add / replace choice sits under its upload button */
.attach-mode {
  display: block;
  margin-top: 8px;
}

/* long file names stay inside the card instead of widening the column */
.field-control :deep(.ant-upload-list) {
  max-width: 100%;
}

.field-control :deep(.ant-upload-list-item-name) {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* ---------- actions ---------- */
.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 24px;
  padding-top: 18px;
  border-top: 1px solid $border;
}

.save-btn {
  min-width: 120px;
  background: $brand-900 !important;
  border-color: $brand-900 !important;
}

/* ---------- empty ---------- */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 70px 16px;
}

.empty-icon {
  font-size: 34px;
  color: #90caf9;
}

.empty-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: $muted;
}

/* ---------- breakpoints ---------- */
/* the two columns get too narrow for label + control, so drop to one */
@media (max-width: 991.98px) {
  .form-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .field-label {
    width: 170px;
  }
}

@media (max-width: 639.98px) {
  .form-card {
    padding: 18px 14px;
  }

  .form-grid {
    row-gap: 16px;
  }

  /* label above the control, both spanning the full width of the card */
  .field {
    flex-direction: column;
    gap: 6px;
  }

  .field-label {
    width: auto;
    padding-top: 0;
    text-align: start;
    font-size: 13.5px;
  }

  .field-control {
    width: 100%;
  }

  /* taller touch targets; 16px text stops iOS zooming in on focus */
  .field-control :deep(.ant-input),
  .field-control :deep(.ant-select-single .ant-select-selector),
  .field-control :deep(.ant-picker),
  .attach-btn {
    height: 40px;
    font-size: 16px;
  }

  .field-control :deep(.ant-select-single .ant-select-selection-item),
  .field-control :deep(.ant-select-single .ant-select-selection-placeholder) {
    line-height: 38px;
  }

  .field-control :deep(.ant-upload-list-item-name) {
    font-size: 12.5px;
  }

  /* full-width stacked buttons instead of a cramped right-aligned pair */
  .form-actions {
    flex-direction: column;
    gap: 8px;
    margin-top: 20px;
  }

  .form-actions :deep(.ant-btn) {
    width: 100%;
    height: 42px;
  }
}
</style>
