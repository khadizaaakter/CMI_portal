<script setup>
import { computed, onMounted, reactive, ref, watch } from "vue";
import { useRouter } from "vue-router";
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
import { permissionModule, permissions } from "@/api/cmi";
import { errorMessage, fieldErrors } from "@/utilities/api";
import { can } from "@/utilities/permissions";
import { useLoginStore } from "@/stores/login";

const router = useRouter();

const canCreate = computed(() => can("permission-create"));
const canEdit = computed(() => can("permission-edit"));
const canDelete = computed(() => can("permission-delete"));
/* the Action column only shows when there is an action to offer */
const hasActions = computed(() => canEdit.value || canDelete.value);

/* ---------- rows (searched + paged on the server) ---------- */
const rows = ref([]);
const total = ref(0);
const loading = ref(false);

const search = ref("");

const page = ref(1);
const pageSize = ref(10);

let requestId = 0;

const fetchRows = async () => {
  const current = ++requestId;
  loading.value = true;
  try {
    const result = await permissions.list({
      search: search.value.trim(),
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

watch(pageSize, refetchFromStart);

watch(page, fetchRows);

onMounted(fetchRows);

const serial = (i) => (page.value - 1) * pageSize.value + i + 1;

/* counts only show when the API sends them */
const count = (n) => (n === null || n === undefined ? "—" : n);

/* ---------- add / edit modal ---------- */
const modalOpen = ref(false);
const editingId = ref(null);
const saving = ref(false);

const form = reactive({ name: "" });
const errors = reactive({});

const isEditing = computed(() => editingId.value !== null);

const clearErrors = () => Object.keys(errors).forEach((k) => delete errors[k]);

const openAdd = () => {
  editingId.value = null;
  clearErrors();
  form.name = "";
  modalOpen.value = true;
};

const openEdit = (row) => {
  editingId.value = row.id;
  clearErrors();
  form.name = row.name;
  modalOpen.value = true;
};

const validate = () => {
  clearErrors();
  if (!form.name.trim()) errors.name = "Permission name is required.";
  return !Object.keys(errors).length;
};

const submit = async () => {
  if (!validate()) return;

  saving.value = true;
  const payload = { name: form.name.trim() };
  try {
    if (isEditing.value) await permissions.update(editingId.value, payload);
    else await permissions.create(payload);

    message.success(isEditing.value ? "Permission updated" : "Permission added");
    modalOpen.value = false;
    fetchRows();

    /* a renamed permission may be one you hold */
    if (isEditing.value) useLoginStore().fetchUser();
  } catch (error) {
    errors.name = fieldErrors(error).name || errorMessage(error);
  } finally {
    saving.value = false;
  }
};

/* ---------- delete ---------- */
const deleteRow = async (row) => {
  try {
    await permissions.remove(row.id);
    message.success(`${row.name} deleted`);
    useLoginStore().fetchUser();

    /* step back when the last row of a page goes */
    if (rows.value.length === 1 && page.value > 1) page.value -= 1;
    else fetchRows();
  } catch (error) {
    message.error(errorMessage(error, `Could not delete ${row.name}`));
  }
};

const goHome = () => router.push({ name: "home" });
</script>

<template>
  <MainLayout title="Permission">
    <!-- ---------- breadcrumb ---------- -->
    <nav class="mb-3.5 flex flex-wrap items-center gap-2 text-[12.5px]" aria-label="Breadcrumb">
      <button type="button" class="font-semibold text-[#1565c0] hover:underline" @click="goHome">
        Home
      </button>
      <RightOutlined class="text-[9px] text-[#a9c0dc]" />
      <span class="font-semibold text-[#1565c0]">User Management</span>
      <RightOutlined class="text-[9px] text-[#a9c0dc]" />
      <span class="font-semibold text-black">Permission</span>
    </nav>

    <div class="mb-4">
      <h2 class="m-0 text-[clamp(17px,2.6vw,22px)] font-bold tracking-tight text-[#0d2f5e]">
        Permission
      </h2>
      <p class="m-0 mt-1 text-[12.5px] text-[#6b87a6]">
        Permissions are assigned to roles on the Role page.
      </p>
    </div>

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
          aria-label="Search permissions"
          class="h-[46px] w-full rounded-2xl border border-brand-50 bg-white pe-4 ps-11 text-[13.5px] text-[#0d2f5e] shadow-brand-sm transition placeholder:text-[#9fb3c8] focus:border-brand-200 focus:outline-none focus:ring-4 focus:ring-brand-200/40"
        />
      </div>


      <button
        v-if="canCreate"
        type="button"
        class="inline-flex h-[46px] w-full items-center justify-center gap-1.5 rounded-xl bg-brand-900 px-5 text-[13.5px] font-semibold text-white shadow-brand transition hover:bg-brand-500 active:scale-[0.97] sm:ms-auto sm:w-auto"
        @click="openAdd"
      >
        <PlusOutlined />
        Add Permission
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
                <th class="border-b border-e border-[#dfe4ea] px-3.5 py-2.5 text-start">Permission Name</th>
                <th class="w-48 border-b border-e border-[#dfe4ea] px-3.5 py-2.5 text-start">Module</th>
                <th class="w-28 border-b border-e border-[#dfe4ea] px-3.5 py-2.5 text-center">Roles</th>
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
                <td class="border-e border-[#dfe4ea] px-3.5 py-2.5 font-semibold">{{ row.name }}</td>
                <td class="border-e border-[#dfe4ea] px-3.5 py-2.5">
                  <span class="rounded border border-[#bcdffb] bg-brand-50 px-2 py-0.5 text-xs font-semibold text-[#1565c0]">
                    {{ row.module }}
                  </span>
                </td>
                <td class="border-e border-[#dfe4ea] px-3.5 py-2.5 text-center">
                  {{ count(row.rolesCount) }}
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
                      :title="
                        row.rolesCount
                          ? `Delete this permission? It will be removed from ${row.rolesCount} role(s).`
                          : 'Delete this permission?'
                      "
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
                <td colspan="5">
                  <div class="flex flex-col items-center gap-2 px-4 py-12">
                    <InboxOutlined class="text-[34px] text-brand-200" />
                    <p class="m-0 text-sm font-semibold text-[#6b87a6]">
                      {{ search.trim() ? `No permissions match “${search.trim()}”` : "No permissions yet" }}
                    </p>
                    <button
                      v-if="search"
                      type="button"
                      class="rounded-full border border-brand-50 bg-white px-4 py-1.5 text-[12.5px] font-semibold text-[#1565c0] hover:bg-brand-50"
                      @click="search = ''"
                    >
                      Clear search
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
          item-label="permissions"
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
      :title="isEditing ? 'Edit Permission' : 'Add New Permission'"
    >
      <form class="flex flex-col gap-3.5 pt-1" autocomplete="off" @submit.prevent="submit">
        <div class="flex flex-col gap-1.5">
          <label class="text-[13px] font-semibold text-[#0d2f5e]" for="permission-name">
            Permission Name<span class="ms-0.5 text-[#c62828]">*</span>
          </label>
          <a-input
            id="permission-name"
            v-model:value="form.name"
            placeholder="e.g. study-export"
          />
          <p v-if="errors.name" class="m-0 text-[11.5px] text-[#c62828]">{{ errors.name }}</p>
          <p v-else class="m-0 text-[11.5px] text-[#6b87a6]">
            Use <code>module-action</code>, e.g. <code>study-list</code>, <code>study-create</code>.
            <template v-if="form.name.trim()">
              Module: <strong>{{ permissionModule(form.name.trim()) }}</strong>
            </template>
          </p>
        </div>

        <div class="mt-1.5 flex justify-end gap-2.5 border-t border-[#dfe4ea] pt-4">
          <a-button @click="modalOpen = false">Cancel</a-button>
          <a-button
            type="primary"
            html-type="submit"
            class="min-w-[130px] !border-brand-900 !bg-brand-900"
            :loading="saving"
          >
            {{ isEditing ? "Save Changes" : "Add Permission" }}
          </a-button>
        </div>
      </form>
    </a-modal>
  </MainLayout>
</template>
