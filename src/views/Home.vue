<script setup>
import { computed, nextTick, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import {
  AppstoreOutlined,
  ExperimentOutlined,
  TagsOutlined,
  FileSearchOutlined,
  CalendarOutlined,
  RightOutlined,
  AimOutlined,
  CheckCircleFilled,
  MinusCircleFilled,
  RiseOutlined,
  ClockCircleOutlined,
  ApartmentOutlined,
} from "@ant-design/icons-vue";

import MainLayout from "@/components/layouts/main_layout.vue";
import ColumnChart from "@/components/common/ColumnChart.vue";
import DonutChart from "@/components/common/DonutChart.vue";
import { dashboardDetails, dashboardSummary, studyTypeDropdown } from "@/api/cmi";
import { useLoginStore } from "@/stores/login";
import { errorMessage } from "@/utilities/api";
import { showNotification } from "@/utilities/notification";
import { can } from "@/utilities/permissions";

const route = useRoute();
const router = useRouter();
const loginStore = useLoginStore();

/* card figures, counted by the API within the user's Access Limit
   (assigned businesses, brands and categories) */
const summary = ref({
  businessUnits: 0,
  brands: 0,
  categories: 0,
  studies: 0,
  lastCompletion: null,
});
const types = ref([]);
const loading = ref(true);

/* rows behind the cards (tables + charts) */
const details = ref({ units: [], studies: [], brands: [], types: [] });
const detailsLoading = ref(true);

/* ---------- count-up figures on the cards ---------- */
const shown = ref({ units: 0, studies: 0, brands: 0, types: 0 });

const countUp = (target) => {
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (reduce) {
    shown.value = { ...target };
    return;
  }
  const from = { ...shown.value };
  const start = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - start) / 900);
    const ease = 1 - Math.pow(1 - k, 3);
    shown.value = Object.fromEntries(
      Object.keys(target).map((key) => [
        key,
        Math.round(from[key] + (target[key] - from[key]) * ease),
      ])
    );
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
};

/* each figure loads on its own, so one failing call doesn't blank the strip */
onMounted(async () => {
  const [s, t] = await Promise.allSettled([dashboardSummary(), studyTypeDropdown()]);

  if (s.status === "fulfilled") summary.value = s.value;
  if (t.status === "fulfilled") types.value = t.value;

  const failed = [s, t].find((r) => r.status === "rejected");
  if (failed) showNotification("error", errorMessage(failed.reason));
  loading.value = false;

  countUp({
    units: summary.value.businessUnits,
    studies: summary.value.studies,
    brands: summary.value.brands,
    types: types.value.length,
  });
});

/* tables + charts load after the figures, so the strip never waits on them */
onMounted(async () => {
  try {
    details.value = await dashboardDetails();
  } catch (e) {
    showNotification("error", errorMessage(e));
  } finally {
    detailsLoading.value = false;
  }
});

/* ---------- welcome banner ---------- */
const greeting = computed(() => {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
});

const today = new Date().toLocaleDateString("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

const thisYear = new Date().getFullYear();

const studiesThisYear = () =>
  details.value.studies.filter((s) => (s.completionDate || "").startsWith(`${thisYear}`))
    .length;

const activeUnits = () => details.value.units.filter((u) => u.studies > 0).length;

/* ---------- dashboard summary ---------- */
const monthYear = (iso) =>
  iso
    ? new Date(iso).toLocaleDateString("en-GB", {
        month: "short",
        year: "numeric",
      })
    : null;

const latestCompletion = computed(() => monthYear(summary.value.lastCompletion));

const stats = computed(() => [
  {
    key: "units",
    label: "Business Units",
    value: summary.value.businessUnits,
    hint: `${summary.value.brands} brands covered`,
    icon: AppstoreOutlined,
    accent: "blue",
    permission: "business-unit-list",
  },
  {
    key: "studies",
    label: "Total Studies",
    permission: "study-list",
    value: summary.value.studies,
    hint: latestCompletion.value
      ? `Latest: ${latestCompletion.value}`
      : "No studies yet",
    icon: ExperimentOutlined,
    accent: "violet",
  },
  {
    key: "brands",
    label: "Brands",
    value: summary.value.brands,
    hint: `${summary.value.categories} categories`,
    icon: TagsOutlined,
    accent: "teal",
    permission: "brand-list",
  },
  {
    key: "types",
    label: "Study Types",
    value: types.value.length,
    hint: types.value.map((t) => t.label).join(" · ") || "None yet",
    icon: FileSearchOutlined,
    accent: "amber",
    permission: "study-type-list",
  },
]);

/* ---------- colours ----------
   Card accents tint the table and the single-series charts of that card.
   Entities with a fixed identity (business units, study types) keep one
   colour everywhere: table dot, bar, donut slice. Slots come from a
   CVD-validated categorical palette, in fixed order, never cycled. */
const ACCENTS = {
  blue: "#1565c0",
  violet: "#5b34b8",
  teal: "#0f8a78",
  amber: "#c46a00",
};

const SERIES = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"];
const OTHER = "#9aa9bb";

/* units take slots 1–4, study types slots 5–8, so the two never share a colour */
const slotColor = (rows, name, first) => {
  const i = [...rows].sort((a, b) => a.id - b.id).findIndex((r) => r.name === name);
  return i >= 0 && i < 4 ? SERIES[first + i] : OTHER;
};

const unitColor = (name) => slotColor(details.value.units, name, 0);
const typeColor = (name) => slotColor(details.value.types, name, 4);

const entityColor = (field, name) =>
  field === "business" ? unitColor(name) : field === "studyType" ? typeColor(name) : null;

/* ---------- selected card → table below ---------- */
const selected = ref(null); /* "units" | "studies" | "brands" | "types" */
const focus = ref(null); /* table row the charts zoom into: { id, name } */
const tableSearch = ref("");

const canOpenCard = (stat) => can(stat.permission);

/* ?card=… reopens the card the user left from */
selected.value =
  stats.value.find((s) => s.key === route.query.card && canOpenCard(s))?.key ?? null;

/* Business Units by default, else the first card the user may open */
const activeCard = () =>
  selected.value ?? stats.value.find(canOpenCard)?.key ?? null;

const activeStat = () => stats.value.find((s) => s.key === activeCard()) ?? null;

const accentColor = () => ACCENTS[activeStat()?.accent] ?? ACCENTS.blue;

const selectCard = (stat) => {
  if (!canOpenCard(stat) || activeCard() === stat.key) return;
  selected.value = stat.key;
  /* kept in the URL, so coming back to the dashboard reopens this card */
  router.replace({ query: { ...route.query, card: stat.key } });
  focus.value = null;
  tableSearch.value = "";
};

const byText = (key) => (a, b) => String(a[key] || "").localeCompare(String(b[key] || ""));
const byNumber = (key) => (a, b) => (a[key] || 0) - (b[key] || 0);

const lastCol = {
  title: "Last completed",
  dataIndex: "lastCompletion",
  key: "lastCompletion",
  sorter: byText("lastCompletion"),
  width: 150,
};

/* focusKey: the study field a row of this table matches, for the charts */
const CARD_TABLES = {
  units: {
    title: "Business units",
    sub: "Brands, categories and studies per unit",
    focusKey: "businessId",
    columns: [
      { title: "Business unit", dataIndex: "name", key: "unitName", sorter: byText("name") },
      { title: "Brands", dataIndex: "brands", key: "badge", sorter: byNumber("brands"), align: "center", width: 100 },
      { title: "Categories", dataIndex: "categories", key: "badge", sorter: byNumber("categories"), align: "center", width: 110 },
      { title: "Studies", dataIndex: "studies", key: "studies", sorter: byNumber("studies"), width: 180, defaultSortOrder: "descend" },
      lastCol,
    ],
    search: ["name"],
  },
  studies: {
    title: "All studies",
    sub: "Newest completion first",
    focusKey: null,
    columns: [
      { title: "Study topic", dataIndex: "topic", key: "topic", sorter: byText("topic"), ellipsis: true },
      { title: "Business unit", dataIndex: "business", key: "business", sorter: byText("business"), ellipsis: true },
      { title: "Brand", dataIndex: "brand", key: "brand", sorter: byText("brand"), ellipsis: true },
      { title: "Category", dataIndex: "category", key: "category", sorter: byText("category"), ellipsis: true },
      { title: "Study type", dataIndex: "studyType", key: "studyType", sorter: byText("studyType"), width: 140 },
      { title: "Completed", dataIndex: "completionDate", key: "date", sorter: byText("completionDate"), width: 130 },
    ],
    search: ["topic", "business", "brand", "category", "studyType"],
  },
  brands: {
    title: "Brands",
    sub: "Categories and studies per brand",
    focusKey: "brandId",
    columns: [
      { title: "Brand", dataIndex: "name", key: "strong", sorter: byText("name") },
      { title: "Business unit", dataIndex: "business", key: "business", sorter: byText("business") },
      { title: "Categories", dataIndex: "categories", key: "badge", sorter: byNumber("categories"), align: "center", width: 110 },
      { title: "Studies", dataIndex: "studies", key: "studies", sorter: byNumber("studies"), width: 170 },
      lastCol,
      { title: "Status", dataIndex: "active", key: "active", width: 110 },
    ],
    search: ["name", "business"],
  },
  types: {
    title: "Study types",
    sub: "How studies split across types",
    focusKey: "studyTypeId",
    columns: [
      { title: "Study type", dataIndex: "name", key: "typeName", sorter: byText("name") },
      { title: "Studies", dataIndex: "studies", key: "studies", sorter: byNumber("studies"), width: 200, defaultSortOrder: "descend" },
      { title: "Share", dataIndex: "share", key: "share", align: "right", width: 100 },
      lastCol,
    ],
    search: ["name"],
  },
};

const cardTable = () => CARD_TABLES[activeCard()] ?? null;

const totalStudies = () => details.value.studies.length;

const cardRows = () => {
  const table = cardTable();
  if (!table) return [];
  let rows = details.value[activeCard()] || [];

  if (activeCard() === "types") {
    const total = totalStudies();
    rows = rows.map((t) => ({
      ...t,
      share: total ? `${Math.round((t.studies / total) * 100)}%` : "–",
    }));
  }

  const q = tableSearch.value.trim().toLowerCase();
  if (!q) return rows;
  return rows.filter((r) =>
    table.search.some((k) => String(r[k] || "").toLowerCase().includes(q))
  );
};

/* the studies column draws a small bar against the table's largest count */
const maxStudies = () =>
  Math.max(1, ...(details.value[activeCard()] || []).map((r) => r.studies || 0));

const openStudy = (study) =>
  router.push({
    name: "study-detail",
    params: { businessId: study.businessId, id: study.id },
    query: { from: "dashboard" },
  });

/* the charts sit below the table, so focusing a row brings them into view */
const insightsHead = ref(null);

const scrollToInsights = async () => {
  await nextTick();
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  insightsHead.value?.scrollIntoView({
    behavior: reduce ? "auto" : "smooth",
    block: "start",
  });
};

/* units / brands / types: a row click zooms the charts into it (again to clear);
   studies: a row click opens the study's details */
const cardRowProps = (row) => {
  if (cardTable()?.focusKey) {
    return {
      class: ["row-link", { "row-focused": focus.value?.id === row.id }],
      onClick: () => {
        const clearing = focus.value?.id === row.id;
        focus.value = clearing ? null : { id: row.id, name: row.name };
        if (!clearing) scrollToInsights();
      },
    };
  }
  return can("study-list")
    ? { class: "row-link", onClick: () => openStudy(row) }
    : {};
};

const rowHint = () =>
  cardTable()?.focusKey
    ? "Click a row to focus the charts on it"
    : can("study-list")
      ? "Click a row to see its details"
      : "";

/* ---------- charts: follow the selected card and the focused row ---------- */
const scopedStudies = () => {
  const key = cardTable()?.focusKey;
  return key && focus.value
    ? details.value.studies.filter((s) => s[key] === focus.value.id)
    : details.value.studies;
};

const chartScope = () =>
  focus.value ? focus.value.name : `All ${cardTable()?.title.toLowerCase() ?? ""}`;

/* redraws (and re-animates) the charts whenever card or focus changes */
const chartKey = () => `${activeCard()}-${focus.value?.id ?? "all"}`;

const lastMonths = (n) => {
  const now = new Date();
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (n - 1 - i), 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });
};

const monthLabel = (ym, opts) =>
  new Date(`${ym}-01T00:00:00`).toLocaleDateString("en-GB", opts);

const trendPoints = () => {
  const counts = {};
  scopedStudies().forEach((s) => {
    const ym = (s.completionDate || "").slice(0, 7);
    if (ym) counts[ym] = (counts[ym] || 0) + 1;
  });
  return lastMonths(12).map((ym) => ({
    label: monthLabel(ym, { month: "short" }).slice(0, 3),
    tip: monthLabel(ym, { month: "long", year: "numeric" }),
    value: counts[ym] || 0,
  }));
};

const trendTotal = () => trendPoints().reduce((n, p) => n + p.value, 0);

const fieldOf = (s, field) =>
  field === "year" ? (s.completionDate || "").slice(0, 4) : s[field];

const countBy = (studies, field) => {
  const counts = {};
  studies.forEach((s) => {
    const name = fieldOf(s, field) || "Unassigned";
    counts[name] = (counts[name] || 0) + 1;
  });
  return Object.entries(counts).sort((x, y) => y[1] - x[1]);
};

/* donut: study-type mix, or the business-unit mix on the Study Types card */
const donutField = () => (activeCard() === "types" ? "business" : "studyType");

const donutTitle = () =>
  donutField() === "business" ? "Business unit mix" : "Study type mix";

const donutSlices = () => {
  const field = donutField();
  const slices = [];
  let other = 0;
  countBy(scopedStudies(), field).forEach(([name, value]) => {
    const color = entityColor(field, name);
    if (color && color !== OTHER) slices.push({ name, value, color });
    else other += value;
  });
  if (other) slices.push({ name: "Other", value: other, color: OTHER });
  return slices;
};

/* the two bar breakdowns each card shows: [overall, when a row is focused] */
const BREAKDOWNS = {
  units: [
    { all: ["business", "Studies by business unit"], focus: ["brand", "Studies by brand"] },
    { all: ["category", "Top categories"], focus: ["category", "Studies by category"] },
  ],
  studies: [
    { all: ["business", "Studies by business unit"] },
    { all: ["brand", "Top brands by studies"] },
  ],
  brands: [
    { all: ["brand", "Top brands by studies"], focus: ["category", "Studies by category"] },
    { all: ["business", "Studies by business unit"], focus: ["year", "Studies by year"] },
  ],
  types: [
    { all: ["category", "Top categories"], focus: ["brand", "Studies by brand"] },
    { all: ["brand", "Top brands by studies"], focus: ["category", "Studies by category"] },
  ],
};

const TOP_BARS = 8;

const breakdowns = () => {
  const studies = scopedStudies();
  return (BREAKDOWNS[activeCard()] || []).map((b, i) => {
    const [field, title] = (focus.value && b.focus) || b.all;
    const sorted = countBy(studies, field);
    const shownBars = sorted.slice(0, TOP_BARS);
    const max = Math.max(1, ...shownBars.map(([, n]) => n));
    return {
      key: `${i}-${field}`,
      title,
      sub:
        sorted.length > TOP_BARS
          ? `Top ${TOP_BARS} of ${sorted.length}`
          : `${sorted.length} ${sorted.length === 1 ? "group" : "groups"}`,
      bars: shownBars.map(([name, count]) => ({
        name,
        count,
        color: entityColor(field, name),
        share: Math.round((count / Math.max(1, studies.length)) * 100),
        pct: (count / max) * 100,
      })),
    };
  });
};

/* single-series bars wear the card's accent; entity bars their own colour */
const barStyle = (bar, i) => ({
  width: `${bar.pct}%`,
  background: bar.color ?? `linear-gradient(90deg, ${accentColor()}, ${accentColor()}99)`,
  animationDelay: `${i * 50}ms`,
});
</script>

<template>
  <MainLayout title="Dashboard">
    <!-- ---------- welcome banner ---------- -->
    <section class="welcome">
      <div class="welcome-text">
        <p class="welcome-date"><CalendarOutlined /> {{ today }}</p>
        <h2 class="welcome-title">
          {{ greeting }}, {{ loginStore.displayName }}
        </h2>
      </div>

      <div v-if="!detailsLoading" class="welcome-chips">
        <span class="chip">
          <RiseOutlined />
          <strong>{{ studiesThisYear() }}</strong> studies in {{ thisYear }}
        </span>
        <span class="chip">
          <ApartmentOutlined />
          <strong>{{ activeUnits() }}</strong> of {{ details.units.length }} units active
        </span>
        <span v-if="latestCompletion" class="chip">
          <ClockCircleOutlined /> Latest <strong>{{ latestCompletion }}</strong>
        </span>
      </div>
    </section>

    <!-- ---------- cards: a card picks the table below ---------- -->
    <section class="cards" aria-label="Portfolio overview">
      <component
        :is="canOpenCard(stat) ? 'button' : 'div'"
        v-for="stat in stats"
        :key="stat.key"
        :type="canOpenCard(stat) ? 'button' : null"
        class="card"
        :class="[`accent-${stat.accent}`, { clickable: canOpenCard(stat), active: activeCard() === stat.key }]"
        :aria-pressed="canOpenCard(stat) ? activeCard() === stat.key : null"
        @click="selectCard(stat)"
      >
        <span class="card-glow" aria-hidden="true"></span>
        <span class="card-icon"><component :is="stat.icon" /></span>
        <span class="card-body">
          <span class="card-label">{{ stat.label }}</span>
          <span class="card-value">{{ loading ? "…" : shown[stat.key] }}</span>
          <span class="card-hint">{{ stat.hint }}</span>
        </span>
        <RightOutlined v-if="canOpenCard(stat)" class="card-arrow" />
      </component>
    </section>

    <Transition name="swap" mode="out-in">
      <div
        v-if="cardTable()"
        :key="activeCard()"
        class="detail"
        :class="`accent-${activeStat()?.accent}`"
      >
        <!-- ---------- table of the selected card ---------- -->
        <section class="panel table-panel">
          <header class="panel-head">
            <div class="head-title">
              <span class="head-icon"><component :is="activeStat()?.icon" /></span>
              <div>
                <h3 class="panel-title">{{ cardTable().title }}</h3>
                <p class="panel-sub">
                  {{ cardTable().sub }}<template v-if="rowHint()"> · {{ rowHint() }}</template>
                </p>
              </div>
            </div>
            <a-input-search
              v-model:value="tableSearch"
              placeholder="Search"
              allow-clear
              class="table-search"
            />
          </header>

          <a-table
            class="color-table"
            :columns="cardTable().columns"
            :data-source="cardRows()"
            :loading="detailsLoading"
            :custom-row="cardRowProps"
            :pagination="{ pageSize: 8, showSizeChanger: true, pageSizeOptions: ['8', '20', '50'], showTotal: (n) => `${n} rows` }"
            :scroll="{ x: 760 }"
            row-key="id"
            size="middle"
          >
            <template #bodyCell="{ column, text }">
              <template v-if="column.key === 'unitName' || column.key === 'business'">
                <span class="entity">
                  <span class="dot" :style="{ background: unitColor(text) }"></span>
                  <span :class="{ strong: column.key === 'unitName' }">{{ text || "–" }}</span>
                </span>
              </template>
              <template v-else-if="column.key === 'typeName' || column.key === 'studyType'">
                <span class="type-pill">
                  <span class="dot" :style="{ background: typeColor(text) }"></span>
                  {{ text || "–" }}
                </span>
              </template>
              <template v-else-if="column.key === 'strong' || column.key === 'topic'">
                <span class="strong">{{ text }}</span>
              </template>
              <template v-else-if="column.key === 'badge'">
                <span class="badge">{{ text }}</span>
              </template>
              <template v-else-if="column.key === 'studies'">
                <span class="meter">
                  <span class="meter-value">{{ text }}</span>
                  <span class="meter-track">
                    <span class="meter-fill" :style="{ width: `${(text / maxStudies()) * 100}%` }"></span>
                  </span>
                </span>
              </template>
              <template v-else-if="column.key === 'share'">
                <span class="share">{{ text }}</span>
              </template>
              <template v-else-if="column.key === 'lastCompletion' || column.key === 'date'">
                <span v-if="text" class="date"><CalendarOutlined /> {{ monthYear(text) }}</span>
                <span v-else class="muted">–</span>
              </template>
              <template v-else-if="column.key === 'active'">
                <span class="status" :class="text ? 'on' : 'off'">
                  <CheckCircleFilled v-if="text" />
                  <MinusCircleFilled v-else />
                  {{ text ? "Active" : "Inactive" }}
                </span>
              </template>
            </template>
          </a-table>
        </section>

        <!-- ---------- charts for the selected card / focused row ---------- -->
        <div ref="insightsHead" class="insights-head">
          <h3 class="insights-title">Insights</h3>
          <a-tag
            v-if="focus"
            closable
            class="focus-tag"
            @close.prevent="focus = null"
          >
            <AimOutlined /> {{ focus.name }}
          </a-tag>
          <span v-else class="panel-sub">{{ chartScope() }}</span>
        </div>

        <div :key="chartKey()" class="charts">
          <section class="panel chart-trend">
            <header class="panel-head">
              <div>
                <h3 class="panel-title">Studies completed per month</h3>
                <p class="panel-sub">
                  Last 12 months · {{ chartScope() }}
                  <template v-if="!detailsLoading"> · {{ trendTotal() }} studies</template>
                </p>
              </div>
            </header>

            <a-skeleton v-if="detailsLoading" active :title="false" :paragraph="{ rows: 5 }" />
            <a-empty
              v-else-if="!trendTotal()"
              class="panel-empty"
              description="No studies completed in the last 12 months"
            />
            <ColumnChart
              v-else
              :points="trendPoints()"
              :height="190"
              :color="accentColor()"
              unit="studies"
            />
          </section>

          <section class="panel chart-donut">
            <header class="panel-head">
              <div>
                <h3 class="panel-title">{{ donutTitle() }}</h3>
                <p class="panel-sub">{{ chartScope() }}</p>
              </div>
            </header>

            <a-skeleton v-if="detailsLoading" active :title="false" :paragraph="{ rows: 4 }" />
            <a-empty v-else-if="!donutSlices().length" class="panel-empty" description="No studies yet" />
            <div v-else class="donut-body">
              <DonutChart :slices="donutSlices()" center-label="studies" />
            </div>
          </section>

          <section v-for="chart in breakdowns()" :key="chart.key" class="panel chart-bars">
            <header class="panel-head">
              <div>
                <h3 class="panel-title">{{ chart.title }}</h3>
                <p class="panel-sub">{{ chart.sub }} · {{ chartScope() }}</p>
              </div>
            </header>

            <a-skeleton v-if="detailsLoading" active :title="false" :paragraph="{ rows: 4 }" />
            <a-empty v-else-if="!chart.bars.length" class="panel-empty" description="No studies yet" />
            <ul v-else class="bars">
              <li
                v-for="(bar, i) in chart.bars"
                :key="bar.name"
                class="bar-row"
                :title="`${bar.name}: ${bar.count} studies (${bar.share}%)`"
              >
                <span class="bar-name">
                  <span v-if="bar.color" class="dot" :style="{ background: bar.color }"></span>
                  <span class="bar-label">{{ bar.name }}</span>
                </span>
                <span class="bar-track">
                  <span class="bar-fill" :style="barStyle(bar, i)"></span>
                </span>
                <span class="bar-count">
                  {{ bar.count }}
                  <span class="bar-share">{{ bar.share }}%</span>
                </span>
              </li>
            </ul>
          </section>
        </div>
      </div>
    </Transition>
  </MainLayout>
</template>

<style scoped lang="scss">
$brand-700: #1565c0;
$ink: #0d2f5e;
$muted: #6b87a6;

/* each card colour: solid accent, gradient partner, soft tint */
.accent-blue {
  --accent: #1565c0;
  --accent-deep: #0d47a1;
  --accent-2: #1e88e5;
  --accent-soft: #e3f2fd;
}

.accent-violet {
  --accent: #5b34b8;
  --accent-deep: #45238f;
  --accent-2: #8a63d8;
  --accent-soft: #eee7fd;
}

.accent-teal {
  --accent: #0f8a78;
  --accent-deep: #0b5e52;
  --accent-2: #1fa58d;
  --accent-soft: #ddf5f1;
}

.accent-amber {
  --accent: #c46a00;
  --accent-deep: #8f4c00;
  --accent-2: #e98f1a;
  --accent-soft: #fff1dc;
}

/* ---------- welcome banner ---------- */
.welcome {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px 16px;
  margin-bottom: 14px;
  padding: 12px clamp(14px, 2vw, 22px);
  border-radius: 14px;
  background:
    radial-gradient(circle at 92% 10%, rgba(255, 255, 255, 0.18) 0, transparent 34%),
    radial-gradient(circle at 75% 140%, rgba(0, 184, 148, 0.45) 0, transparent 45%),
    radial-gradient(circle at 10% -40%, rgba(138, 99, 216, 0.55) 0, transparent 50%),
    linear-gradient(120deg, #0b3d91 0%, $brand-700 50%, #1e88e5 100%);
  color: #fff;
  box-shadow: 0 14px 34px -16px rgba(13, 71, 161, 0.65);
  overflow: hidden;
}

.welcome-date {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 0 0 2px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.02em;
  opacity: 0.85;
}

.welcome-title {
  margin: 0;
  font-size: clamp(16px, 1.6vw, 19px);
  font-weight: 700;
  letter-spacing: -0.01em;
  color: #fff;
}

.welcome-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border: 1px solid rgba(255, 255, 255, 0.25);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
  backdrop-filter: blur(6px);
  font-size: 12px;
  white-space: nowrap;
  animation: rise 0.5s ease both;

  strong {
    font-weight: 800;
  }

  &:nth-child(2) {
    animation-delay: 80ms;
  }

  &:nth-child(3) {
    animation-delay: 160ms;
  }
}

/* ---------- cards ---------- */
.cards {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: clamp(12px, 1.6vw, 18px);
  margin-bottom: clamp(16px, 2.2vw, 22px);
}

.card {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  margin: 0;
  padding: 12px 14px;
  border: 1px solid color-mix(in srgb, var(--accent) 18%, transparent);
  border-radius: 14px;
  background: linear-gradient(145deg, var(--accent-soft) 0%, #fff 70%);
  font: inherit;
  text-align: start;
  color: $ink;
  overflow: hidden;
  box-shadow: 0 1px 2px rgba(13, 47, 94, 0.05);
  transition: transform 0.2s ease, box-shadow 0.2s ease, background 0.25s ease,
    color 0.25s ease;

  &.clickable {
    cursor: pointer;

    &:hover,
    &:focus-visible {
      transform: translateY(-3px);
      box-shadow: 0 14px 28px -16px var(--accent);
      outline: none;
    }

    &:focus-visible {
      box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 35%, transparent);
    }
  }

  /* the selected card turns solid */
  &.active {
    border-color: transparent;
    background: linear-gradient(135deg, var(--accent-deep) 0%, var(--accent) 45%, var(--accent-2) 100%);
    color: #fff;
    box-shadow: 0 16px 32px -14px var(--accent);

    .card-label,
    .card-hint {
      color: rgba(255, 255, 255, 0.85);
    }

    .card-value {
      color: #fff;
    }

    .card-icon {
      background: rgba(255, 255, 255, 0.2);
      color: #fff;
    }

    .card-arrow {
      color: #fff;
    }

    .card-glow {
      opacity: 1;
    }
  }
}

/* decorative circles in the corner */
.card-glow {
  position: absolute;
  inset-block-start: -45px;
  inset-inline-end: -45px;
  width: 100px;
  height: 100px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.35) 0, rgba(255, 255, 255, 0) 70%);
  box-shadow: 0 0 0 18px rgba(255, 255, 255, 0.06), 0 0 0 40px rgba(255, 255, 255, 0.04);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.25s ease;
}

.card-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.card-label {
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--accent);
}

.card-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  flex-shrink: 0;
  border-radius: 10px;
  font-size: 16px;
  background: var(--accent);
  color: #fff;
  box-shadow: 0 8px 16px -8px var(--accent);
  transition: background 0.25s ease;
}

.card-value {
  font-size: 22px;
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: -0.02em;
  color: $ink;
}

.card-hint {
  font-size: 11.5px;
  line-height: 1.45;
  color: $muted;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card-arrow {
  flex-shrink: 0;
  font-size: 11px;
  color: color-mix(in srgb, var(--accent) 55%, transparent);
  transition: transform 0.2s ease, color 0.2s ease;
}

.card.clickable:hover .card-arrow {
  color: var(--accent);
  transform: translateX(2px);
}

/* ---------- panels ---------- */
.panel {
  padding: clamp(16px, 2.2vw, 22px);
  border: 1px solid #e3ecf7;
  border-radius: 18px;
  background: #fff;
  box-shadow:
    0 1px 2px rgba(13, 47, 94, 0.04),
    0 10px 28px -18px rgba(13, 47, 94, 0.22);
}

.panel-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 14px;
}

.panel-title {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  color: $ink;
}

.panel-sub {
  margin: 2px 0 0;
  font-size: 12px;
  color: $muted;
}

.panel-empty {
  margin: 24px 0;
}

/* ---------- table of the selected card ---------- */
.detail {
  --tint: color-mix(in srgb, var(--accent) 7%, #fff);
}

.table-panel {
  margin-bottom: clamp(18px, 2.4vw, 26px);
  border-top: 4px solid var(--accent);
}

.head-title {
  display: flex;
  align-items: center;
  gap: 12px;
}

.head-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  border-radius: 12px;
  background: linear-gradient(135deg, var(--accent), var(--accent-2));
  color: #fff;
  font-size: 17px;
}

.table-search {
  width: min(280px, 100%);

  :deep(.ant-input-affix-wrapper:not(:hover):not(.ant-input-affix-wrapper-focused)),
  :deep(.ant-input-search-button:not(:hover)) {
    border-color: #6b96c9;
  }

  :deep(input::placeholder),
  :deep(.ant-input-search-button) {
    color: #4f6b8a;
  }
}

.color-table {
  :deep(.ant-table) {
    border-radius: 12px;
    overflow: hidden;
  }

  /* vertical lines between the columns */
  :deep(.ant-table-thead > tr > th:not(:last-child)),
  :deep(.ant-table-tbody > tr > td:not(:last-child)) {
    border-inline-end: 1px solid #d5e0ee;
  }

  :deep(.ant-table-thead > tr > th) {
    padding: 6px 8px !important;
    background: var(--accent-soft);
    color: var(--accent-deep);
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.03em;
    text-transform: uppercase;
    border-bottom: 2px solid color-mix(in srgb, var(--accent) 30%, transparent);

    &::before {
      display: none;
    }
  }

  :deep(.ant-table-column-sorter) {
    color: color-mix(in srgb, var(--accent) 45%, transparent);
  }

  :deep(.ant-table-column-sorter-up.active),
  :deep(.ant-table-column-sorter-down.active) {
    color: var(--accent);
  }

  :deep(.ant-table-tbody > tr:nth-child(even) > td) {
    background: #fafcff;
  }

  :deep(.ant-table-tbody > tr.row-link) {
    cursor: pointer;
  }

  :deep(.ant-table-tbody > tr > td) {
    padding: 4px 8px !important;
    transition: background 0.15s ease;
  }

  /* all data in one normal weight, tags included; only the header is bold */
  :deep(.ant-table-tbody > tr > td),
  :deep(.ant-table-tbody > tr > td *) {
    font-weight: 400;
  }

  :deep(.ant-table-tbody > tr:hover > td) {
    background: var(--tint) !important;
  }

  :deep(.ant-table-tbody > tr.row-focused > td) {
    background: var(--accent-soft) !important;
  }

  :deep(.ant-table-tbody > tr.row-focused > td:first-child) {
    box-shadow: inset 4px 0 0 var(--accent);
  }

  :deep(.ant-pagination-item-active) {
    border-color: var(--accent);

    a {
      color: var(--accent);
    }
  }
}

.entity,
.type-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.type-pill {
  padding: 2px 10px 2px 8px;
  border: 1px solid #e3ecf7;
  border-radius: 999px;
  background: #f7faff;
  font-size: 12.5px;
  font-weight: 600;
  color: $ink;
}

.dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  flex-shrink: 0;
  border-radius: 50%;
  box-shadow: 0 0 0 2px #fff;
}

.strong {
  font-weight: 600;
  color: $ink;
}

.badge {
  display: inline-block;
  min-width: 32px;
  padding: 2px 10px;
  border-radius: 999px;
  background: var(--accent-soft);
  color: var(--accent-deep);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.meter {
  display: flex;
  align-items: center;
  gap: 10px;
}

.meter-value {
  min-width: 24px;
  font-weight: 700;
  color: $ink;
  font-variant-numeric: tabular-nums;
}

.meter-track {
  flex: 1;
  height: 8px;
  border-radius: 999px;
  background: #edf3fb;
  overflow: hidden;
}

.meter-fill {
  display: block;
  height: 100%;
  min-width: 3px;
  border-radius: inherit;
  background: linear-gradient(90deg, var(--accent), var(--accent-2));
  transition: width 0.6s ease;
}

.share {
  font-weight: 700;
  color: var(--accent-deep);
  font-variant-numeric: tabular-nums;
}

.date {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: $ink;

  :deep(.anticon) {
    color: var(--accent);
    font-size: 12px;
  }
}

.muted {
  color: $muted;
}

/* status: icon + label, never colour alone */
.status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;

  &.on {
    background: #e6f6e9;
    color: #006c10;
  }

  &.off {
    background: #f1f3f6;
    color: #5c6b7d;
  }
}

/* ---------- insights (charts) ---------- */
.insights-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 12px;
  scroll-margin-top: 84px; /* clears the 68px sticky app header */

  .panel-sub {
    margin: 0;
  }
}

.insights-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-size: 16px;
  font-weight: 800;
  color: $ink;

  &::before {
    content: "";
    width: 6px;
    height: 18px;
    border-radius: 3px;
    background: linear-gradient(180deg, var(--accent-2), var(--accent));
  }
}

.focus-tag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  padding: 3px 10px;
  border: 1px solid color-mix(in srgb, var(--accent) 35%, transparent);
  border-radius: 999px;
  background: var(--accent-soft);
  color: var(--accent-deep);
  font-size: 12.5px;
  font-weight: 600;
}

/* trend 2/3 + donut 1/3 on top, the two bar charts half and half below */
.charts {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 16px;
}

.chart-trend {
  grid-column: span 4;
}

.chart-donut {
  grid-column: span 2;
  display: flex;
  flex-direction: column;
}

.chart-bars {
  grid-column: span 3;
}

.chart-trend,
.chart-donut,
.chart-bars {
  padding: 16px 18px;
}

.donut-body {
  display: flex;
  flex: 1;
  align-items: center;
}

.chart-trend,
.chart-donut,
.chart-bars {
  animation: rise 0.45s ease both;
}

.chart-donut {
  animation-delay: 60ms;
}

.chart-bars {
  animation-delay: 120ms;
}

/* ---------- breakdown bars ---------- */
.bars {
  display: flex;
  flex-direction: column;
  margin: 0 -8px;
  padding: 0;
  list-style: none;
}

/* one line per bar: name | bar | count */
.bar-row {
  display: grid;
  grid-template-columns: minmax(80px, 34%) minmax(0, 1fr) 72px;
  align-items: center;
  gap: 12px;
  padding: 6px 8px;
  border-radius: 8px;
  transition: background 0.15s ease;

  &:hover {
    background: var(--tint);
  }
}

.bar-name {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  font-size: 12.5px;
  font-weight: 600;
  color: $ink;
}

.bar-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bar-count {
  font-size: 12.5px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  text-align: end;
  color: $ink;
  white-space: nowrap;
}

.bar-share {
  display: inline-block;
  min-width: 30px;
  margin-inline-start: 4px;
  font-size: 11px;
  font-weight: 600;
  color: $muted;
}

.bar-track {
  height: 8px;
  border-radius: 999px;
  background: #edf3fb;
  overflow: hidden;
}

.bar-fill {
  display: block;
  height: 100%;
  min-width: 4px;
  border-radius: inherit;
  transform-origin: left;
  animation: grow-x 0.7s cubic-bezier(0.2, 0.8, 0.2, 1) both;
}

/* ---------- motion ---------- */
@keyframes grow-x {
  from {
    transform: scaleX(0);
  }
  to {
    transform: scaleX(1);
  }
}

@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.swap-enter-active,
.swap-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.swap-enter-from {
  opacity: 0;
  transform: translateY(10px);
}

.swap-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

@media (prefers-reduced-motion: reduce) {
  .chip,
  .chart-trend,
  .chart-donut,
  .chart-bars,
  .bar-fill {
    animation: none;
  }

  .swap-enter-active,
  .swap-leave-active {
    transition: none;
  }
}

/* ---------- breakpoints ---------- */
@media (max-width: 1023.98px) {
  .cards {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .charts {
    grid-template-columns: minmax(0, 1fr);
  }

  .chart-trend,
  .chart-donut,
  .chart-bars {
    grid-column: auto;
  }
}

@media (max-width: 639.98px) {
  .card {
    gap: 10px;
    padding: 10px 12px;
  }

  .card-value {
    font-size: 19px;
  }

  .card-icon {
    width: 32px;
    height: 32px;
    font-size: 14px;
  }
}

@media (max-width: 399.98px) {
  .cards {
    grid-template-columns: 1fr;
  }
}
</style>
