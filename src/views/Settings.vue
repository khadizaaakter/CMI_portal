<script setup>
import { computed, onMounted, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { message } from "ant-design-vue";
import {
  DeleteOutlined,
  EditOutlined,
  InboxOutlined,
  PlusOutlined,
  RightOutlined,
  SearchOutlined,
} from "@ant-design/icons-vue";

import MainLayout from "@/components/layouts/main_layout.vue";
import TablePagination from "@/components/common/TablePagination.vue";
import {
  brandDropdown,
  brands,
  businessDropdown,
  businesses,
  categories,
  studyTypes,
} from "@/api/cmi";
import { errorMessage, fieldErrors } from "@/utilities/api";
import { can } from "@/utilities/permissions";

const route = useRoute();
const router = useRouter();

/* one screen, four sections: the route's meta.section picks which.
   nameField is the API's field for the row name; perm prefixes its
   permissions (business-create, business-edit, business-delete, …). */
const SECTIONS = {
  business: {
    title: "Business",
    singular: "Business",
    plural: "businesses",
    api: businesses,
    nameField: "business_name",
    perm: "business",
  },
  "study-types": {
    title: "Study Types",
    singular: "Study Type",
    plural: "study types",
    api: studyTypes,
    nameField: "study_type_name",
    perm: "study-type",
  },
  brands: {
    title: "Brands",
    singular: "Brand",
    plural: "brands",
    api: brands,
    nameField: "brand_name",
    perm: "brand",
  },
  categories: {
    title: "Categories",
    singular: "Category",
    plural: "categories",
    api: categories,
    nameField: "category_name",
    perm: "category",
  },
};

const section = computed(() => route.meta.section || "business");
const meta = computed(() => SECTIONS[section.value]);

const canCreate = computed(() => can(`${meta.value.perm}-create`));
const canEdit = computed(() => can(`${meta.value.perm}-edit`));
const canDelete = computed(() => can(`${meta.value.perm}-delete`));
/* the Action column only shows when there is an action to offer */
const hasActions = computed(() => canEdit.value || canDelete.value);

/* brands and categories hang under a business */
const hasBusiness = computed(
  () => section.value === "brands" || section.value === "categories"
);

const businessOptions = ref([]);

onMounted(async () => {
  try {
    businessOptions.value = await businessDropdown();
  } catch (error) {
    message.error(errorMessage(error));
  }
});

/* business name of a row; falls back to the dropdown when the API sends only the id */
const businessName = (row) =>
  row.business ||
  businessOptions.value.find((o) => String(o.value) === String(row.businessId))?.label ||
  "—";

/* brand options per business, fetched once and reused */
const brandCache = reactive({});

const loadBrands = async (businessId) => {
  if (!businessId || brandCache[businessId]) return;
  try {
    brandCache[businessId] = await brandDropdown(businessId);
  } catch (error) {
    message.error(errorMessage(error));
  }
};

const brandOptions = (businessId) => brandCache[businessId] || [];

/* ---------- rows (filtered + paged on the server) ---------- */
const rows = ref([]);
const total = ref(0);
const loading = ref(false);

const search = ref("");
const filterBusiness = ref(undefined);
const filterBrand = ref(undefined);

const page = ref(1);
const pageSize = ref(10);

let requestId = 0;

const fetchRows = async () => {
  const current = ++requestId;
  loading.value = true;
  try {
    const result = await meta.value.api.list({
      search: search.value.trim(),
      business_id: hasBusiness.value ? filterBusiness.value : undefined,
      brand_id: section.value === "categories" ? filterBrand.value : undefined,
      page: page.value,
      per_page: pageSize.value,
    });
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

/* any filter change starts over at page 1 (the page watcher then fetches) */
const refetchFromStart = () => {
  if (page.value !== 1) page.value = 1;
  else fetchRows();
};

/* typing waits for a pause before hitting the API */
let searchTimer = null;
watch(search, () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(refetchFromStart, 350);
});

watch(filterBusiness, (id) => {
  filterBrand.value = undefined;
  loadBrands(id);
  refetchFromStart();
});

watch([filterBrand, pageSize], refetchFromStart);

watch(page, fetchRows);

onMounted(fetchRows);

const hasFilters = computed(
  () => !!search.value.trim() || !!filterBusiness.value || !!filterBrand.value
);

const clearFilters = () => {
  search.value = "";
  filterBusiness.value = undefined;
  filterBrand.value = undefined;
};

const serial = (i) => (page.value - 1) * pageSize.value + i + 1;


/* ---------- add / edit modal ---------- */
const modalOpen = ref(false);
const editingId = ref(null);
const saving = ref(false);

const form = reactive({ name: "", businessId: undefined, brandId: undefined, active: true });
const errors = reactive({});

const isEditing = computed(() => editingId.value !== null);

/* the edited row's own business / brand, kept as an option even when it is
   Inactive (the dropdown APIs leave Inactive ones out) */
const editingBusiness = ref(null);
const editingBrand = ref(null);

const ownOption = (id, label) => (id != null ? { value: id, label: label || String(id) } : null);

const withOwn = (options, own) =>
  !isEditing.value || !own || options.some((o) => o.value === own.value)
    ? options
    : [own, ...options];

const formBusinessOptions = () => withOwn(businessOptions.value, editingBusiness.value);

const formBrandOptions = () => withOwn(brandOptions(form.businessId), editingBrand.value);

const clearErrors = () => Object.keys(errors).forEach((k) => delete errors[k]);

watch(() => form.businessId, loadBrands);

/* a new pick of business invalidates the brand chosen under the old one */
const onFormBusinessChange = () => (form.brandId = undefined);

const openAdd = () => {
  editingId.value = null;
  clearErrors();
  Object.assign(form, {
    name: "",
    businessId: filterBusiness.value,
    brandId: filterBrand.value,
    active: true,
  });
  modalOpen.value = true;
};

const openEdit = (row) => {
  editingId.value = row.id;
  editingBusiness.value = ownOption(row.businessId, row.business);
  editingBrand.value = ownOption(row.brandId, row.brand);
  clearErrors();
  Object.assign(form, {
    name: row.name,
    businessId: row.businessId ?? undefined,
    brandId: row.brandId ?? undefined,
    active: row.active ?? true,
  });
  modalOpen.value = true;
};

const validate = () => {
  clearErrors();
  if (hasBusiness.value && !form.businessId) {
    errors.businessId = "Select a business.";
  }
  if (section.value === "categories" && !form.brandId) {
    errors.brandId = "Select a brand.";
  }
  if (!form.name.trim()) errors.name = `${meta.value.singular} name is required.`;
  return !Object.keys(errors).length;
};

/* API payload; a category edit only renames (business + brand are locked) */
const payload = () => {
  const body = { [meta.value.nameField]: form.name.trim() };
  /* every settings section carries an Active / Inactive status */
  body.status = form.active ? 1 : 0;
  if (section.value === "brands") body.business_id = form.businessId;
  if (section.value === "categories" && !isEditing.value) {
    body.business_id = form.businessId;
    body.brand_id = form.brandId;
  }
  return body;
};

const ERROR_KEYS = { business_id: "businessId", brand_id: "brandId" };

const submit = async () => {
  if (!validate()) return;

  saving.value = true;
  try {
    const { api } = meta.value;
    if (isEditing.value) await api.update(editingId.value, payload());
    else await api.create(payload());

    message.success(`${meta.value.singular} ${isEditing.value ? "updated" : "added"}`);
    modalOpen.value = false;
    fetchRows();

    /* new or renamed businesses / brands show up in the pickers too */
    if (section.value === "business") businessOptions.value = await businessDropdown();
    if (section.value === "brands") delete brandCache[form.businessId];
  } catch (error) {
    const byField = fieldErrors(error);
    const keys = Object.keys(byField);
    if (keys.length) {
      keys.forEach((k) => (errors[ERROR_KEYS[k] || "name"] = byField[k]));
    } else {
      errors.name = errorMessage(error);
    }
  } finally {
    saving.value = false;
  }
};

/* ---------- delete ---------- */
const deleteRow = async (row) => {
  try {
    await meta.value.api.remove(row.id);
    message.success(`${row.name} deleted`);

    /* step back when the last row of a page goes */
    if (rows.value.length === 1 && page.value > 1) page.value -= 1;
    else fetchRows();

    if (section.value === "business") businessOptions.value = await businessDropdown();
    if (section.value === "brands") delete brandCache[row.businessId];
  } catch (error) {
    message.error(errorMessage(error, `Could not delete ${row.name}`));
  }
};

/* switching section from the menu starts from a clean slate */
watch(section, () => {
  modalOpen.value = false;
  clearTimeout(searchTimer);
  search.value = "";
  filterBusiness.value = undefined;
  filterBrand.value = undefined;
  rows.value = [];
  total.value = 0;
  if (page.value !== 1) page.value = 1;
  else fetchRows();
});

const goHome = () => router.push({ name: "home" });
</script>

<template>
  <MainLayout :title="`Settings · ${meta.title}`">
    <!-- ---------- breadcrumb ---------- -->
    <nav class="mb-3.5 flex flex-wrap items-center gap-2 text-[12.5px]" aria-label="Breadcrumb">
      <button type="button" class="font-semibold text-[#1565c0] hover:underline" @click="goHome">
        Home
      </button>
      <RightOutlined class="text-[9px] text-[#a9c0dc]" />
      <span class="font-semibold text-[#1565c0]">Settings</span>
      <RightOutlined class="text-[9px] text-[#a9c0dc]" />
      <span class="font-semibold text-black">{{ meta.title }}</span>
    </nav>

    <h2 class="mb-4 text-[clamp(17px,2.6vw,22px)] font-bold tracking-tight text-[#0d2f5e]">
      {{ meta.title }}
    </h2>

    <!-- ---------- toolbar ---------- -->
    <div class="mb-3.5 flex flex-wrap items-center gap-3">
      <div class="relative w-full sm:w-80">
        <SearchOutlined
          class="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-[15px] text-brand-500"
        />
        <input
          v-model="search"
          type="search"
          maxlength="15"
          placeholder="Search anything…"
          :aria-label="`Search ${meta.plural}`"
          class="h-[46px] w-full rounded-2xl border border-brand-50 bg-white pe-4 ps-11 text-[13.5px] text-[#0d2f5e] shadow-brand-sm transition placeholder:text-[#9fb3c8] focus:border-brand-200 focus:outline-none focus:ring-4 focus:ring-brand-200/40"
        />
      </div>

      <a-select
        v-if="hasBusiness"
        v-model:value="filterBusiness"
        allow-clear
        placeholder="All businesses"
        class="settings-filter w-full sm:w-64"
        :options="businessOptions"
      />

      <a-select
        v-if="section === 'categories'"
        v-model:value="filterBrand"
        allow-clear
        placeholder="All brands"
        class="settings-filter w-full sm:w-52"
        :disabled="!filterBusiness"
        :options="brandOptions(filterBusiness)"
      />

      <button
        v-if="hasFilters"
        type="button"
        class="h-[46px] rounded-2xl border border-brand-50 bg-white px-4 text-[12.5px] font-semibold text-[#1565c0] transition hover:border-brand-200 hover:bg-brand-50"
        @click="clearFilters"
      >
        Reset
      </button>


      <button
        v-if="canCreate"
        type="button"
        class="inline-flex h-[46px] w-full items-center justify-center gap-1.5 rounded-xl bg-brand-900 px-5 text-[13.5px] font-semibold text-white shadow-brand transition hover:bg-brand-500 active:scale-[0.97] sm:ms-auto sm:w-auto"
        @click="openAdd"
      >
        <PlusOutlined />
        Add {{ meta.singular }}
      </button>
    </div>

    <!-- ---------- table ---------- -->
    <a-spin :spinning="loading">
    <div class="border border-[#dfe4ea] bg-white">
      <div class="w-full overflow-x-auto">
        <table class="w-full min-w-[640px] border-collapse text-[15px] text-[#0d2f5e]">
          <thead>
            <tr class="whitespace-nowrap bg-[#f5f7fa] text-start font-semibold">
              <th class="w-20 border-b border-e border-[#dfe4ea] px-3.5 py-2.5 text-start">Serial No</th>
              <th
                v-if="hasBusiness"
                class="border-b border-e border-[#dfe4ea] px-3.5 py-2.5 text-start"
              >
                Business
              </th>
              <th
                v-if="section === 'categories'"
                class="border-b border-e border-[#dfe4ea] px-3.5 py-2.5 text-start"
              >
                Brand
              </th>
              <th class="border-b border-e border-[#dfe4ea] px-3.5 py-2.5 text-start">
                {{ meta.singular }} Name
              </th>
              <th
                class="w-32 border-b border-e border-[#dfe4ea] px-3.5 py-2.5 text-center"
              >
                Status
              </th>
              <th v-if="hasActions" class="w-48 border-b border-[#dfe4ea] px-3.5 py-2.5 text-center">
                Action
              </th>
            </tr>
          </thead>

          <tbody>
            <tr
              v-for="(row, i) in rows"
              :key="row.id"
              class="border-t border-[#dfe4ea] hover:bg-[#fafbfc]"
            >
              <td class="border-e border-[#dfe4ea] px-3.5 py-2.5 text-[#6b87a6]">
                {{ serial(i) }}
              </td>
              <td v-if="hasBusiness" class="border-e border-[#dfe4ea] px-3.5 py-2.5">
                {{ businessName(row) }}
              </td>
              <td v-if="section === 'categories'" class="border-e border-[#dfe4ea] px-3.5 py-2.5">
                {{ row.brand }}
              </td>
              <td class="border-e border-[#dfe4ea] px-3.5 py-2.5 font-semibold">{{ row.name }}</td>

              <td class="border-e border-[#dfe4ea] px-3.5 py-2.5 text-center">
                <span
                  class="inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold"
                  :class="row.active ? 'bg-[#e8f5e9] text-[#2e7d32]' : 'bg-[#f5f5f5] text-[#757575]'"
                >
                  {{ row.active ? "Active" : "Inactive" }}
                </span>
              </td>

              <td v-if="hasActions" class="px-3.5 py-2.5 text-center">
                <div class="inline-flex items-center gap-2">
                  <button
                    v-if="canEdit"
                    type="button"
                    class="inline-flex items-center gap-1 rounded border border-brand-200 bg-white px-2.5 py-0.5 text-xs font-semibold text-brand-900 transition hover:border-brand-500 hover:bg-brand-50"
                    :aria-label="`Edit ${row.name}`"
                    @click="openEdit(row)"
                  >
                    <EditOutlined class="text-[13px]" />
                    Edit
                  </button>

                  <a-popconfirm
                    v-if="canDelete"
                    :title="`Delete this ${meta.singular.toLowerCase()}?`"
                    ok-text="Delete"
                    cancel-text="Cancel"
                    placement="topRight"
                    :ok-button-props="{ danger: true }"
                    @confirm="deleteRow(row)"
                  >
                    <button
                      type="button"
                      class="inline-flex items-center gap-1 rounded border border-[#f3b7b0] bg-white px-2.5 py-0.5 text-xs font-semibold text-[#c62828] transition hover:border-[#e57373] hover:bg-[#ffebee]"
                      :aria-label="`Delete ${row.name}`"
                    >
                      <DeleteOutlined class="text-[13px]" />
                      Delete
                    </button>
                  </a-popconfirm>
                </div>
              </td>
            </tr>

            <tr v-if="!rows.length && !loading">
              <td colspan="6">
                <div class="flex flex-col items-center gap-2 px-4 py-12">
                  <InboxOutlined class="text-[34px] text-brand-200" />
                  <p class="m-0 text-sm font-semibold text-[#6b87a6]">
                    {{ hasFilters ? `No ${meta.plural} match the current filters` : `No ${meta.plural} yet` }}
                  </p>
                  <button
                    v-if="hasFilters"
                    type="button"
                    class="rounded-full border border-brand-50 bg-white px-4 py-1.5 text-[12.5px] font-semibold text-[#1565c0] hover:bg-brand-50"
                    @click="clearFilters"
                  >
                    Clear filters
                  </button>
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
        :item-label="meta.plural"
      />
    </div>
    </a-spin>

    <!-- ---------- add / edit popup ---------- -->
    <a-modal
      v-model:open="modalOpen"
      :footer="null"
      :width="500"
      centered
      destroy-on-close
      :title="`${isEditing ? 'Edit' : 'Add New'} ${meta.singular}`"
    >
      <form class="flex flex-col gap-3.5 pt-1" autocomplete="off" @submit.prevent="submit">
        <!-- parent pickers are fixed once the row exists: renames only -->
        <div v-if="hasBusiness" class="flex flex-col gap-1.5">
          <label class="text-[13px] font-semibold text-[#0d2f5e]" for="settings-business">
            Business<span class="ms-0.5 text-[#c62828]">*</span>
          </label>
          <a-select
            id="settings-business"
            v-model:value="form.businessId"
            class="w-full"
            placeholder="Select business"
            :disabled="isEditing"
            :options="formBusinessOptions()"
            @change="onFormBusinessChange"
          />
          <p v-if="errors.businessId" class="m-0 text-[11.5px] text-[#c62828]">
            {{ errors.businessId }}
          </p>
        </div>

        <div v-if="section === 'categories'" class="flex flex-col gap-1.5">
          <label class="text-[13px] font-semibold text-[#0d2f5e]" for="settings-brand">
            Brand<span class="ms-0.5 text-[#c62828]">*</span>
          </label>
          <a-select
            id="settings-brand"
            v-model:value="form.brandId"
            class="w-full"
            :placeholder="form.businessId ? 'Select brand' : 'Select a business first'"
            :disabled="isEditing || !form.businessId"
            :options="formBrandOptions()"
          />
          <p v-if="errors.brandId" class="m-0 text-[11.5px] text-[#c62828]">
            {{ errors.brandId }}
          </p>
        </div>

        <div class="flex flex-col gap-1.5">
          <label class="text-[13px] font-semibold text-[#0d2f5e]" for="settings-name">
            {{ meta.singular }} Name<span class="ms-0.5 text-[#c62828]">*</span>
          </label>
          <a-input
            id="settings-name"
            v-model:value="form.name"
            :placeholder="`Enter ${meta.singular.toLowerCase()} name`"
          />
          <p v-if="errors.name" class="m-0 text-[11.5px] text-[#c62828]">{{ errors.name }}</p>
        </div>

        <div class="flex flex-col gap-1.5">
          <label class="text-[13px] font-semibold text-[#0d2f5e]" for="settings-status">
            Status<span class="ms-0.5 text-[#c62828]">*</span>
          </label>
          <a-select
            id="settings-status"
            v-model:value="form.active"
            class="w-full"
            :options="[
              { value: true, label: 'Active' },
              { value: false, label: 'Inactive' },
            ]"
          />
        </div>

        <div class="mt-1.5 flex justify-end gap-2.5 border-t border-[#dfe4ea] pt-4">
          <a-button @click="modalOpen = false">Cancel</a-button>
          <a-button
            type="primary"
            html-type="submit"
            class="min-w-[130px] !border-brand-900 !bg-brand-900"
            :loading="saving"
          >
            {{ isEditing ? "Save Changes" : `Add ${meta.singular}` }}
          </a-button>
        </div>
      </form>
    </a-modal>
  </MainLayout>
</template>

<style scoped>
/* ant's select renders its own box; match the 46px search field beside it */
.settings-filter :deep(.ant-select-selector) {
  height: 46px !important;
  align-items: center;
  border-radius: 14px !important;
  border-color: #e3f2fd !important;
}
</style>
