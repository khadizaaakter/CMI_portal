<script setup>
import { computed, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { message } from "ant-design-vue";
import dayjs from "dayjs";
import {
  SearchOutlined,
  EyeOutlined,
  EditOutlined,
  DeleteOutlined,
  InboxOutlined,
  RightOutlined,
  PlusOutlined,
} from "@ant-design/icons-vue";

import MainLayout from "@/components/layouts/main_layout.vue";
import TablePagination from "@/components/common/TablePagination.vue";
import {
  deleteStudy,
  getBusinessUnits,
  listStudies,
} from "@/api/cmi";
import { accessibleBusinesses, can } from "@/utilities/permissions";
import { errorMessage } from "@/utilities/api";
import { matchesSearch, searchTerms } from "@/utilities/search";

const route = useRoute();
const router = useRouter();

const businessId = computed(() => route.params.businessId);

/* a unit outside the user's access reads as not found */
const business = ref(null);
const businessLoading = ref(true);

const canAdd = computed(() => can("study-create"));
const canEdit = computed(() => can("study-edit"));
const canDelete = computed(() => can("study-delete"));

/* ---------- table state (filtered + paged on the server) ---------- */
const rows = ref([]);
const total = ref(0);
const loading = ref(false);

const search = ref("");

/* dayjs month picked in the completion-time filter; null while unset */
const completionDate = ref(null);

const page = ref(1);
const pageSize = ref(10);

/* ---------- formatting ---------- */
const monthYear = (date) => (date ? dayjs(date).format("MMMM YYYY") : "—");

const fullDate = (date) => (date ? dayjs(date).format("D MMMM YYYY") : "—");

/* ---------- loading ---------- */
const loadBusiness = async () => {
  businessLoading.value = true;
  try {
    const units = accessibleBusinesses(await getBusinessUnits());
    business.value =
      units.find((u) => String(u.id) === String(businessId.value)) || null;
  } catch (error) {
    business.value = null;
    message.error(errorMessage(error));
  } finally {
    businessLoading.value = false;
  }
};

let requestId = 0;

/* text of a row the multi-word search looks through */
const searchableText = (s) => [
  s.topic,
  s.studyType,
  s.brand,
  s.category,
  monthYear(s.completionDate),
  fullDate(s.completionDate),
];

/*
 * The API matches `search` as one phrase, so a long query ("savlon
 * qualitative march 2026 …") finds nothing. With 2+ words we ask the API
 * for the longest word only, pull every page of that, then keep the rows
 * that contain all the words and page them here.
 */
const SEARCH_BATCH = 100;

const fetchAllMatching = async (params, terms) => {
  const seed = [...terms].sort((a, b) => b.length - a.length)[0];
  const all = [];
  for (let p = 1; ; p++) {
    const { items, total } = await listStudies({
      ...params,
      search: seed,
      page: p,
      per_page: SEARCH_BATCH,
    });
    all.push(...items);
    if (!items.length || all.length >= total) break;
  }
  return all.filter((s) => matchesSearch(searchableText(s), terms.join(" ")));
};

const fetchStudies = async () => {
  if (!business.value) return;

  const current = ++requestId;
  loading.value = true;
  const terms = searchTerms(search.value);
  const params = {
    business_id: businessId.value,
    completion_month: completionDate.value?.format("YYYY-MM"),
  };
  try {
    let result;
    if (terms.length > 1) {
      const matched = await fetchAllMatching(params, terms);
      const start = (page.value - 1) * pageSize.value;
      result = {
        items: matched.slice(start, start + pageSize.value),
        total: matched.length,
      };
    } else {
      result = await listStudies({
        ...params,
        search: terms[0] ?? "",
        page: page.value,
        per_page: pageSize.value,
      });
    }
    /* a slower, older request must not overwrite a newer one */
    if (current !== requestId) return;
    rows.value = result.items;
    total.value = result.total;
  } catch (error) {
    if (current === requestId) message.error(errorMessage(error));
  } finally {
    if (current === requestId) loading.value = false;
  }
};

/* ---------- filters: global search + completion time ---------- */
const hasFilters = computed(
  () => !!search.value.trim() || !!completionDate.value
);

const clearFilters = () => {
  search.value = "";
  completionDate.value = null;
};

/* any filter change starts over at page 1 (the page watcher then fetches) */
const refetchFromStart = () => {
  if (page.value !== 1) page.value = 1;
  else fetchStudies();
};

/* typing waits for a pause before hitting the API */
let searchTimer = null;
watch(search, () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(refetchFromStart, 350);
});

watch([completionDate, pageSize], refetchFromStart);

/* a new page starts at its first row */
const tableScroll = ref(null);

watch(page, () => {
  tableScroll.value?.scrollTo({ top: 0 });
  fetchStudies();
});

const serial = (i) => (page.value - 1) * pageSize.value + i + 1;

/* ---------- row actions ---------- */
const addStudy = () => {
  router.push({
    name: "upload-study",
    params: { businessId: businessId.value },
    query: route.query,
  });
};

/* no "from" here: Back on the details page returns to this table */
const showStudy = (study) => {
  router.push({
    name: "study-detail",
    params: { businessId: businessId.value, id: study.id },
  });
};

/* a click anywhere on the row opens it, unless it only ended a text selection */
const openRow = (study) => {
  if (window.getSelection()?.toString()) return;
  showStudy(study);
};

/* pill colour of a study type */
const typeClass = (type) => {
  const t = (type || "").trim().toLowerCase();
  if (t === "qualitative") return "is-qual";
  if (t === "quantitative") return "is-quant";
  return "is-other";
};

const editStudy = (study) => {
  router.push({
    name: "edit-report",
    params: { businessId: businessId.value, id: study.id },
    query: route.query,
  });
};

const removeStudy = async (study) => {
  try {
    await deleteStudy(study.id);
    message.success("Study deleted");
    /* step back when the last row of a page goes */
    if (rows.value.length === 1 && page.value > 1) page.value -= 1;
    else fetchStudies();
  } catch (error) {
    message.error(errorMessage(error));
  }
};

const load = async () => {
  await loadBusiness();
  await fetchStudies();
};

onMounted(load);

watch(businessId, () => {
  clearTimeout(searchTimer);
  search.value = "";
  completionDate.value = null;
  page.value = 1;
  load();
});

const goBack = () => router.push({ name: "business-units" });
</script>

<template>
  <MainLayout
    :title="business ? business.name : 'Business'"
  >
    <a-spin v-if="businessLoading" class="block py-16" />

    <!-- ---------- not found ---------- -->
    <div v-else-if="!business" class="empty-state">
      <InboxOutlined class="empty-icon" />
      <p class="empty-title">Business module not found</p>
      <a-button type="primary" @click="goBack">Back to Business Units</a-button>
    </div>

    <template v-else>
      <!-- ---------- breadcrumb + title ---------- -->
      <nav class="crumbs" aria-label="Breadcrumb">
        <button type="button" class="crumb-link" @click="goBack">Business Units</button>
        <RightOutlined class="crumb-sep" />
        <span class="crumb-current">{{ business.name }}</span>
      </nav>

      

      <!-- ---------- search + date filter ---------- -->
      <div class="toolbar">
        <div class="search-box">
          <SearchOutlined class="search-icon" />
          <input
            v-model="search"
            type="search"
            maxlength="15"
            class="search-input"
            placeholder="Search anything…"
            aria-label="Search research studies"
          />
        </div>

        <a-date-picker
          v-model:value="completionDate"
          class="date-filter"
          picker="month"
          format="MMMM YYYY"
          placeholder="Completion Time"
          aria-label="Filter by completion time"
          :allow-clear="true"
        />

        <button
          v-if="hasFilters"
          type="button"
          class="reset-btn"
          @click="clearFilters"
        >
          Reset
        </button>


        <a-button v-if="canAdd" type="primary" class="add-btn" @click="addStudy">
          <template #icon><PlusOutlined /></template>
          Add New
        </a-button>
      </div>

      <!-- ---------- table ---------- -->
      <a-spin :spinning="loading">
      <div class="table-card">
        <div ref="tableScroll" class="table-scroll">
          <table class="data-table study-table">
            <thead>
              <tr>
                <th class="col-sl">Sl</th>
                <th class="col-business">Business</th>
                <th class="col-topic">Research Topics</th>
                <th class="col-type">Study Type</th>
                <th>Brand</th>
                <th>Category</th>
                <th class="col-action">Action</th>
              </tr>
            </thead>

            <tbody>
              <tr
                v-for="(study, i) in rows"
                :key="study.id"
                class="data-row study-row"
                @click="openRow(study)"
              >
                <td class="cell-sl">
                  <span class="sl-badge">{{ serial(i) }}</span>
                </td>
                <td>{{ business.name }}</td>
                <td class="cell-topic">
                  <span class="topic-text">{{ study.topic }}</span>
                </td>

                <td class="cell-plain">
                  <span
                    v-if="study.studyType"
                    class="type-pill"
                    :class="typeClass(study.studyType)"
                  >
                    {{ study.studyType }}
                  </span>
                </td>

                <td class="cell-plain">{{ study.brand }}</td>
                <td class="cell-plain">{{ study.category }}</td>

                <!-- the buttons act on their own, without opening the row -->
                <td class="cell-center" @click.stop>
                  <div class="row-actions">
                    <button
                      type="button"
                      class="icon-action show-link"
                      title="Show"
                      :aria-label="`Show ${study.topic}`"
                      @click="showStudy(study)"
                    >
                      <EyeOutlined class="action-icon" />
                    </button>

                    <button
                      v-if="canEdit"
                      type="button"
                      class="icon-action edit-link"
                      title="Edit"
                      :aria-label="`Edit ${study.topic}`"
                      @click="editStudy(study)"
                    >
                      <EditOutlined class="action-icon" />
                    </button>

                    <a-popconfirm
                      v-if="canDelete"
                      title="Delete this study?"
                      ok-text="Delete"
                      cancel-text="Cancel"
                      placement="topRight"
                      :ok-button-props="{ danger: true }"
                      @confirm="removeStudy(study)"
                    >
                      <button
                        type="button"
                        class="icon-action delete-link"
                        title="Delete"
                        :aria-label="`Delete ${study.topic}`"
                      >
                        <DeleteOutlined class="action-icon" />
                      </button>
                    </a-popconfirm>
                  </div>
                </td>
              </tr>

              <tr v-if="!rows.length && !loading">
                <td colspan="7">
                  <div class="table-empty">
                    <InboxOutlined class="empty-icon" />

                    <!-- an empty business needs a way in, not a filter reset -->
                    <template v-if="hasFilters">
                      <p class="empty-title">
                        No studies match the current filters
                      </p>
                      <button
                        type="button"
                        class="clear-btn"
                        @click="clearFilters"
                      >
                        Clear filters
                      </button>
                    </template>

                    <template v-else>
                      <p class="empty-title">No studies added yet</p>
                      <a-button
                        v-if="canAdd"
                        type="primary"
                        class="add-btn"
                        @click="addStudy"
                      >
                        <template #icon><PlusOutlined /></template>
                        Add the first study
                      </a-button>
                    </template>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <TablePagination
          v-model:page="page"
          v-model:page-size="pageSize"
          :total="total"
          item-label="studies"
        />
      </div>
      </a-spin>
    </template>

  </MainLayout>
</template>

<style scoped lang="scss">
@use "@/assets/css/data-table";

$brand-900: #0d47a1;
$brand-700: #1565c0;
$brand-500: #2196f3;
$brand-200: #90caf9;
$brand-50: #e3f2fd;
$ink: #0d2f5e;
$muted: #6b87a6;
$line: #e7effb;

/* ---------- breadcrumb ---------- */
.crumbs {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-bottom: 14px;
  font-size: 12.5px;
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
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ---------- page head ---------- */
.page-head {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}

.back-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  border: 1px solid $brand-50;
  border-radius: 12px;
  background: #fff;
  color: $brand-700;
  font-size: 15px;
  cursor: pointer;
  box-shadow: 0 10px 20px -18px rgba(13, 71, 161, 0.7);
  transition: background 0.22s ease, transform 0.22s ease;

  &:hover {
    background: $brand-50;
    transform: translateX(-2px);
  }
}

.head-copy {
  min-width: 0;
}

.head-title {
  margin: 0;
  font-size: clamp(17px, 2.6vw, 22px);
  font-weight: 700;
  letter-spacing: -0.015em;
  color: $ink;
}

.head-sub {
  margin: 2px 0 0;
  font-size: 12.5px;
  color: #000;
}

/* ---------- toolbar ---------- */
.toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 14px;
}

.search-box {
  position: relative;
  flex: 1 1 0;
  max-width: 320px;
}

.search-icon {
  position: absolute;
  top: 50%;
  inset-inline-start: 15px;
  transform: translateY(-50%);
  font-size: 16px;
  color: $brand-700;
  pointer-events: none;
}

.search-input {
  width: 100%;
  height: 46px;
  padding: 0 16px 0 42px;
  border: 1px solid #6b96c9;
  border-radius: 14px;
  background: #fff;
  font-size: 13.5px;
  color: $ink;
  box-shadow: 0 12px 26px -24px rgba(13, 71, 161, 0.8);
  transition: border-color 0.22s ease, box-shadow 0.22s ease;

  &::placeholder {
    color: #4f6b8a;
  }

  &:focus {
    outline: none;
    border-color: $brand-700;
    box-shadow: 0 0 0 3px rgba(33, 150, 243, 0.28);
  }

  &::-webkit-search-cancel-button {
    cursor: pointer;
  }
}

.date-filter {
  flex: 1 1 0;
  max-width: 320px;
  height: 46px;
  border-radius: 14px;
  border-color: #6b96c9;
  box-shadow: 0 12px 26px -24px rgba(13, 71, 161, 0.8);

  :deep(input) {
    font-size: 13.5px;
    color: $ink;

    &::placeholder {
      color: #4f6b8a;
    }
  }

  :deep(.ant-picker-suffix) {
    color: $brand-700;
  }

  &:hover,
  &:focus-within {
    border-color: $brand-700;
  }
}

.reset-btn {
  flex-shrink: 0;
  height: 46px;
  padding: 0 18px;
  border: 1px solid $brand-50;
  border-radius: 14px;
  background: #fff;
  font-size: 12.5px;
  font-weight: 600;
  color: $brand-700;
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease;

  &:hover {
    background: $brand-50;
    border-color: $brand-200;
  }
}


.add-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border: none !important;
  border-radius: 12px;
  background: $brand-900 !important;
  color: #fff !important;
  font-size: 13.5px;
  font-weight: 600;
  box-shadow: 0 10px 22px -12px rgba(13, 71, 161, 0.95);
  transition: background 0.22s ease, transform 0.18s ease, box-shadow 0.22s ease;

  &:hover,
  &:focus-visible {
    background: $brand-500 !important;
    color: #fff !important;
    box-shadow: 0 12px 26px -12px rgba(33, 150, 243, 0.95);
  }

  &:active {
    transform: scale(0.97);
  }
}

/* the filters sit start-aligned; the action anchors to the far end */
.toolbar .add-btn {
  margin-inline-start: auto;
  flex-shrink: 0;
  height: 46px;
  padding: 0 20px;
}

/* ---------- table (base look: assets/css/_data-table.scss) ---------- */
.study-table {
  min-width: 900px;
}

/* the whole row opens the study */
.study-row {
  cursor: pointer;

  td:last-child {
    cursor: default;
  }

  &:hover,
  &:focus-within {
    .topic-text {
      color: $brand-700;
    }
  }
}

.type-pill {
  display: inline-flex;
  align-items: center;
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 13px;

  &.is-qual {
    background: #dff5f1;
    color: #00695c;
  }

  &.is-quant {
    background: #ece7ff;
    color: #4a2fc4;
  }

  &.is-other {
    background: #e8eef5;
    color: #34506f;
  }
}

.col-sl {
  width: 52px;
}

.col-business {
  width: 170px;
}

.col-topic {
  min-width: 280px;
}

.col-type {
  width: 124px;
}

.col-action {
  width: 120px;
  text-align: center !important;
}

.topic-text {
  transition: color 0.18s ease;
}

.cell-plain {
  white-space: nowrap;
}

.cell-center {
  text-align: center;
}

.cell-dash {
  color: #b6c6da;
}

.table-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 46px 16px;
}

.clear-btn {
  padding: 6px 16px;
  border: 1px solid $brand-50;
  border-radius: 999px;
  background: #fff;
  font-size: 12.5px;
  font-weight: 600;
  color: $brand-700;
  cursor: pointer;

  &:hover {
    background: $brand-50;
  }
}

.table-note {
  margin: 12px 0 0;
  font-size: 11.5px;
  color: $muted;
}

/* ---------- empty / not found ---------- */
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
  font-weight: 600;
  color: $muted;
}

/* ---------- breakpoints ---------- */
@media (max-width: 639.98px) {
  .toolbar {
    flex-wrap: wrap;
  }

  .search-box {
    max-width: none;
    flex: 1 1 100%;
  }

  .date-filter {
    flex: 1 1 100%;
    max-width: none;
  }

  .toolbar .add-btn {
    flex: 1 1 100%;
    justify-content: center;
    margin-inline-start: 0;
  }

}

@media (prefers-reduced-motion: reduce) {
  .back-btn {
    transition-duration: 0.01ms;
  }
}
</style>
