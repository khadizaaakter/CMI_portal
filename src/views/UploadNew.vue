<script setup>
import { computed, onMounted, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { message } from "ant-design-vue";
import {
  PaperClipOutlined,
  RightOutlined,
  UploadOutlined,
} from "@ant-design/icons-vue";

import MainLayout from "@/components/layouts/main_layout.vue";
import {
  brandDropdown,
  businessDropdown,
  ACCEPT,
  categoryDropdown,
  isAllowedFile,
  createStudy,
  studyTypeDropdown,
} from "@/api/cmi";
import { errorMessage, fieldErrors } from "@/utilities/api";
import { accessibleBusinesses } from "@/utilities/permissions";

const route = useRoute();
const router = useRouter();

/* attachment fields: form key (API type) -> label */
const ATTACHMENTS = [
  { key: "brief", label: "Study Brief" },
  { key: "proposal", label: "Study Proposal" },
  { key: "reports", label: "Study Reports" },
];

/* ---------- dropdown options ---------- */
const businessOptions = ref([]);
const typeOptions = ref([]);
const brandOptions = ref([]);
const categoryOptions = ref([]);
const brandsLoading = ref(false);
const categoriesLoading = ref(false);

/* Opened from a business page: that business is fixed and not selectable. */
const parentId = computed(() => route.params.businessId || null);

const parentBusiness = computed(() => {
  if (!parentId.value) return null;
  const option = businessOptions.value.find(
    (o) => String(o.value) === String(parentId.value)
  );
  return { id: parentId.value, name: option?.label || "Business" };
});

/* ---------- form state ---------- */
const form = reactive({
  businessId: parentId.value ? Number(parentId.value) : undefined,
  topic: "",
  studyTypeId: undefined,
  brandId: undefined,
  categoryId: undefined,
  completionTime: null,
});

onMounted(async () => {
  try {
    const [b, t] = await Promise.all([businessDropdown(), studyTypeDropdown()]);
    businessOptions.value = accessibleBusinesses(b, (o) => o.value);
    typeOptions.value = t;
  } catch (error) {
    message.error(errorMessage(error));
  }
});

/* brands follow the business, categories follow the brand */
watch(
  () => form.businessId,
  async (id) => {
    brandOptions.value = [];
    if (!id) return;
    brandsLoading.value = true;
    try {
      brandOptions.value = await brandDropdown(id);
    } catch (error) {
      message.error(errorMessage(error));
    } finally {
      brandsLoading.value = false;
    }
  },
  { immediate: true }
);

watch(
  () => form.brandId,
  async (id) => {
    categoryOptions.value = [];
    if (!id) return;
    categoriesLoading.value = true;
    try {
      categoryOptions.value = await categoryDropdown(id);
    } catch (error) {
      message.error(errorMessage(error));
    } finally {
      categoriesLoading.value = false;
    }
  }
);

const onBusinessChange = () => {
  form.brandId = undefined;
  form.categoryId = undefined;
};

const onBrandChange = () => (form.categoryId = undefined);

/* select search matches the option label, not its id */
const filterOption = (input, option) =>
  option.label.toLowerCase().includes(input.toLowerCase());

const files = reactive({
  brief: [],
  proposal: [],
  reports: [],
});

const errors = reactive({});
const saving = ref(false);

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

/* ---------- submit ---------- */
const validate = () => {
  Object.keys(errors).forEach((k) => delete errors[k]);

  if (!form.businessId) errors.businessId = "Select a business.";
  if (!form.topic.trim()) errors.topic = "Study topic is required.";
  if (!form.studyTypeId) errors.studyTypeId = "Select a study type.";
  if (!form.brandId) errors.brandId = "Select a brand.";
  if (!form.categoryId) errors.categoryId = "Select a category.";
  if (!form.completionTime) errors.completionTime = "Select a completion date.";

  for (const { key, label } of ATTACHMENTS) {
    if (!files[key].length) errors[key] = `Attach at least one ${label} file.`;
  }

  return !Object.keys(errors).length;
};

/* API field -> form error key */
const ERROR_KEYS = {
  business_id: "businessId",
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
  const byField = fieldErrors(error);
  let shown = false;
  Object.entries(byField).forEach(([field, msg]) => {
    /* "study_brief.0" -> "study_brief" */
    const key = ERROR_KEYS[field.split(".")[0]];
    if (key) {
      errors[key] = msg;
      shown = true;
    }
  });
  if (!shown) message.error(errorMessage(error, "Could not add the study"));
};

const rawFiles = (key) => files[key].map((f) => f.originFileObj || f);

const submit = async () => {
  if (!validate()) return;

  saving.value = true;
  try {
    await createStudy(
      {
        business_id: form.businessId,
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
      }
    );

    message.success("Study added");
    router.push({
      name: "business-detail",
      params: { businessId: form.businessId },
      query: route.query,
    });
  } catch (error) {
    showServerErrors(error);
  } finally {
    saving.value = false;
  }
};

const goHome = () => router.push({ name: "business-units" });

/* Cancel returns to wherever the form was opened from. */
const goBack = () =>
  parentBusiness.value
    ? router.push({
        name: "business-detail",
        params: { businessId: parentBusiness.value.id },
        query: route.query,
      })
    : goHome();
</script>

<template>
  <MainLayout title="Add Study">
    <!-- ---------- breadcrumb ---------- -->
    <nav class="crumbs" aria-label="Breadcrumb">
      <button type="button" class="crumb-link" @click="goHome">Business Units</button>
      <RightOutlined class="crumb-sep" />
      <template v-if="parentBusiness">
        <button type="button" class="crumb-link" @click="goBack">
          {{ parentBusiness.name }}
        </button>
        <RightOutlined class="crumb-sep" />
      </template>
      <span class="crumb-current">Add New</span>
    </nav>

    <!-- ---------- form ---------- -->
    <form class="form-card" @submit.prevent="submit">
      <!-- two label + control pairs per row; attachments close the grid -->
      <div class="form-grid">
        <div class="field">
          <label class="field-label" for="business-name">
            Business Name<span class="req">*</span>
          </label>
          <div class="field-control">
            <a-select
              id="business-name"
              v-model:value="form.businessId"
              class="full"
              show-search
              placeholder="Select business module"
              :disabled="!!parentBusiness"
              :filter-option="filterOption"
              @change="onBusinessChange"
              :options="businessOptions"
            />
            <p v-if="errors.businessId" class="field-error">{{ errors.businessId }}</p>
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
              :placeholder="form.businessId ? 'Select brand' : 'Select a business first'"
              :disabled="!form.businessId"
              :loading="brandsLoading"
              :options="brandOptions"
              :filter-option="filterOption"
              @change="onBrandChange"
              :not-found-content="'No brands — add them under Settings › Brands'"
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
              :not-found-content="'No categories — add them under Settings › Categories'"
            />
            <p v-if="errors.categoryId" class="field-error">
              {{ errors.categoryId }}
            </p>
          </div>
        </div>

        <div class="field">
          <label class="field-label" for="completion-date">
            Completion Date<span class="req">*</span>
          </label>
          <div class="field-control">
            <a-date-picker
              id="completion-date"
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

        <!-- brief + proposal share a row; study reports takes the last one -->
        <div
          v-for="item in ATTACHMENTS.slice(0, 2)"
          :key="item.key"
          class="field"
        >
          <span class="field-label">
            {{ item.label }}<span class="req">*</span>
          </span>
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

            <p v-if="errors[item.key]" class="field-error">
              {{ errors[item.key] }}
            </p>
            <p v-else-if="files[item.key].length" class="field-hint">
              <PaperClipOutlined />
              {{ files[item.key].length }} file(s) selected
            </p>
          </div>
        </div>

        <div class="field">
          <span class="field-label">Study Reports<span class="req">*</span></span>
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

            <p v-if="errors.reports" class="field-error">
              {{ errors.reports }}
            </p>
            <p v-else-if="files.reports.length" class="field-hint">
              <PaperClipOutlined />
              {{ files.reports.length }} file(s) selected
            </p>
          </div>
        </div>
      </div>

      <div class="form-actions">
        <a-button @click="goBack">Cancel</a-button>
        <a-button
          type="primary"
          html-type="submit"
          class="submit-btn"
          :loading="saving"
        >
          Submit
        </a-button>
      </div>
    </form>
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
  padding: 0;
  border: none;
  background: none;
  font: inherit;
  font-weight: 600;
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
  color: $ink;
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
}

.field-hint {
  display: flex;
  align-items: center;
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

/* ---------- actions ---------- */
.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 24px;
  padding-top: 18px;
  border-top: 1px solid $border;
}

.submit-btn {
  min-width: 120px;
  background: $brand-900 !important;
  border-color: $brand-900 !important;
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
