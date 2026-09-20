<script setup>
import { computed } from "vue";
import { useRouter } from "vue-router";
import {
  PlusOutlined,
  SettingOutlined,
  AppstoreOutlined,
  ExperimentOutlined,
  FileTextOutlined,
  CheckCircleOutlined,
  ArrowRightOutlined,
  SkinOutlined,
  CoffeeOutlined,
  MedicineBoxOutlined,
  BgColorsOutlined,
  ShopOutlined,
} from "@ant-design/icons-vue";

import MainLayout from "@/components/layouts/main_layout.vue";
import {
  getAccessibleBusinesses,
  getAllStudies,
  getBusinessSummary,
  studyFiles,
} from "@/data/business";

const router = useRouter();

const units = getAccessibleBusinesses();

/* ---------- dashboard summary ---------- */
const currentYear = new Date().getFullYear();

const studies = computed(() => getAllStudies());

const brandCount = computed(
  () => new Set(units.flatMap((u) => u.brands || [])).size
);

const fileCount = computed(() =>
  studies.value.reduce((n, s) => n + studyFiles(s).length, 0)
);

const finalReportCount = computed(() =>
  studies.value.reduce((n, s) => n + (s.finalReport?.length || 0), 0)
);

const qualitativeCount = computed(
  () => studies.value.filter((s) => s.studyType === "Qualitative").length
);

const quantitativeCount = computed(
  () => studies.value.filter((s) => s.studyType === "Quantitative").length
);

const completedThisYear = computed(
  () =>
    studies.value.filter(
      (s) => new Date(s.completionTime).getFullYear() === currentYear
    ).length
);

const monthYear = (iso) =>
  iso
    ? new Date(iso).toLocaleDateString("en-GB", {
        month: "short",
        year: "numeric",
      })
    : null;

const latestCompletion = computed(() => {
  const latest = studies.value.reduce(
    (max, s) =>
      !max || new Date(s.completionTime) > new Date(max) ? s.completionTime : max,
    null
  );
  return monthYear(latest);
});

const stats = computed(() => [
  {
    key: "units",
    label: "Business Units",
    value: units.length,
    hint: `${brandCount.value} brands covered`,
    icon: AppstoreOutlined,
    accent: "blue",
  },
  {
    key: "studies",
    label: "Total Studies",
    value: studies.value.length,
    hint: `${qualitativeCount.value} qualitative · ${quantitativeCount.value} quantitative`,
    icon: ExperimentOutlined,
    accent: "violet",
  },
  {
    key: "documents",
    label: "Documents",
    value: fileCount.value,
    hint: `${finalReportCount.value} final reports`,
    icon: FileTextOutlined,
    accent: "teal",
  },
  {
    key: "completed",
    label: `Completed in ${currentYear}`,
    value: completedThisYear.value,
    hint: latestCompletion.value
      ? `Latest: ${latestCompletion.value}`
      : "No studies yet",
    icon: CheckCircleOutlined,
    accent: "amber",
  },
]);

/* ---------- per-unit summary ---------- */
const UNIT_ICONS = {
  skin: SkinOutlined,
  coffee: CoffeeOutlined,
  medicine: MedicineBoxOutlined,
  paint: BgColorsOutlined,
};

const unitIcon = (icon) => UNIT_ICONS[icon] || ShopOutlined;

const summaryOf = (slug) => getBusinessSummary(slug);

const unitHint = (slug) => {
  const { studyCount, latestCompletion: last } = summaryOf(slug);
  if (!studyCount) return "No studies yet";

  const studyLabel = `${studyCount} ${studyCount === 1 ? "study" : "studies"}`;
  return last ? `${studyLabel} · ${monthYear(last)}` : studyLabel;
};

const open = (slug) => router.push({ name: "business-detail", params: { slug } });

const openAdd = () => router.push({ name: "upload-new" });

const openControlPanel = () => router.push({ name: "control-panel" });
</script>

<template>
  <MainLayout title="Dashboard">
    <!-- ---------- toolbar ---------- -->
    <div class="page-toolbar">
      <a-button type="primary" class="add-btn" @click="openAdd">
        <template #icon><PlusOutlined /></template>
        Add Business
      </a-button>
      <a-button type="primary" class="add-btn" @click="openControlPanel">
        <template #icon><SettingOutlined /></template>
        Control Panel
      </a-button>
    </div>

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
          <span class="stat-value">{{ stat.value }}</span>
          <span class="stat-hint">{{ stat.hint }}</span>
        </span>
      </div>
    </section>

    <!-- ---------- module grid (clickable) ---------- -->
    <div class="section-head">
      <p class="section-label">Business Units</p>
      <span class="section-note">Select a unit to open its studies</span>
    </div>

    <div class="card-grid">
      <button
        v-for="unit in units"
        :key="unit.slug"
        type="button"
        class="biz-card"
        :class="`accent-${unit.accent}`"
        @click="open(unit.slug)"
      >
        <span class="biz-icon"><component :is="unitIcon(unit.icon)" /></span>
        <span class="card-body">
          <span class="card-title">{{ unit.name }}</span>
          <span class="card-brands">{{ unitHint(unit.slug) }}</span>
        </span>
        <span class="card-cta">
          Open studies
          <ArrowRightOutlined class="cta-arrow" />
        </span>
      </button>
    </div>

  </MainLayout>
</template>

<style scoped lang="scss">
$brand-900: #0d47a1;
$brand-500: #2196f3;
$brand-50: #e3f2fd;
$ink: #0d2f5e;
$muted: #6b87a6;

.page-toolbar {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}

.section-label {
  margin: 0 0 10px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: $muted;
}

.add-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 38px;
  padding: 0 18px;
  border: none !important;
  border-radius: 10px;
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

/* ---------- add business form ---------- */
.add-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 4px 0;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field-label {
  font-size: 12.5px;
  font-weight: 600;
  color: $ink;
}

.field-hint {
  font-weight: 500;
  color: $muted;
}

.field-error {
  margin: 0;
  font-size: 12.5px;
  font-weight: 500;
  color: #d4380d;
}

/* accent palette shared by the overview strip and the unit tiles */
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

/* ---------- overview strip ----------
   One tinted panel split by dividers — deliberately not card-shaped, so it
   never reads as something you can click. */
.overview {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  margin-bottom: clamp(20px, 2.8vw, 28px);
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

/* ---------- unit tiles ---------- */
.section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.section-note {
  font-size: 11.5px;
  color: $muted;
}

.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(224px, 1fr));
  gap: clamp(10px, 1.3vw, 14px);
}

.biz-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  min-height: 176px;
  padding: 22px 20px 16px;
  text-align: start;
  border: 1px solid #dce9fa;
  border-radius: 16px;
  background: #fff;
  box-shadow: 0 10px 24px -18px rgba(13, 71, 161, 0.5);
  cursor: pointer;
  overflow: hidden;
  transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;

  /* accent rail marks the tile as the unit's own, and as interactive */
  &::before {
    content: "";
    position: absolute;
    inset-block-start: 0;
    inset-inline: 0;
    height: 4px;
    background: var(--accent, #{$brand-900});
  }

  &:hover,
  &:focus-visible {
    transform: translateY(-3px);
    border-color: var(--accent, #{$brand-500});
    box-shadow: 0 16px 30px -18px rgba(13, 71, 161, 0.65);
    outline: none;
  }

  &:focus-visible {
    outline: 2px solid var(--accent, #{$brand-500});
    outline-offset: 2px;
  }

  &:active {
    transform: translateY(-1px);
  }

  &:hover .cta-arrow,
  &:focus-visible .cta-arrow {
    transform: translateX(3px);
  }
}

.biz-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  border-radius: 13px;
  font-size: 21px;
  background: var(--accent-soft, #{$brand-50});
  color: var(--accent, #{$brand-900});
}

.card-body {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.card-title {
  font-size: 15.5px;
  font-weight: 700;
  line-height: 1.3;
  letter-spacing: -0.01em;
  color: $ink;
  transition: color 0.2s ease;
}

.card-brands {
  font-size: 11.5px;
  line-height: 1.45;
  color: $muted;
}

.card-cta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-block-start: auto;
  padding-block-start: 4px;
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: var(--accent, #{$brand-900});
}

.cta-arrow {
  font-size: 11px;
  transition: transform 0.2s ease;
}

/* ---------- breakpoints ---------- */
@media (max-width: 1023.98px) {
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
  .card-grid {
    grid-template-columns: 1fr;
  }

  .biz-card {
    min-height: 0;
    flex-direction: row;
    align-items: center;
    flex-wrap: wrap;
    padding: 16px 16px 14px;
  }

  .card-body {
    flex: 1 1 auto;
  }

  .card-cta {
    flex-basis: 100%;
    margin-block-start: 0;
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

@media (prefers-reduced-motion: reduce) {
  .biz-card {
    transition-duration: 0.01ms;
  }

  .biz-card:hover {
    transform: none;
  }
}
</style>
