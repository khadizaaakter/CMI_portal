<script setup>
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import {
  PlusOutlined,
  ArrowRightOutlined,
  ShopOutlined,
} from "@ant-design/icons-vue";

import MainLayout from "@/components/layouts/main_layout.vue";
import { getBusinessUnits } from "@/api/cmi";
import { accessibleBusinesses, can } from "@/utilities/permissions";
import { errorMessage } from "@/utilities/api";

const router = useRouter();

/* only the units the signed-in user may open — the API filters them */
const units = ref([]);
const loading = ref(true);
const loadError = ref("");

const ACCENTS = ["blue", "amber", "teal", "violet"];
const accentOf = (index) => ACCENTS[index % ACCENTS.length];

onMounted(async () => {
  try {
    units.value = accessibleBusinesses(await getBusinessUnits());
  } catch (error) {
    loadError.value = errorMessage(error, "Could not load business units");
  } finally {
    loading.value = false;
  }
});

const monthYear = (iso) =>
  iso
    ? new Date(iso).toLocaleDateString("en-GB", {
        month: "short",
        year: "numeric",
      })
    : null;

/* ---------- per-unit summary ---------- */
const unitHint = ({ studyCount, lastCompletion }) => {
  if (!studyCount) return "No studies yet";

  const studyLabel = `${studyCount} ${studyCount === 1 ? "study" : "studies"}`;
  return lastCompletion ? `${studyLabel} · ${monthYear(lastCompletion)}` : studyLabel;
};

const open = (id) => router.push({ name: "business-detail", params: { businessId: id } });

const openAdd = () => router.push({ name: "upload-new" });
</script>

<template>
  <MainLayout title="Business Units">
    <!-- ---------- toolbar ---------- -->
    <div class="page-toolbar">
      <div class="section-head">
        <p class="section-label">Business Units</p>
        <span class="section-note">Select a unit to open its studies</span>
      </div>

      <a-button
        v-if="units.length && can('study-create')"
        type="primary"
        class="add-btn"
        @click="openAdd"
      >
        <template #icon><PlusOutlined /></template>
        Add New
      </a-button>
    </div>

    <a-spin v-if="loading" class="block py-16" />

    <!-- ---------- load failed / no access ---------- -->
    <div
      v-else-if="loadError || !units.length"
      class="flex flex-col items-center gap-2 rounded-2xl border border-[#dce9fa] bg-white px-4 py-16 text-center"
    >
      <ShopOutlined class="text-[34px] text-brand-200" />
      <p class="m-0 text-sm font-semibold text-[#6b87a6]">
        {{ loadError || "No business units are assigned to your account yet" }}
      </p>
    </div>

    <!-- ---------- module grid (clickable) ---------- -->
    <div v-else class="card-grid">
      <button
        v-for="(unit, i) in units"
        :key="unit.id"
        type="button"
        class="biz-card"
        :class="`accent-${accentOf(i)}`"
        :disabled="!can('study-list')"
        @click="open(unit.id)"
      >
        <span class="biz-icon"><ShopOutlined /></span>
        <span class="card-body">
          <span class="card-title">{{ unit.name }}</span>
          <span class="card-brands">{{ unitHint(unit) }}</span>
        </span>
        <span v-if="can('study-list')" class="card-cta">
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
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}

.section-head {
  display: flex;
  align-items: baseline;
  gap: 12px;
  flex-wrap: wrap;
}

.section-label {
  margin: 0;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: $muted;
}

.section-note {
  font-size: 11.5px;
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

/* accent palette for the unit tiles */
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

/* ---------- unit tiles ---------- */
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

  /* no study-list permission: the unit shows, but can't be opened */
  &:disabled {
    cursor: default;
    transform: none;
    border-color: #dce9fa;
    box-shadow: 0 10px 24px -18px rgba(13, 71, 161, 0.5);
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
