<script setup>
import { computed, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import {
  AppstoreOutlined,
  ExperimentOutlined,
  TagsOutlined,
  FileSearchOutlined,
  CloudUploadOutlined,
  TeamOutlined,
  SafetyCertificateOutlined,
  SettingOutlined,
  RightOutlined,
  CalendarOutlined,
} from "@ant-design/icons-vue";

import MainLayout from "@/components/layouts/main_layout.vue";
import { brands, categories, getBusinessUnits, studyTypeDropdown } from "@/api/cmi";
import { useLoginStore } from "@/stores/login";
import { errorMessage } from "@/utilities/api";
import { showNotification } from "@/utilities/notification";
import { accessibleBusinesses, can } from "@/utilities/permissions";

const router = useRouter();
const loginStore = useLoginStore();

const units = ref([]);
const brandTotal = ref(0);
const categoryTotal = ref(0);
const types = ref([]);
const loading = ref(true);

/* a figure the user may not list stays empty instead of calling the API */
const allowed = (permission, load) =>
  can(permission) ? load() : Promise.resolve(null);

/* each figure loads on its own, so one failing call doesn't blank the strip */
onMounted(async () => {
  const [u, b, c, t] = await Promise.allSettled([
    allowed("business-unit-list", async () =>
      accessibleBusinesses(await getBusinessUnits())
    ),
    allowed("brand-list", () => brands.list({ page: 1, per_page: 1 })),
    allowed("category-list", () => categories.list({ page: 1, per_page: 1 })),
    studyTypeDropdown(),
  ]);

  if (u.status === "fulfilled" && u.value) units.value = u.value;
  if (b.status === "fulfilled" && b.value) brandTotal.value = b.value.total;
  if (c.status === "fulfilled" && c.value) categoryTotal.value = c.value.total;
  if (t.status === "fulfilled") types.value = t.value;

  const failed = [u, b, c, t].find((r) => r.status === "rejected");
  if (failed) showNotification("error", errorMessage(failed.reason));
  loading.value = false;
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

/* ---------- dashboard summary ---------- */
const monthYear = (iso) =>
  iso
    ? new Date(iso).toLocaleDateString("en-GB", {
        month: "short",
        year: "numeric",
      })
    : null;

const studyCount = computed(() =>
  units.value.reduce((n, u) => n + (u.studyCount || 0), 0)
);

const latestCompletion = computed(() => {
  const latest = units.value.reduce(
    (max, u) =>
      u.lastCompletion && (!max || new Date(u.lastCompletion) > new Date(max))
        ? u.lastCompletion
        : max,
    null
  );
  return monthYear(latest);
});

const stats = computed(() => [
  {
    key: "units",
    label: "Business Units",
    value: units.value.length,
    hint: `${brandTotal.value} brands covered`,
    icon: AppstoreOutlined,
    accent: "blue",
  },
  {
    key: "studies",
    label: "Total Studies",
    value: studyCount.value,
    hint: latestCompletion.value
      ? `Latest: ${latestCompletion.value}`
      : "No studies yet",
    icon: ExperimentOutlined,
    accent: "violet",
  },
  {
    key: "brands",
    label: "Brands",
    value: brandTotal.value,
    hint: `${categoryTotal.value} categories`,
    icon: TagsOutlined,
    accent: "teal",
  },
  {
    key: "types",
    label: "Study Types",
    value: types.value.length,
    hint: types.value.map((t) => t.label).join(" · ") || "None yet",
    icon: FileSearchOutlined,
    accent: "amber",
  },
]);

/* ---------- studies by business unit ---------- */
const TOP_UNITS = 6;

const unitBars = computed(() => {
  const sorted = [...units.value].sort(
    (a, b) => (b.studyCount || 0) - (a.studyCount || 0)
  );
  const max = Math.max(1, ...sorted.map((u) => u.studyCount || 0));
  return sorted.slice(0, TOP_UNITS).map((u) => ({
    id: u.id,
    name: u.name,
    count: u.studyCount || 0,
    pct: ((u.studyCount || 0) / max) * 100,
    last: monthYear(u.lastCompletion),
  }));
});

const canOpenUnit = computed(() => can("study-list"));

const openUnit = (unit) => {
  if (canOpenUnit.value)
    router.push({ name: "business-detail", params: { businessId: unit.id } });
};

/* ---------- quick actions (only the ones the user may open) ---------- */
const quickActions = computed(() =>
  [
    {
      key: "upload",
      label: "Upload new study",
      desc: "Add a report to a business unit",
      icon: CloudUploadOutlined,
      route: "upload-new",
      permission: "study-create",
      accent: "blue",
    },
    {
      key: "units",
      label: "Business units",
      desc: "Browse studies by unit",
      icon: AppstoreOutlined,
      route: "business-units",
      permission: "business-unit-list",
      accent: "violet",
    },
    {
      key: "users",
      label: "Manage users",
      desc: "Accounts and access limits",
      icon: TeamOutlined,
      route: "user-manager",
      permission: "user-list",
      accent: "teal",
    },
    {
      key: "roles",
      label: "Roles",
      desc: "What each role can do",
      icon: SafetyCertificateOutlined,
      route: "roles",
      permission: "role-list",
      accent: "amber",
    },
    {
      key: "settings",
      label: "Settings",
      desc: "Businesses, brands, categories",
      icon: SettingOutlined,
      route: "settings-business",
      permission: "business-list",
      accent: "blue",
    },
  ].filter((a) => can(a.permission))
);

const showUnits = computed(() => can("business-unit-list"));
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
        <!-- <p class="welcome-sub">
          Here's a snapshot of your research portfolio.
        </p> -->
      </div>
      <router-link
        v-if="can('study-create')"
        :to="{ name: 'upload-new' }"
        class="welcome-cta"
      >
        <CloudUploadOutlined /> Upload study
      </router-link>
    </section>

    <!-- ---------- overview strip (read-only figures) ---------- -->
    <section class="overview" aria-label="Portfolio overview">
      <div
        v-for="stat in stats"
        :key="stat.key"
        class="stat"
        :class="`accent-${stat.accent}`"
      >
        <span class="stat-icon"><component :is="stat.icon" /></span>
        <span class="stat-body">
          <span class="stat-label">{{ stat.label }}</span>
          <span class="stat-value">{{ loading ? "…" : stat.value }}</span>
          <span class="stat-hint">{{ stat.hint }}</span>
        </span>
      </div>
    </section>

    <div
      v-if="showUnits || quickActions.length"
      class="panels"
      :class="{ single: !showUnits || !quickActions.length }"
    >
      <!-- ---------- studies by business unit ---------- -->
      <section v-if="showUnits" class="panel">
        <header class="panel-head">
          <div>
            <h3 class="panel-title">Studies by business unit</h3>
            <p class="panel-sub">Top {{ TOP_UNITS }} units by study count</p>
          </div>
          <router-link :to="{ name: 'business-units' }" class="panel-link">
            View all <RightOutlined />
          </router-link>
        </header>

        <a-skeleton
          v-if="loading"
          active
          :title="false"
          :paragraph="{ rows: 5 }"
        />

        <a-empty
          v-else-if="!unitBars.length"
          class="panel-empty"
          description="No business units yet"
        />

        <ul v-else class="bars">
          <li
            v-for="unit in unitBars"
            :key="unit.id"
            class="bar-row"
            :class="{ clickable: canOpenUnit }"
            :tabindex="canOpenUnit ? 0 : null"
            @click="openUnit(unit)"
            @keydown.enter="openUnit(unit)"
          >
            <div class="bar-meta">
              <span class="bar-name">{{ unit.name }}</span>
              <span class="bar-count">{{ unit.count }}</span>
            </div>
            <div class="bar-track">
              <span class="bar-fill" :style="{ width: `${unit.pct}%` }"></span>
            </div>
            <span class="bar-last">
              {{ unit.last ? `Last completed ${unit.last}` : "No completed studies" }}
            </span>
          </li>
        </ul>
      </section>

      <!-- ---------- quick actions ---------- -->
      <!-- <section v-if="quickActions.length" class="panel">
        <header class="panel-head">
          <div>
            <h3 class="panel-title">Quick actions</h3>
            <p class="panel-sub">Jump straight to common tasks</p>
          </div>
        </header>

        <nav class="actions">
          <router-link
            v-for="action in quickActions"
            :key="action.key"
            :to="{ name: action.route }"
            class="action"
            :class="`accent-${action.accent}`"
          >
            <span class="action-icon"><component :is="action.icon" /></span>
            <span class="action-body">
              <span class="action-label">{{ action.label }}</span>
              <span class="action-desc">{{ action.desc }}</span>
            </span>
            <RightOutlined class="action-arrow" />
          </router-link>
        </nav>
      </section> -->
    </div>
  </MainLayout>
</template>

<style scoped lang="scss">
$brand-900: #0d47a1;
$brand-700: #1565c0;
$brand-50: #e3f2fd;
$ink: #0d2f5e;
$muted: #6b87a6;

/* accent palette shared by the overview strip and quick actions */
.accent-blue {
  --accent: #{$brand-900};
  --accent-soft: #{$brand-50};
}

.accent-amber {
  --accent: #b25e00;
  --accent-soft: #fff4e0;
}

.accent-teal {
  --accent: #0f6e60;
  --accent-soft: #ddf5f1;
}

.accent-violet {
  --accent: #5b34b8;
  --accent-soft: #eee7fd;
}

/* ---------- welcome banner ---------- */
.welcome {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: clamp(16px, 2.2vw, 22px);
  padding: clamp(18px, 2.6vw, 26px) clamp(18px, 3vw, 30px);
  border-radius: 18px;
  background:
    radial-gradient(circle at 88% 15%, rgba(255, 255, 255, 0.16) 0, transparent 38%),
    radial-gradient(circle at 70% 130%, rgba(100, 181, 246, 0.45) 0, transparent 45%),
    linear-gradient(120deg, #0b3d91 0%, #{$brand-700} 55%, #1e88e5 100%);
  color: #fff;
  box-shadow: 0 10px 30px -14px rgba(13, 71, 161, 0.6);
  overflow: hidden;
}

.welcome-date {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 0 0 6px;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.02em;
  opacity: 0.85;
}

.welcome-title {
  margin: 0;
  font-size: clamp(19px, 2.3vw, 25px);
  font-weight: 700;
  letter-spacing: -0.01em;
  color: #fff;
}

.welcome-sub {
  margin: 4px 0 0;
  font-size: 13px;
  opacity: 0.85;
}

.welcome-cta {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 18px;
  border-radius: 999px;
  background: #fff;
  color: $brand-900;
  font-size: 13.5px;
  font-weight: 600;
  white-space: nowrap;
  transition: transform 0.15s ease, box-shadow 0.15s ease;

  &:hover {
    color: $brand-900;
    transform: translateY(-1px);
    box-shadow: 0 6px 16px -6px rgba(0, 0, 0, 0.35);
  }
}

/* ---------- overview strip ----------
   One tinted panel split by dividers — deliberately not card-shaped, so it
   never reads as something you can click. */
.overview {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  margin-bottom: clamp(16px, 2.2vw, 22px);
  border: 1px solid #cfe2fa;
  border-radius: 16px;
  background: linear-gradient(135deg, #f2f8ff 0%, #e8f2fe 100%);
  overflow: hidden;
}

.stat {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 18px;
  border-inline-start: 1px solid rgba(13, 71, 161, 0.1);

  &:first-child {
    border-inline-start: none;
  }
}

.stat-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  border-radius: 50%;
  font-size: 18px;
  background: var(--accent-soft, #{$brand-50});
  color: var(--accent, #{$brand-900});
}

.stat-body {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.stat-label {
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: $muted;
}

.stat-value {
  font-size: 24px;
  font-weight: 700;
  line-height: 1.15;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
  color: $ink;
}

.stat-hint {
  font-size: 11.5px;
  line-height: 1.45;
  color: $muted;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ---------- panels ---------- */
.panels {
  display: grid;
  grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
  align-items: start;
  gap: clamp(16px, 2.2vw, 22px);

  &.single {
    grid-template-columns: minmax(0, 1fr);
  }
}

.panel {
  padding: clamp(16px, 2.2vw, 22px);
  border: 1px solid #e3ecf7;
  border-radius: 16px;
  background: #fff;
  box-shadow:
    0 1px 2px rgba(13, 47, 94, 0.04),
    0 8px 24px -16px rgba(13, 47, 94, 0.18);
}

.panel-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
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

.panel-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12.5px;
  font-weight: 600;
  color: $brand-700;
  white-space: nowrap;

  :deep(.anticon) {
    font-size: 10px;
  }
}

.panel-empty {
  margin: 24px 0;
}

/* ---------- study bars ---------- */
.bars {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 0 -10px;
  padding: 0;
  list-style: none;
}

.bar-row {
  padding: 9px 10px;
  border-radius: 10px;
  transition: background 0.15s ease;

  &.clickable {
    cursor: pointer;

    &:hover,
    &:focus-visible {
      background: #f3f8ff;
      outline: none;
    }
  }
}

.bar-meta {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 6px;
}

.bar-name {
  min-width: 0;
  font-size: 13.5px;
  font-weight: 600;
  color: $ink;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bar-count {
  font-size: 13.5px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: $brand-900;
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
  background: linear-gradient(90deg, $brand-700, #42a5f5);
  transition: width 0.6s ease;
}

.bar-last {
  display: block;
  margin-top: 5px;
  font-size: 11.5px;
  color: $muted;
}

/* ---------- quick actions ---------- */
.actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.action {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 12px;
  border: 1px solid #edf2f9;
  border-radius: 12px;
  color: $ink;
  transition: border-color 0.15s ease, background 0.15s ease,
    transform 0.15s ease;

  &:hover,
  &:focus-visible {
    border-color: #cfe2fa;
    background: #f7fbff;
    color: $ink;
    transform: translateX(2px);

    .action-arrow {
      color: var(--accent);
    }
  }
}

.action-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  flex-shrink: 0;
  border-radius: 10px;
  font-size: 16px;
  background: var(--accent-soft);
  color: var(--accent);
}

.action-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.action-label {
  font-size: 13.5px;
  font-weight: 600;
}

.action-desc {
  font-size: 11.5px;
  color: $muted;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.action-arrow {
  font-size: 11px;
  color: #b7c7da;
  transition: color 0.15s ease;
}

/* ---------- breakpoints ---------- */
@media (max-width: 1023.98px) {
  .panels {
    grid-template-columns: minmax(0, 1fr);
  }

  .overview {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  /* dividers follow the two-column wrap */
  .stat:nth-child(odd) {
    border-inline-start: none;
  }

  .stat:nth-child(n + 3) {
    border-block-start: 1px solid rgba(13, 71, 161, 0.1);
  }
}

@media (max-width: 639.98px) {
  .welcome-cta {
    width: 100%;
    justify-content: center;
  }

  .stat {
    gap: 10px;
    padding: 13px 14px;
  }

  .stat-icon {
    width: 34px;
    height: 34px;
    font-size: 15px;
  }

  .stat-value {
    font-size: 20px;
  }
}

@media (max-width: 399.98px) {
  .overview {
    grid-template-columns: 1fr;
  }

  .stat {
    border-inline-start: none;
  }

  .stat:not(:first-child) {
    border-block-start: 1px solid rgba(13, 71, 161, 0.1);
  }
}
</style>
