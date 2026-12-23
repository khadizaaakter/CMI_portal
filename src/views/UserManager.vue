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
import { roleDropdown, userAccessOptions, users } from "@/api/cmi";
import { useLoginStore } from "@/stores/login";
import { errorMessage, fieldErrors } from "@/utilities/api";
import { can } from "@/utilities/permissions";

const router = useRouter();
const loginStore = useLoginStore();

/* Access Limit option meaning "every business" (all_business_access) */
const ALL = "all";
/* first row of each Access Limit dropdown; an action, never stored in the form */
const SELECT_ALL = "select-all";

/* ---------- dropdowns ---------- */
const roleOptions = ref([]);
const businessOptions = ref([]);
/* every brand / category an admin can assign; filtered below by the picks above them */
const allBrands = ref([]);
const allCategories = ref([]);
/* until these arrive, nothing may be pruned from a user being edited */
const accessLoaded = ref(false);

const accessOptions = computed(() => [
  { value: ALL, label: "All businesses" },
  ...businessOptions.value,
]);

onMounted(async () => {
  try {
    const [roles, access] = await Promise.all([roleDropdown(), userAccessOptions()]);
    roleOptions.value = roles;
    businessOptions.value = access.businesses;
    allBrands.value = access.brands;
    allCategories.value = access.categories;
    accessLoaded.value = true;
  } catch (error) {
    message.error(errorMessage(error));
  }
});

/* Access Limit column: businesses, then any brand / category narrowing */
const accessGroups = (user) =>
  [
    {
      key: "business",
      label: null,
      items: user.allAccess ? ["All"] : user.businesses.map((b) => b.name),
    },
    { key: "brand", label: "Brands", items: user.brands.map((b) => b.name) },
    { key: "category", label: "Categories", items: user.categories.map((c) => c.name) },
  ].filter((g) => g.items.length);

const canCreate = computed(() => can("user-create"));
const canEdit = computed(() => can("user-edit"));
const canDelete = computed(() => can("user-delete"));
/* the Action column only shows when there is an action to offer */
const hasActions = computed(() => canEdit.value || canDelete.value);

/* nobody may delete their own account */
const isSelf = (user) =>
  loginStore.user?.id != null && String(loginStore.user.id) === String(user.id);

/* ---------- rows (searched, filtered + paged on the server) ---------- */
const rows = ref([]);
const total = ref(0);
const loading = ref(false);

const search = ref("");
const filterRole = ref(undefined);

const page = ref(1);
const pageSize = ref(10);

let requestId = 0;

const fetchRows = async () => {
  const current = ++requestId;
  loading.value = true;
  try {
    const result = await users.list({
      search: search.value.trim(),
      role_id: filterRole.value,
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

watch([filterRole, pageSize], refetchFromStart);

/* a new page starts at its first row */
const tableScroll = ref(null);

watch(page, () => {
  tableScroll.value?.scrollTo({ top: 0 });
  fetchRows();
});

onMounted(fetchRows);

const hasFilters = computed(() => !!search.value.trim() || !!filterRole.value);

const clearFilters = () => {
  search.value = "";
  filterRole.value = undefined;
};

/* ---------- add / edit modal ---------- */
const modalOpen = ref(false);
const editingId = ref(null);
const saving = ref(false);

const emptyForm = () => ({
  name: "",
  username: "",
  email: "",
  password: "",
  roleId: undefined,
  access: [],
  brandIds: [],
  categoryIds: [],
});

const form = reactive(emptyForm());

/* ---------- Access Limit: business → brand → category ---------- */
const nameOf = (list) => new Map(list.map((o) => [o.value, o.label]));
const businessNames = computed(() => nameOf(businessOptions.value));
const brandNames = computed(() => nameOf(allBrands.value));

const withStatus = (o) => ({
  value: o.value,
  label: o.active ? o.label : `${o.label} (Inactive)`,
});

/* option groups for a-select: [{ label: parent, options: [...] }] */
const groupBy = (items, parentKey, parentNames) => {
  const groups = new Map();
  items.forEach((o) => {
    const parent = o[parentKey];
    if (!groups.has(parent)) {
      groups.set(parent, { label: parentNames.get(parent) ?? "—", options: [] });
    }
    groups.get(parent).options.push(withStatus(o));
  });
  return [...groups.values()];
};

/* brands of the businesses picked above (every business when "All") */
const availableBrands = computed(() => {
  if (form.access.includes(ALL)) return allBrands.value;
  const picked = new Set(form.access);
  return allBrands.value.filter((b) => picked.has(b.businessId));
});

/* a brand is open when its business is picked and either the business is not
   narrowed to some brands, or this brand is one of them */
const openBrandIds = computed(() => {
  const chosen = new Set(form.brandIds);
  const narrowed = new Set(
    availableBrands.value.filter((b) => chosen.has(b.value)).map((b) => b.businessId)
  );
  return new Set(
    availableBrands.value
      .filter((b) => !narrowed.has(b.businessId) || chosen.has(b.value))
      .map((b) => b.value)
  );
});

const availableCategories = computed(() =>
  allCategories.value.filter((c) => openBrandIds.value.has(c.brandId))
);

const brandOptions = computed(() =>
  groupBy(availableBrands.value, "businessId", businessNames.value)
);

const categoryOptions = computed(() =>
  groupBy(availableCategories.value, "brandId", brandNames.value)
);

/* dropping a business / brand drops the picks that sat under it */
const pruneAccess = () => {
  if (!accessLoaded.value) return;

  const brands = new Set(availableBrands.value.map((b) => b.value));
  const brandIds = form.brandIds.filter((id) => brands.has(id));
  if (brandIds.length !== form.brandIds.length) form.brandIds = brandIds;

  const categories = new Set(availableCategories.value.map((c) => c.value));
  const categoryIds = form.categoryIds.filter((id) => categories.has(id));
  if (categoryIds.length !== form.categoryIds.length) form.categoryIds = categoryIds;
};

watch([availableBrands, availableCategories], pruneAccess);
const errors = reactive({});

const isEditing = computed(() => editingId.value !== null);

const clearErrors = () => Object.keys(errors).forEach((k) => delete errors[k]);

const fillForm = (user) =>
  Object.assign(form, {
    name: user.name,
    username: user.username,
    email: user.email,
    password: "",
    roleId: user.roleId ?? undefined,
    access: user.allAccess ? [ALL] : user.businesses.map((b) => b.id),
    brandIds: user.brands.map((b) => b.id),
    categoryIds: user.categories.map((c) => c.id),
  });

const openAdd = () => {
  editingId.value = null;
  clearErrors();
  Object.assign(form, emptyForm());
  modalOpen.value = true;
};

/* the row is shown straight away, then refreshed from GET /users/{id} */
const openEdit = async (user) => {
  editingId.value = user.id;
  clearErrors();
  fillForm(user);
  modalOpen.value = true;

  try {
    const fresh = await users.show(user.id);
    if (modalOpen.value && editingId.value === user.id) fillForm(fresh);
  } catch (error) {
    message.error(errorMessage(error));
  }
};

/* "Select All" / "Clear All" row on top of the three Access Limit dropdowns */
const allPicked = (picked, items) => {
  if (picked.includes(ALL)) return true;
  const chosen = new Set(picked);
  return items.every((o) => chosen.has(o.value));
};

const withSelectAll = (options, picked, items) =>
  items.length
    ? [
        { value: SELECT_ALL, label: allPicked(picked, items) ? "Clear All" : "Select All" },
        ...options,
      ]
    : options;

const toggleAll = (picked, items) =>
  allPicked(picked, items) ? [] : items.map((o) => o.value);

/* picking "All businesses" replaces individual picks, and vice versa */
const onAccessChange = (value) => {
  if (value.includes(SELECT_ALL)) {
    form.access = toggleAll(form.access, businessOptions.value);
    return;
  }
  const last = value[value.length - 1];
  form.access = last === ALL ? [ALL] : value.filter((v) => v !== ALL);
};

const onPicksChange = (field, value, items) => {
  form[field] = value.includes(SELECT_ALL) ? toggleAll(form[field], items) : value;
};

const validate = () => {
  clearErrors();

  if (!form.name.trim()) errors.name = "User name is required.";
  if (!form.username.trim()) errors.username = "User ID is required.";
  else if (form.username.trim().length > 100) {
    errors.username = "User ID may not be more than 100 characters.";
  }
  if (!form.email.trim()) errors.email = "Email is required.";
  if (!isEditing.value && !form.password) errors.password = "Password is required.";
  else if (form.password && form.password.length < 6) {
    errors.password = "Password must be at least 6 characters.";
  }
  if (!form.roleId) errors.roleId = "Select a role.";
  if (!form.access.length) errors.access = "Select at least one business.";

  return !Object.keys(errors).length;
};

const payload = () => {
  const allAccess = form.access.includes(ALL);
  const body = {
    name: form.name.trim(),
    username: form.username.trim(),
    email: form.email.trim(),
    role_id: form.roleId,
    all_business_access: allAccess,
    business_ids: allAccess ? [] : form.access,
    brand_ids: form.brandIds,
    category_ids: form.categoryIds,
  };
  /* on edit the password is only sent to change it */
  if (form.password) body.password = form.password;
  return body;
};

/* API field -> form field; business_ids.0 etc. land on access */
const errorKey = (field) => {
  if (field.startsWith("business_ids") || field === "all_business_access") return "access";
  if (field.startsWith("brand_ids")) return "brandIds";
  if (field.startsWith("category_ids")) return "categoryIds";
  if (field === "role_id") return "roleId";
  return field in form ? field : "name";
};

const submit = async () => {
  if (!validate()) return;

  saving.value = true;
  try {
    if (isEditing.value) await users.update(editingId.value, payload());
    else await users.create(payload());

    message.success(isEditing.value ? "User updated" : "User added");
    modalOpen.value = false;
    fetchRows();

    /* editing yourself changes the name / role shown in the sidebar */
    if (isEditing.value && isSelf({ id: editingId.value })) loginStore.fetchUser();
  } catch (error) {
    const byField = fieldErrors(error);
    const keys = Object.keys(byField);
    if (keys.length) {
      keys.forEach((k) => (errors[errorKey(k)] ??= byField[k]));
    } else {
      errors.name = errorMessage(error);
    }
  } finally {
    saving.value = false;
  }
};

/* ---------- delete ---------- */
const deleteUser = async (user) => {
  try {
    await users.remove(user.id);
    message.success(`${user.name} removed`);

    /* step back when the last row of a page goes */
    if (rows.value.length === 1 && page.value > 1) page.value -= 1;
    else fetchRows();
  } catch (error) {
    message.error(errorMessage(error, `Could not remove ${user.name}`));
  }
};

const goHome = () => router.push({ name: "home" });
</script>

<template>
  <MainLayout title="User Manager">
    <!-- ---------- breadcrumb ---------- -->
    <nav class="crumbs" aria-label="Breadcrumb">
      <button type="button" class="crumb-link" @click="goHome">Home</button>
      <RightOutlined class="crumb-sep" />
      <span class="crumb-parent">User Management</span>
      <RightOutlined class="crumb-sep" />
      <span class="crumb-current">User Manager</span>
    </nav>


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
          aria-label="Search portal users"
        />
      </div>

      <a-select
        v-model:value="filterRole"
        allow-clear
        placeholder="All roles"
        class="role-filter"
        :options="roleOptions"
      />


      <a-button v-if="canCreate" type="primary" class="add-btn" @click="openAdd">
        <template #icon><PlusOutlined /></template>
        Add User
      </a-button>
    </div>

    <!-- ---------- table ---------- -->
    <a-spin :spinning="loading">
      <div class="table-card">
        <div ref="tableScroll" class="table-scroll">
          <table class="data-table user-table">
            <thead>
              <tr>
                <th class="col-name">User Name</th>
                <th class="col-id">User ID</th>
                <th class="col-email">Email</th>
                <th class="col-role">Role</th>
                <th class="col-access">Access Limit</th>
                <th v-if="hasActions" class="col-action">Action</th>
              </tr>
            </thead>

            <tbody>
              <tr v-for="user in rows" :key="user.id" class="data-row">
                <td>{{ user.name }}</td>
                <td class="cell-plain">{{ user.username }}</td>
                <td class="cell-plain">{{ user.email }}</td>

                <td class="cell-plain">
                  <span
                    v-if="user.role"
                    class="role-tag"
                    :class="`role-${user.role.toLowerCase()}`"
                  >
                    {{ user.role }}
                  </span>
                  <span v-else class="muted">—</span>
                </td>

                <td>
                  <div
                    v-for="group in accessGroups(user)"
                    :key="group.key"
                    class="access-group"
                  >
                    <span v-if="group.label" class="access-kind">{{ group.label }}</span>
                    <div class="cell-access">
                      <span
                        v-for="label in group.items"
                        :key="label"
                        class="access-chip"
                        :class="`chip-${group.key}`"
                      >
                        {{ label }}
                      </span>
                    </div>
                  </div>
                </td>

                <td v-if="hasActions" class="cell-center">
                  <div class="row-actions">
                    <button
                      v-if="canEdit"
                      type="button"
                      class="icon-action edit-link"
                      title="Edit"
                      :aria-label="`Edit ${user.name}`"
                      @click="openEdit(user)"
                    >
                      <EditOutlined class="action-icon" />
                    </button>

                    <a-popconfirm
                      v-if="canDelete && !isSelf(user)"
                      title="Remove this user from the portal?"
                      ok-text="Remove"
                      cancel-text="Cancel"
                      placement="topRight"
                      overlay-class-name="remove-popconfirm"
                      :ok-button-props="{ danger: true }"
                      @confirm="deleteUser(user)"
                    >
                      <button
                        type="button"
                        class="icon-action delete-link"
                          title="Remove"
                        :aria-label="`Remove ${user.name}`"
                      >
                        <DeleteOutlined class="action-icon" />
                      </button>
                    </a-popconfirm>
                  </div>
                </td>
              </tr>

              <tr v-if="!rows.length && !loading">
                <td colspan="6">
                  <div class="table-empty">
                    <InboxOutlined class="empty-icon" />
                    <p class="empty-title">
                      {{
                        hasFilters
                          ? "No users match the current filters"
                          : "No portal users yet"
                      }}
                    </p>
                    <button
                      v-if="hasFilters"
                      type="button"
                      class="clear-btn"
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
          item-label="users"
        />
      </div>
    </a-spin>

    <!-- ---------- add / edit popup ---------- -->
    <a-modal
      v-model:open="modalOpen"
      :footer="null"
      :width="820"
      centered
      destroy-on-close
      wrap-class-name="user-modal"
      :title="isEditing ? 'Edit User' : 'Add New User'"
    >
      <form class="user-form" autocomplete="off" @submit.prevent="submit">
        <div class="form-grid">
        <div class="field">
          <label class="field-label" for="user-name">
            User Name<span class="req">*</span>
          </label>
          <a-input
            id="user-name"
            v-model:value="form.name"
            placeholder="Enter user name"
          />
          <p v-if="errors.name" class="field-error">{{ errors.name }}</p>
        </div>

        <div class="field">
          <label class="field-label" for="user-login">
            User ID<span class="req">*</span>
          </label>
          <a-input
            id="user-login"
            v-model:value="form.username"
            name="portal-user-login"
            autocomplete="off"
            placeholder="Enter User ID"
          />
          <p v-if="errors.username" class="field-error">{{ errors.username }}</p>
        </div>

        <div class="field">
          <label class="field-label" for="user-email">
            Email<span class="req">*</span>
          </label>
          <a-input
            id="user-email"
            v-model:value="form.email"
            type="email"
            autocomplete="off"
            placeholder="Enter email"
          />
          <p v-if="errors.email" class="field-error">{{ errors.email }}</p>
        </div>

        <div class="field">
          <label class="field-label" for="user-password">
            Password<span v-if="!isEditing" class="req">*</span>
          </label>
          <a-input-password
            id="user-password"
            v-model:value="form.password"
            name="portal-user-password"
            autocomplete="new-password"
            :placeholder="
              isEditing ? 'Leave blank to keep the current password' : 'Enter password'
            "
          />
          <p v-if="errors.password" class="field-error">{{ errors.password }}</p>
        </div>

        <div class="field">
          <label class="field-label" for="user-role">
            Role<span class="req">*</span>
          </label>
          <a-select
            id="user-role"
            v-model:value="form.roleId"
            class="full"
            placeholder="Select role"
            :options="roleOptions"
          />
          <p v-if="errors.roleId" class="field-error">{{ errors.roleId }}</p>
        </div>
        </div>

        <fieldset class="access-set">
          <legend class="access-legend">Access Limit</legend>

          <div class="form-grid">
          <div class="field field-wide">
            <label class="field-label" for="user-access">
              Businesses<span class="req">*</span>
            </label>
            <a-select
              id="user-access"
              :value="form.access"
              class="full"
              mode="multiple"
              placeholder="Select businesses"
              option-filter-prop="label"
              :options="withSelectAll(accessOptions, form.access, businessOptions)"
              @change="onAccessChange"
            />
            <p v-if="errors.access" class="field-error">{{ errors.access }}</p>
            <p v-else-if="form.access.includes(ALL)" class="field-hint">
              Includes businesses added later.
            </p>
          </div>

          <div class="field">
            <label class="field-label" for="user-brands">Brands</label>
            <a-select
              id="user-brands"
              :value="form.brandIds"
              class="full"
              mode="multiple"
              allow-clear
              :disabled="!form.access.length"
              :placeholder="
                form.access.length ? 'All brands of the selected businesses' : 'Select businesses first'
              "
              option-filter-prop="label"
              :options="withSelectAll(brandOptions, form.brandIds, availableBrands)"
              @change="(value) => onPicksChange('brandIds', value, availableBrands)"
            />
            <p v-if="errors.brandIds" class="field-error">{{ errors.brandIds }}</p>
            <p v-else class="field-hint">
              Optional. Picking brands of a business limits that business to those brands.
            </p>
          </div>

          <div class="field">
            <label class="field-label" for="user-categories">Categories</label>
            <a-select
              id="user-categories"
              :value="form.categoryIds"
              class="full"
              mode="multiple"
              allow-clear
              :disabled="!form.access.length"
              :placeholder="
                form.access.length ? 'All categories of the allowed brands' : 'Select businesses first'
              "
              option-filter-prop="label"
              :options="withSelectAll(categoryOptions, form.categoryIds, availableCategories)"
              @change="(value) => onPicksChange('categoryIds', value, availableCategories)"
            />
            <p v-if="errors.categoryIds" class="field-error">{{ errors.categoryIds }}</p>
            <p v-else class="field-hint">
              Optional. Picking categories of a brand limits that brand to those categories.
            </p>
          </div>
          </div>
        </fieldset>

        <div class="form-actions">
          <a-button @click="modalOpen = false">Cancel</a-button>
          <a-button
            type="primary"
            html-type="submit"
            class="submit-btn"
            :loading="saving"
          >
            {{ isEditing ? "Save Changes" : "Add User" }}
          </a-button>
        </div>
      </form>
    </a-modal>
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
}

/* ant renders its own select box; match the 46px search field beside it */
.role-filter {
  width: 200px;
  flex-shrink: 0;

  :deep(.ant-select-selector) {
    height: 46px !important;
    align-items: center;
    border-radius: 14px !important;
    border-color: #6b96c9 !important;
  }
}

/* pointed at or open: same blue as the focused search field */
.role-filter:hover :deep(.ant-select-selector),
.role-filter.ant-select-focused :deep(.ant-select-selector) {
  border-color: #1565c0 !important;
}

.role-filter :deep(.ant-select-selection-placeholder),
.role-filter :deep(.ant-select-arrow) {
  color: #4f6b8a;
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

/* ---------- table (base look: assets/css/_data-table.scss) ---------- */
/* the page title makes this page's head taller than the default */
.table-scroll {
  --table-offset: 320px;
}

.user-table {
  min-width: 900px;
}

.col-name {
  min-width: 220px;
}

.col-id,
.col-role {
  width: 160px;
}

.col-email {
  min-width: 200px;
}

.muted {
  color: $muted;
}

.col-access {
  min-width: 220px;
}

.col-action {
  width: 130px;
  text-align: center !important;
}

.cell-plain {
  white-space: nowrap;
}

.cell-center {
  text-align: center !important;
}

.role-tag {
  display: inline-block;
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  text-transform: capitalize;
  background: #eceff1;
  color: #455a64;

  &.role-admin {
    background: #e8f5e9;
    color: #2e7d32;
  }

  &.role-cmi {
    background: $brand-50;
    color: $brand-700;
  }

  &.role-user {
    background: #fff3e0;
    color: #e65100;
  }
}

.cell-access {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.access-group + .access-group {
  margin-top: 6px;
}

.access-kind {
  display: block;
  margin-bottom: 3px;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: $muted;
}

.access-chip {
  padding: 2px 9px;
  border: 1px solid #bcdffb;
  border-radius: 4px;
  background: $brand-50;
  font-size: 12px;
  font-weight: 600;
  color: $brand-700;

  &.chip-brand {
    border-color: #b2dfdb;
    background: #e0f2f1;
    color: #00695c;
  }

  &.chip-category {
    border-color: #ffe0b2;
    background: #fff3e0;
    color: #e65100;
  }
}

/* ---------- Access Limit block in the form ---------- */
.access-set {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;
  padding: 12px 14px 14px;
  border: 1px solid #e7effb;
  border-radius: 12px;
  background: #fafcff;
  min-width: 0;
}

.access-legend {
  width: auto;
  margin: 0;
  padding: 0 6px;
  border: none;
  font-size: 13px;
  font-weight: 700;
  color: $ink;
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
.user-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-top: 4px;
}

/* two fields per row; collapses to one column on small screens */
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 18px;
  align-items: start;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.field-wide {
  grid-column: 1 / -1;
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

.field-hint {
  margin: 0;
  font-size: 11.5px;
  color: $muted;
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

/* ---------- breakpoints ---------- */
@media (max-width: 639.98px) {
  .toolbar {
    flex-wrap: wrap;
  }

  .search-box {
    max-width: none;
    flex: 1 1 100%;
  }

  .role-filter {
    flex: 1 1 auto;
    width: auto;
  }

  .add-btn {
    margin-inline-start: 0;
  }

  .form-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (prefers-reduced-motion: reduce) {
  .search-input {
    transition-duration: 0.01ms;
  }
}
</style>

<style lang="scss">
/* modal renders outside the component scope */
.user-modal {
  .ant-modal-content {
    border-radius: 18px;
    padding: 20px 22px 22px;
    box-shadow: 0 30px 70px -32px rgba(13, 71, 161, 0.6);
  }

  .ant-modal-header {
    margin-bottom: 14px;
    padding-bottom: 14px;
    border-bottom: 1px solid #e7effb;
  }

  .ant-modal-title {
    font-size: 16px;
    font-weight: 700;
    color: #0d2f5e;
  }
}

/* popconfirm renders outside the component scope */
.remove-popconfirm {
  .ant-popconfirm-buttons .ant-btn-primary {
    background: #c62828 !important;
    border-color: #c62828 !important;
    color: #fff !important;
    box-shadow: none;

    &:hover,
    &:focus-visible {
      background: #e53935 !important;
      border-color: #e53935 !important;
    }
  }

  .ant-popconfirm-buttons .ant-btn-default {
    border-color: #dfe4ea;
    color: #0d2f5e;

    &:hover {
      border-color: #90caf9;
      color: #1565c0;
    }
  }
}
</style>
