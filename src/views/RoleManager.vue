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
import { permissionDropdown, permissionModule, roles } from "@/api/cmi";
import { useLoginStore } from "@/stores/login";
import { errorMessage, fieldErrors } from "@/utilities/api";
import { can } from "@/utilities/permissions";

const router = useRouter();
const loginStore = useLoginStore();

const canCreate = computed(() => can("role-create"));
const canEdit = computed(() => can("role-edit"));
const canDelete = computed(() => can("role-delete"));
/* the Action column only shows when there is an action to offer */
const hasActions = computed(() => canEdit.value || canDelete.value);


/* the backend refuses to rename or delete this role */
const isAdmin = (role) => role?.name?.toLowerCase() === "admin";

/* chips shown per row before collapsing into "+N more" */
const CHIP_LIMIT = 6;

/* ---------- permission checklist, grouped by module ---------- */
const permissionOptions = ref([]);

const loadPermissions = async () => {
  try {
    permissionOptions.value = await permissionDropdown();
  } catch (error) {
    message.error(errorMessage(error));
  }
};

onMounted(loadPermissions);

const groups = computed(() =>
  permissionOptions.value.reduce((list, p) => {
    const name = permissionModule(p.label);
    const group = list.find((g) => g.name === name);
    if (group) group.items.push(p);
    else list.push({ name, items: [p] });
    return list;
  }, [])
);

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
    const result = await roles.list({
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

/* ---------- add / edit modal ---------- */
const modalOpen = ref(false);
const editing = ref(null);
const saving = ref(false);

const form = reactive({ name: "", permissions: [] });

const errors = reactive({});

const isEditing = computed(() => editing.value !== null);

const clearErrors = () => Object.keys(errors).forEach((k) => delete errors[k]);

const fillForm = (role) =>
  Object.assign(form, {
    name: role.name,
    permissions: role.permissions.map((p) => p.id),
  });

const openAdd = () => {
  editing.value = null;
  clearErrors();
  Object.assign(form, { name: "", permissions: [] });
  modalOpen.value = true;
};

/* the row is shown straight away, then refreshed from GET /roles/{id} */
const openEdit = async (role) => {
  editing.value = role;
  clearErrors();
  fillForm(role);
  modalOpen.value = true;

  try {
    const fresh = await roles.show(role.id);
    if (modalOpen.value && editing.value?.id === role.id) fillForm(fresh);
  } catch (error) {
    message.error(errorMessage(error));
  }
};

const has = (id) => form.permissions.includes(id);

const toggle = (id, on) => {
  form.permissions = on
    ? [...form.permissions, id]
    : form.permissions.filter((p) => p !== id);
};

/* the whole module on/off, from its header */
const groupState = (group) => {
  const on = group.items.filter((p) => has(p.value)).length;
  return {
    checked: on === group.items.length,
    indeterminate: on > 0 && on < group.items.length,
  };
};

const toggleGroup = (group, on) =>
  group.items.forEach((p) => {
    if (has(p.value) !== on) toggle(p.value, on);
  });

const allChecked = computed(
  () =>
    !!permissionOptions.value.length &&
    form.permissions.length === permissionOptions.value.length
);

const toggleAll = (on) => {
  form.permissions = on ? permissionOptions.value.map((p) => p.value) : [];
};

const validate = () => {
  clearErrors();
  if (!form.name.trim()) errors.name = "Role name is required.";
  return !Object.keys(errors).length;
};

const submit = async () => {
  if (!validate()) return;

  saving.value = true;
  const payload = { name: form.name.trim(), permissions: form.permissions };
  try {
    if (isEditing.value) await roles.update(editing.value.id, payload);
    else await roles.create(payload);

    message.success(isEditing.value ? "Role updated" : "Role added");
    modalOpen.value = false;
    fetchRows();

    /* editing your own role changes what you may do: reload your permissions */
    if (isEditing.value) loginStore.fetchUser();
  } catch (error) {
    const byField = fieldErrors(error);
    const keys = Object.keys(byField);
    if (keys.length) {
      keys.forEach(
        (k) => (errors[k.startsWith("permissions") ? "permissions" : "name"] ??= byField[k])
      );
    } else {
      errors.name = errorMessage(error);
    }
  } finally {
    saving.value = false;
  }
};

/* ---------- delete ---------- */
const deleteRole = async (role) => {
  try {
    await roles.remove(role.id);
    message.success(`${role.name} deleted`);

    /* step back when the last row of a page goes */
    if (rows.value.length === 1 && page.value > 1) page.value -= 1;
    else fetchRows();
  } catch (error) {
    message.error(errorMessage(error, `Could not delete ${role.name}`));
  }
};

const goHome = () => router.push({ name: "home" });
</script>

<template>
  <MainLayout title="Role">
    <!-- ---------- breadcrumb ---------- -->
    <nav class="crumbs" aria-label="Breadcrumb">
      <button type="button" class="crumb-link" @click="goHome">Home</button>
      <RightOutlined class="crumb-sep" />
      <span class="crumb-parent">User Management</span>
      <RightOutlined class="crumb-sep" />
      <span class="crumb-current">Role</span>
    </nav>

    <h2 class="page-title">Role</h2>

    <!-- ---------- toolbar ---------- -->
    <div class="toolbar">
      <div class="search-box">
        <SearchOutlined class="search-icon" />
        <input
          v-model="search"
          type="search"
          maxlength="15"
          class="search-input"
          placeholder="Search anything…"
          aria-label="Search roles"
        />
      </div>


      <a-button v-if="canCreate" type="primary" class="add-btn" @click="openAdd">
        <template #icon><PlusOutlined /></template>
        Add Role
      </a-button>
    </div>

    <!-- ---------- table ---------- -->
    <a-spin :spinning="loading">
      <div class="table-card">
        <div class="table-scroll">
          <table class="role-table">
            <thead>
              <tr>
                <th class="col-name">Role Name</th>
                <th class="col-access">Permissions</th>
                <th class="col-users">Users</th>
                <th v-if="hasActions" class="col-action">Action</th>
              </tr>
            </thead>

            <tbody>
              <tr v-for="role in rows" :key="role.id">
                <td class="cell-name">{{ role.name }}</td>

                <td>
                  <div class="cell-access">
                    <span
                      v-for="perm in role.permissions.slice(0, CHIP_LIMIT)"
                      :key="perm.id"
                      class="access-chip"
                    >
                      {{ perm.name }}
                    </span>
                    <a-tooltip
                      v-if="role.permissions.length > CHIP_LIMIT"
                      :title="
                        role.permissions
                          .slice(CHIP_LIMIT)
                          .map((p) => p.name)
                          .join(', ')
                      "
                    >
                      <span class="more-chip">
                        +{{ role.permissions.length - CHIP_LIMIT }} more
                      </span>
                    </a-tooltip>
                    <span v-if="!role.permissions.length" class="muted">
                      No permissions
                    </span>
                  </div>
                </td>

                <td class="cell-center">{{ role.usersCount ?? "—" }}</td>

                <td v-if="hasActions" class="cell-center">
                  <div class="row-actions">
                    <button
                      v-if="canEdit"
                      type="button"
                      class="edit-link"
                      :aria-label="`Edit ${role.name}`"
                      @click="openEdit(role)"
                    >
                      <EditOutlined class="action-icon" />
                      Edit
                    </button>

                    <a-popconfirm
                      v-if="canDelete && !isAdmin(role)"
                      title="Delete this role?"
                      ok-text="Delete"
                      cancel-text="Cancel"
                      placement="topRight"
                      overlay-class-name="remove-popconfirm"
                      :ok-button-props="{ danger: true }"
                      :disabled="!!role.usersCount"
                      @confirm="deleteRole(role)"
                    >
                      <button
                        type="button"
                        class="delete-link"
                        :disabled="!!role.usersCount"
                        :title="
                          role.usersCount
                            ? 'Reassign its users before deleting this role'
                            : null
                        "
                        :aria-label="`Delete ${role.name}`"
                      >
                        <DeleteOutlined class="action-icon" />
                        Delete
                      </button>
                    </a-popconfirm>
                  </div>
                </td>
              </tr>

              <tr v-if="!rows.length && !loading">
                <td colspan="4">
                  <div class="table-empty">
                    <InboxOutlined class="empty-icon" />
                    <p class="empty-title">
                      {{ search.trim() ? `No roles match “${search.trim()}”` : "No roles yet" }}
                    </p>
                    <button
                      v-if="search"
                      type="button"
                      class="clear-btn"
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
          item-label="roles"
        />
      </div>
    </a-spin>

    <!-- ---------- add / edit popup ---------- -->
    <a-modal
      v-model:open="modalOpen"
      :footer="null"
      :width="620"
      centered
      destroy-on-close
      wrap-class-name="user-modal"
      :title="isEditing ? 'Edit Role' : 'Add New Role'"
    >
      <form class="role-form" autocomplete="off" @submit.prevent="submit">
        <div class="field">
          <label class="field-label" for="role-name">
            Role Name<span class="req">*</span>
          </label>
          <a-input
            id="role-name"
            v-model:value="form.name"
            placeholder="Enter role name"
            :disabled="isAdmin(editing)"
          />
          <p v-if="errors.name" class="field-error">{{ errors.name }}</p>
          <p v-else-if="isAdmin(editing)" class="field-hint">
            The Admin role cannot be renamed.
          </p>
        </div>

        <div class="field">
          <div class="perm-head">
            <span class="field-label">Permissions</span>
            <a-checkbox
              v-if="permissionOptions.length"
              :checked="allChecked"
              :indeterminate="!!form.permissions.length && !allChecked"
              @change="(e) => toggleAll(e.target.checked)"
            >
              Select all
            </a-checkbox>
          </div>

          <div class="perm-box">
            <p v-if="!groups.length" class="muted perm-empty">
              No permissions defined yet.
            </p>

            <section v-for="group in groups" :key="group.name" class="perm-group">
              <a-checkbox
                class="perm-group-title"
                :checked="groupState(group).checked"
                :indeterminate="groupState(group).indeterminate"
                @change="(e) => toggleGroup(group, e.target.checked)"
              >
                {{ group.name }}
              </a-checkbox>

              <div class="perm-items">
                <a-checkbox
                  v-for="perm in group.items"
                  :key="perm.value"
                  :checked="has(perm.value)"
                  @change="(e) => toggle(perm.value, e.target.checked)"
                >
                  {{ perm.label }}
                </a-checkbox>
              </div>
            </section>
          </div>
          <p v-if="errors.permissions" class="field-error">{{ errors.permissions }}</p>
          <p v-else class="field-hint">
            {{ form.permissions.length }} of {{ permissionOptions.length }} selected
          </p>
        </div>

        <div class="form-actions">
          <a-button @click="modalOpen = false">Cancel</a-button>
          <a-button
            type="primary"
            html-type="submit"
            class="submit-btn"
            :loading="saving"
          >
            {{ isEditing ? "Save Changes" : "Add Role" }}
          </a-button>
        </div>
      </form>
    </a-modal>
  </MainLayout>
</template>

<style scoped lang="scss">
$brand-900: #0d47a1;
$brand-700: #1565c0;
$brand-500: #2196f3;
$brand-200: #90caf9;
$brand-50: #e3f2fd;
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

.crumb-parent {
  font-weight: 600;
  color: $brand-700;
}

.crumb-current {
  font-weight: 600;
  color: #000;
}

.page-title {
  margin: 0 0 16px;
  font-size: clamp(17px, 2.6vw, 22px);
  font-weight: 700;
  letter-spacing: -0.015em;
  color: $ink;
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
  flex: 1 1 auto;
  max-width: 520px;
}

.search-icon {
  position: absolute;
  top: 50%;
  inset-inline-start: 15px;
  transform: translateY(-50%);
  font-size: 15px;
  color: $brand-500;
  pointer-events: none;
}

.search-input {
  width: 100%;
  height: 46px;
  padding: 0 16px 0 42px;
  border: 1px solid $brand-50;
  border-radius: 14px;
  background: #fff;
  font-size: 13.5px;
  color: $ink;
  box-shadow: 0 12px 26px -24px rgba(13, 71, 161, 0.8);
  transition: border-color 0.22s ease, box-shadow 0.22s ease;

  &::placeholder {
    color: #9fb3c8;
  }

  &:focus {
    outline: none;
    border-color: $brand-200;
    box-shadow: 0 0 0 3px rgba(144, 202, 249, 0.35);
  }
}


.add-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 38px;
  flex-shrink: 0;
  margin-inline-start: auto;
  padding: 0 18px;
  border: none !important;
  border-radius: 10px;
  background: $brand-900 !important;
  color: #fff !important;
  font-size: 13.5px;
  font-weight: 600;
  box-shadow: 0 10px 22px -12px rgba(13, 71, 161, 0.95);
  transition: background 0.22s ease, transform 0.18s ease;

  &:hover,
  &:focus-visible {
    background: $brand-500 !important;
    color: #fff !important;
  }

  &:active {
    transform: scale(0.97);
  }
}

/* ---------- table ---------- */
.table-card {
  border: 1px solid $border;
  background: #fff;
}

.table-scroll {
  width: 100%;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

.role-table {
  width: 100%;
  min-width: 640px;
  border-collapse: collapse;
  font-size: 15px;

  th,
  td {
    padding: 10px 14px;
    text-align: start;
    border-right: 1px solid $border;
    vertical-align: middle;

    &:last-child {
      border-right: none;
    }
  }

  thead th {
    position: sticky;
    top: 0;
    z-index: 2;
    border-bottom: 1px solid $border;
    background: #f5f7fa;
    font-size: 15px;
    font-weight: 600;
    color: $ink;
    white-space: nowrap;
  }

  tbody td {
    border-top: 1px solid $border;
    color: $ink;
  }

  tbody tr:hover {
    background: #fafbfc;
  }
}

.col-name {
  width: 220px;
}

.col-access {
  min-width: 320px;
}

.col-action {
  width: 200px;
  text-align: center !important;
}

.cell-name {
  font-weight: 600;
}

.cell-center {
  text-align: center !important;
}

.cell-access {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.access-chip {
  padding: 2px 9px;
  border: 1px solid #bcdffb;
  border-radius: 4px;
  background: $brand-50;
  font-size: 12px;
  font-weight: 600;
  color: $brand-700;
}

.row-actions {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.edit-link,
.delete-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 10px;
  border-radius: 4px;
  background: #ffffff;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease;
}

.edit-link {
  border: 1px solid $brand-200;
  color: $brand-900;

  &:hover {
    background: $brand-50;
    border-color: $brand-500;
  }
}

.delete-link {
  border: 1px solid #f3b7b0;
  color: #c62828;

  &:hover {
    background: #ffebee;
    border-color: #e57373;
  }
}

.action-icon {
  display: inline-flex;
  flex: none;
  font-size: 13px;
  line-height: 1;

  :deep(svg) {
    width: 13px;
    height: 13px;
  }
}

.table-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 46px 16px;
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

/* ---------- modal form ---------- */
.role-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-top: 4px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field-label {
  font-size: 13px;
  font-weight: 600;
  color: $ink;
}

.req {
  margin-inline-start: 2px;
  color: #c62828;
}

.full {
  width: 100%;
}

.field-error {
  margin: 0;
  font-size: 11.5px;
  color: #c62828;
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 6px;
  padding-top: 16px;
  border-top: 1px solid $border;
}

.submit-btn {
  min-width: 130px;
  background: $brand-900 !important;
  border-color: $brand-900 !important;
}

.col-users {
  width: 100px;
  text-align: center !important;
}

.muted {
  font-size: 12.5px;
  color: $muted;
}

.more-chip {
  padding: 2px 9px;
  border: 1px dashed $brand-200;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 600;
  color: $brand-700;
  cursor: default;
}

.delete-link:disabled {
  opacity: 0.45;
  cursor: not-allowed;

  &:hover {
    background: #fff;
    border-color: #f3b7b0;
  }
}

/* ---------- permission checklist ---------- */
.perm-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.perm-box {
  max-height: 340px;
  overflow-y: auto;
  border: 1px solid $border;
  border-radius: 10px;
  background: #fbfcfe;
}

.perm-empty {
  margin: 0;
  padding: 16px;
  text-align: center;
}

.perm-group {
  padding: 10px 14px;

  & + & {
    border-top: 1px solid $border;
  }
}

.perm-group-title {
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: $brand-700;
}

.perm-items {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 6px 12px;
  margin-top: 8px;
  padding-inline-start: 24px;

  :deep(.ant-checkbox-wrapper) {
    margin-inline-start: 0;
    font-size: 13px;
    color: $ink;
    word-break: break-word;
  }
}

.field-hint {
  margin: 0;
  font-size: 11.5px;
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

  .add-btn {
    margin-inline-start: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .edit-link,
  .delete-link,
  .search-input {
    transition-duration: 0.01ms;
  }
}
</style>
