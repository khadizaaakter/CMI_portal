<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import {
  HomeOutlined,
  AppstoreOutlined,
  TeamOutlined,
  FileTextOutlined,
  SettingOutlined,
  SafetyCertificateOutlined,
  BellOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  CloseOutlined,
  LeftOutlined,
  DownOutlined,
  UserOutlined,
} from "@ant-design/icons-vue";

import AciLogo from "@/components/common/AciLogo.vue";
import { useLoginStore } from "@/stores/login";
import { can } from "@/utilities/permissions";

defineProps({
  title: { type: String, default: "Dashboard" },
  subtitle: { type: String, default: "" },
});

const router = useRouter();
const route = useRoute();
const loginStore = useLoginStore();

/* Below this width the sider turns into an off-canvas drawer. */
const MOBILE_QUERY = "(max-width: 1023.98px)";

const isMobile = ref(false);
const collapsed = ref(false); // desktop: icon-rail mode
const drawerOpen = ref(false); // mobile: off-canvas drawer
/* menu key -> route name */
const MENU_ROUTES = {
  dashboard: "home",
  "business-units": "business-units",
  "user-manager": "user-manager",
  roles: "roles",
  permission: "permission",
  "settings-business": "settings-business",
  "settings-study-types": "settings-study-types",
  "settings-brands": "settings-brands",
  "settings-categories": "settings-categories",
};

/* submenu key -> the menu keys inside it */
const SUBMENUS = {
  "user-management": ["user-manager", "roles", "permission"],
  settings: [
    "settings-business",
    "settings-study-types",
    "settings-brands",
    "settings-categories",
  ],
};

/* a submenu starts open while one of its pages is showing */
const activeSubmenus = () =>
  Object.keys(SUBMENUS).filter((sub) =>
    SUBMENUS[sub].some((k) => MENU_ROUTES[k] === route.name)
  );

const openKeys = ref(activeSubmenus());

/* routes reached from a menu item keep that item selected */
const MENU_CHILD_ROUTES = {
  "business-units": ["business-detail", "edit-report", "upload-new", "upload-study"],
};

const selectedKeys = ref(["dashboard"]);

const initials = computed(() => loginStore.displayName.slice(0, 2).toUpperCase());

/* sidebar footer card: the signed-in API user */
const currentUser = computed(() => ({
  name: loginStore.displayName,
  role: loginStore.roleName || loginStore.user?.email || "",
  initial: loginStore.displayName.charAt(0).toUpperCase(),
}));

/* Labels are always visible inside the mobile drawer. */
const railMode = computed(() => !isMobile.value && collapsed.value);

/* in the icon rail an open submenu is a flyout, so none may stay open;
   expanding again reopens the one holding the current page */
watch(railMode, (rail) => {
  openKeys.value = rail ? [] : activeSubmenus();
});

let mediaQuery = null;

const applyViewport = (event) => {
  isMobile.value = event.matches;
  if (event.matches) {
    collapsed.value = false;
  } else {
    drawerOpen.value = false;
  }
};

const handleEscape = (event) => {
  if (event.key === "Escape" && drawerOpen.value) drawerOpen.value = false;
};

onMounted(() => {
  if (loginStore.isLoggedIn && !loginStore.user) loginStore.fetchUser();

  mediaQuery = window.matchMedia(MOBILE_QUERY);
  applyViewport(mediaQuery);
  mediaQuery.addEventListener("change", applyViewport);
  window.addEventListener("keydown", handleEscape);
});

onBeforeUnmount(() => {
  mediaQuery?.removeEventListener("change", applyViewport);
  window.removeEventListener("keydown", handleEscape);
  document.body.classList.remove("nav-drawer-open");
});

/* Lock background scrolling while the drawer covers the page. */
watch(drawerOpen, (open) => {
  document.body.classList.toggle("nav-drawer-open", open);
});

watch(() => route.fullPath, () => {
  drawerOpen.value = false;
});

/* highlight the item matching the active route (also on reload / back button) */
watch(
  () => route.name,
  (name) => {
    const key = Object.keys(MENU_ROUTES).find(
      (k) => name === MENU_ROUTES[k] || MENU_CHILD_ROUTES[k]?.includes(name)
    );
    if (key) selectedKeys.value = [key];
  },
  { immediate: true }
);

const toggleNav = () => {
  if (isMobile.value) drawerOpen.value = !drawerOpen.value;
  else collapsed.value = !collapsed.value;
};

const handleMenuClick = ({ key }) => {
  const target = MENU_ROUTES[key];
  if (target && target !== route.name) {
    router.push({ name: target });
  }
  if (isMobile.value) drawerOpen.value = false;
};

const handleLogout = async () => {
  await loginStore.logout();
  router.push({ name: "login" });
};
</script>

<template>
  <a-layout class="main-layout">
    <!-- backdrop for the mobile drawer -->
    <div
      v-if="isMobile"
      class="nav-backdrop"
      :class="{ 'is-visible': drawerOpen }"
      @click="drawerOpen = false"
    ></div>

    <a-layout-sider
      v-model:collapsed="collapsed"
      :trigger="null"
      collapsible
      theme="dark"
      width="256"
      :collapsed-width="80"
      class="app-sider"
      :class="{ 'is-drawer': isMobile, 'is-open': drawerOpen }"
    >
      <div class="sider-inner">
        <div class="brand-block">
          <span class="brand-mark"><AciLogo :size="30" /></span>
          <transition name="fade-slide">
            <p v-if="!railMode" class="brand-title">
              CMI Portal
              <span class="brand-sub">Consumer &amp; Market Insights</span>
            </p>
          </transition>

          <button
            v-if="isMobile"
            type="button"
            class="sider-btn"
            aria-label="Close navigation"
            @click="drawerOpen = false"
          >
            <CloseOutlined />
          </button>
          <button
            v-else-if="!railMode"
            type="button"
            class="sider-btn"
            aria-label="Collapse sidebar"
            @click="collapsed = true"
          >
            <LeftOutlined />
          </button>
        </div>

        <a-menu
          v-model:selectedKeys="selectedKeys"
          v-model:openKeys="openKeys"
          theme="dark"
          mode="inline"
          class="app-menu"
          @click="handleMenuClick"
        >
          <a-menu-item v-if="can('dashboard-view')" key="dashboard">
            <template #icon><HomeOutlined /></template>
            Dashboard
          </a-menu-item>
          <a-menu-item v-if="can('business-unit-list')" key="business-units">
            <template #icon><AppstoreOutlined /></template>
            Business Unit
          </a-menu-item>
          <a-sub-menu
            v-if="can('business-list', 'brand-list', 'category-list', 'study-type-list')"
            key="settings"
            popup-class-name="app-menu-popup"
          >
            <template #icon><SettingOutlined /></template>
            <template #title>Settings</template>
            <a-menu-item v-if="can('business-list')" key="settings-business">
              Business
            </a-menu-item>
            <a-menu-item v-if="can('brand-list')" key="settings-brands">Brands</a-menu-item>
            <a-menu-item v-if="can('category-list')" key="settings-categories">
              Categories
            </a-menu-item>
            <a-menu-item v-if="can('study-type-list')" key="settings-study-types">
              Study Types
            </a-menu-item>
          </a-sub-menu>
          <a-sub-menu
            v-if="can('user-list', 'role-list', 'permission-list')"
            key="user-management"
            popup-class-name="app-menu-popup"
          >
            <template #icon><TeamOutlined /></template>
            <template #title>User Management</template>
            <a-menu-item v-if="can('user-list')" key="user-manager">
              User Manager
            </a-menu-item>
            <a-menu-item v-if="can('role-list')" key="roles">Role</a-menu-item>
            <a-menu-item v-if="can('permission-list')" key="permission">
              Permission
            </a-menu-item>
          </a-sub-menu>
        </a-menu>

        <!-- ---------- signed-in user ---------- -->
        <div class="sider-user" :class="{ 'is-rail': railMode }">
          <span class="sider-avatar" :title="railMode ? currentUser.name : null">
            {{ currentUser.initial }}
          </span>
          <template v-if="!railMode">
            <span class="sider-user-text">
              <span class="sider-user-name">{{ currentUser.name }}</span>
              <span class="sider-user-role">{{ currentUser.role }}</span>
            </span>
            <button
              type="button"
              class="sider-btn"
              aria-label="Log out"
              title="Log out"
              @click="handleLogout"
            >
              <LogoutOutlined />
            </button>
          </template>
        </div>
      </div>
    </a-layout-sider>

    <a-layout class="content-shell">
      <a-layout-header class="app-header">
        <div class="header-left">
          <button
            type="button"
            class="icon-btn"
            :aria-label="isMobile ? 'Toggle navigation' : 'Collapse sidebar'"
            :aria-expanded="isMobile ? drawerOpen : !collapsed"
            @click="toggleNav"
          >
            <component :is="(isMobile ? drawerOpen : !collapsed) ? MenuFoldOutlined : MenuUnfoldOutlined" />
          </button>
          <div class="header-titles">
            <h1 class="header-title">{{ title }}</h1>
            <p v-if="subtitle" class="header-sub">{{ subtitle }}</p>
          </div>
        </div>

        <div class="header-right">
          <span class="header-divider"></span>

          <a-dropdown placement="bottomRight" :trigger="['click']">
            <div class="user-chip">
              <a-avatar :size="34" class="user-avatar">{{ initials }}</a-avatar>
              <span class="user-name">{{ loginStore.displayName }}</span>
              <DownOutlined class="user-caret" />
            </div>
            <template #overlay>
              <a-menu class="user-menu" @click="handleLogout">
                <a-menu-item key="profile" disabled>
                  <UserOutlined class="mr-2" />Profile
                </a-menu-item>
                <a-menu-divider />
                <a-menu-item key="logout" danger>
                  <LogoutOutlined class="mr-2" />Logout
                </a-menu-item>
              </a-menu>
            </template>
          </a-dropdown>
        </div>
      </a-layout-header>

      <a-layout-content class="app-content">
        <div class="content-inner">
          <slot></slot>
        </div>
      </a-layout-content>
    </a-layout>
  </a-layout>
</template>

<style scoped lang="scss">
$brand-900: #0d47a1;
$brand-500: #2196f3;
$brand-200: #90caf9;
$brand-50: #e3f2fd;

.main-layout {
  min-height: 100vh;
  min-height: 100dvh;
  background: #f4f8fe;
}

/* ---------- sider ---------- */
.app-sider {
  position: relative;
  background: $brand-900;
  box-shadow: 4px 0 24px -14px rgba(13, 71, 161, 0.55);
  transition: all 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}

/* off-canvas drawer below the lg breakpoint */
.app-sider.is-drawer {
  position: fixed;
  inset-block: 0;
  inset-inline-start: 0;
  z-index: 60;
  width: min(280px, 84vw) !important;
  max-width: min(280px, 84vw) !important;
  min-width: min(280px, 84vw) !important;
  flex: 0 0 auto !important;
  transform: translateX(-100%);
  box-shadow: none;
  transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.3s ease;

  &.is-open {
    transform: translateX(0);
    box-shadow: 18px 0 50px -22px rgba(8, 40, 92, 0.75);
  }
}

.nav-backdrop {
  position: fixed;
  inset: 0;
  z-index: 55;
  background: rgba(8, 40, 92, 0.45);
  backdrop-filter: blur(2px);
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.28s ease, visibility 0.28s ease;

  &.is-visible {
    opacity: 1;
    visibility: visible;
  }
}

/* desktop sider stays in view while the page scrolls */
.app-sider:not(.is-drawer) {
  position: sticky;
  top: 0;
  height: 100vh;
  height: 100dvh;
}

.sider-inner {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: contain;
}

.brand-block {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
  padding: 20px 14px 18px 16px;
  overflow: hidden;
}

.brand-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.12);
}

.brand-title {
  flex: 1 1 auto;
  min-width: 0;
  margin: 0;
  font-size: 15.5px;
  font-weight: 700;
  line-height: 1.25;
  letter-spacing: -0.01em;
  color: #fff;
}

.brand-sub {
  display: block;
  margin-top: 2px;
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0;
  line-height: 1.35;
  color: rgba(227, 242, 253, 0.6);
}

/* small ghost button: collapse, close drawer, log out */
.sider-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  flex-shrink: 0;
  margin-inline-start: auto;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: rgba(227, 242, 253, 0.7);
  font-size: 13px;
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease;

  &:hover {
    background: rgba(255, 255, 255, 0.1);
    color: #fff;
  }

  &:focus-visible {
    outline: 2px solid rgba(144, 202, 249, 0.7);
    outline-offset: 1px;
  }
}

/* ---------- menu ---------- */
.app-menu {
  flex: 1 1 auto;
  min-height: 0;
  padding: 6px 12px 16px;
  overflow-y: auto;
  background: transparent !important;
  border-inline-end: none !important;

  /* every row: items and submenu titles share one shape */
  :deep(.ant-menu-item),
  :deep(.ant-menu-submenu-title) {
    display: flex;
    align-items: center;
    width: 100% !important;
    height: 44px !important;
    margin: 0 0 4px !important;
    border: 1px solid transparent;
    border-radius: 10px !important;
    outline: none !important;
    font-size: 14.5px;
    font-weight: 500;
    line-height: 42px !important;
    color: rgba(227, 242, 253, 0.82) !important;
    transition: background 0.2s ease, color 0.2s ease, border-color 0.2s ease;
  }

  :deep(.ant-menu-item .anticon),
  :deep(.ant-menu-submenu-title .anticon) {
    font-size: 16px !important;
  }

  :deep(.ant-menu-item:hover),
  :deep(.ant-menu-submenu-title:hover) {
    background: rgba(255, 255, 255, 0.06) !important;
    color: #fff !important;
  }

  :deep(.ant-menu-item:focus-visible),
  :deep(.ant-menu-submenu-title:focus-visible) {
    border-color: rgba(144, 202, 249, 0.8);
  }

  /* active page: soft lift, bold white label */
  :deep(.ant-menu-item-selected),
  :deep(.ant-menu-item-selected:hover) {
    background: rgba(255, 255, 255, 0.13) !important;
    color: #fff !important;
    font-weight: 700;
    box-shadow: 0 6px 16px -10px rgba(3, 20, 50, 0.8);
  }

  /* open submenu: outlined title */
  :deep(.ant-menu-submenu-open > .ant-menu-submenu-title) {
    border-color: rgba(144, 202, 249, 0.75);
    color: #fff !important;
    font-weight: 700;
  }

  :deep(.ant-menu-submenu-selected > .ant-menu-submenu-title) {
    color: #fff !important;
    font-weight: 700;
  }

  :deep(.ant-menu-submenu-arrow) {
    inset-inline-end: 16px;
    color: rgba(227, 242, 253, 0.75) !important;
  }

  /* sub-items: bulleted, no panel behind them */
  :deep(.ant-menu-sub.ant-menu-inline) {
    padding: 6px 0 4px;
    background: transparent !important;
    box-shadow: none !important;
  }

  :deep(.ant-menu-sub .ant-menu-item) {
    position: relative;
    height: 40px !important;
    padding-inline: 58px 12px !important;
    font-size: 14px;
    font-weight: 600;
    line-height: 38px !important;
    color: rgba(227, 242, 253, 0.72) !important;

    &::before {
      content: "";
      position: absolute;
      inset-inline-start: 42px;
      top: 50%;
      width: 5px;
      height: 5px;
      border-radius: 50%;
      background: currentColor;
      opacity: 0.7;
      transform: translateY(-50%);
    }
  }

  :deep(.ant-menu-sub .ant-menu-item-selected) {
    color: #fff !important;
    box-shadow: none;

    &::before {
      opacity: 1;
    }
  }
}

/* expanded: one left inset for every top-level row (ant indents per level) */
.app-menu:not(.ant-menu-inline-collapsed) {
  :deep(.ant-menu-item),
  :deep(.ant-menu-submenu-title) {
    padding-inline: 16px 40px !important;
  }

  :deep(.ant-menu-sub .ant-menu-item) {
    padding-inline: 58px 12px !important;
  }

  :deep(.ant-menu-item .ant-menu-title-content),
  :deep(.ant-menu-submenu-title .ant-menu-title-content) {
    margin-inline-start: 12px !important;
  }

  :deep(.ant-menu-sub .ant-menu-title-content) {
    margin-inline-start: 0 !important;
  }
}

/* icon rail: rows centre their icon */
.app-menu.ant-menu-inline-collapsed {
  padding-inline: 12px;

  :deep(.ant-menu-item),
  :deep(.ant-menu-submenu-title) {
    justify-content: center;
    padding-inline: 0 !important;
  }

  /* ant only fades the label, which still pushes the icon off-centre */
  :deep(.ant-menu-title-content),
  :deep(.ant-menu-submenu-arrow) {
    display: none !important;
  }

  :deep(.ant-menu-item .anticon),
  :deep(.ant-menu-submenu-title .anticon) {
    margin: 0 !important;
    font-size: 18px !important;
    line-height: 1 !important;
  }

  /* the submenu holding the active page gets the active tint too */
  :deep(.ant-menu-submenu-selected > .ant-menu-submenu-title) {
    background: rgba(255, 255, 255, 0.13) !important;
  }
}

/* ---------- signed-in user ---------- */
.sider-user {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
  padding: 14px 14px 16px 16px;
  padding-bottom: calc(16px + env(safe-area-inset-bottom, 0px));
  border-top: 1px solid rgba(144, 202, 249, 0.16);

  &.is-rail {
    justify-content: center;
    padding-inline: 0;
  }
}

.sider-avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  flex-shrink: 0;
  border-radius: 50%;
  background: $brand-500;
  color: #fff;
  font-size: 15px;
  font-weight: 700;
  box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.12);
}

.sider-user-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.3;
}

.sider-user-name {
  font-size: 14px;
  font-weight: 700;
  color: #fff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sider-user-role {
  font-size: 12px;
  color: rgba(227, 242, 253, 0.6);
}

/* ---------- header ---------- */
.content-shell {
  min-width: 0;
  background: #f4f8fe;
}

.app-header {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  height: 68px !important;
  padding: 0 clamp(12px, 2.5vw, 20px) !important;
  line-height: normal !important;
  background: rgba(255, 255, 255, 0.9) !important;
  backdrop-filter: blur(10px);
  border-bottom: 1px solid $brand-50;
  box-shadow: 0 6px 20px -18px rgba(13, 71, 161, 0.55);
}

.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  flex: 1 1 auto;
}

.header-titles {
  min-width: 0;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 0 0 auto;
}

.icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  flex-shrink: 0;
  border: none;
  border-radius: 10px;
  background: transparent;
  color: rgba(13, 71, 161, 0.75);
  font-size: 17px;
  cursor: pointer;
  transition: background 0.22s ease, color 0.22s ease, transform 0.22s ease;

  &:hover {
    background: $brand-50;
    color: $brand-900;
  }

  &:active {
    transform: scale(0.94);
  }
}

.header-title {
  margin: 0;
  font-size: clamp(14.5px, 2.4vw, 16.5px);
  font-weight: 700;
  color: #0d2f5e;
  letter-spacing: -0.01em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.header-sub {
  margin: 1px 0 0;
  font-size: 12px;
  color: #6b87a6;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.header-divider {
  width: 1px;
  height: 24px;
  flex-shrink: 0;
  background: $brand-50;
}

.user-chip {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 5px 10px 5px 6px;
  border-radius: 999px;
  border: 1px solid transparent;
  cursor: pointer;
  user-select: none;
  transition: background 0.22s ease, border-color 0.22s ease;

  &:hover {
    background: $brand-50;
    border-color: rgba(144, 202, 249, 0.7);
  }
}

.user-avatar {
  background: $brand-900 !important;
  color: #fff !important;
  font-size: 12.5px;
  font-weight: 700;
  flex-shrink: 0;
  box-shadow: 0 6px 14px -8px rgba(13, 71, 161, 0.9);
}

.user-name {
  max-width: 160px;
  font-size: 13.5px;
  font-weight: 600;
  color: #0d2f5e;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.user-caret {
  font-size: 10px;
  color: rgba(13, 71, 161, 0.45);
}

/* ---------- content ---------- */
.app-content {
  position: relative;
  min-width: 0;
  overflow-x: hidden;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  background: #f4f8fe;
}

.content-inner {
  max-width: 100%;
  padding: clamp(14px, 2.6vw, 24px);
  padding-bottom: calc(clamp(14px, 2.6vw, 24px) + env(safe-area-inset-bottom, 0px));
  animation: content-in 0.4s cubic-bezier(0.22, 1, 0.36, 1);
}

@keyframes content-in {
  from {
    opacity: 0;
    transform: translateY(8px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* ---------- transitions ---------- */
.fade-slide-enter-active,
.fade-slide-leave-active {
  transition: opacity 0.22s ease, transform 0.22s ease;
}

.fade-slide-enter-from,
.fade-slide-leave-to {
  opacity: 0;
  transform: translateX(-8px);
}

/* ---------- breakpoints ---------- */
@media (max-width: 767.98px) {
  .app-header {
    height: 60px !important;
  }

  .brand-block {
    height: 60px;
    padding: 0 14px;
  }

  .header-divider {
    display: none;
  }

  .user-name {
    display: none;
  }

  .user-chip {
    padding: 4px 8px 4px 4px;
  }
}

@media (max-width: 479.98px) {
  .header-left {
    gap: 8px;
  }

  .header-sub {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {

  .app-sider,
  .app-sider.is-drawer,
  .nav-backdrop,
  .content-inner {
    transition-duration: 0.01ms;
    animation: none;
  }
}
</style>

<style lang="scss">
/* dropdown overlay renders outside the component scope */
.user-menu {
  min-width: 168px;
  border-radius: 12px !important;
  padding: 6px !important;
  box-shadow: 0 18px 40px -18px rgba(13, 71, 161, 0.45) !important;

  .ant-dropdown-menu-item {
    border-radius: 8px;
    font-size: 13.5px;
  }
}

/* submenu flyout in icon-rail mode, matching the sidebar */
.app-menu-popup {
  .ant-menu-sub {
    min-width: 190px;
    padding: 6px !important;
    border-radius: 12px !important;
    background: #0d47a1 !important;
    box-shadow: 0 18px 40px -16px rgba(8, 40, 92, 0.7) !important;
  }

  .ant-menu-item {
    width: 100% !important;
    height: 38px !important;
    margin: 2px 0 !important;
    border-radius: 8px !important;
    font-size: 13.5px;
    line-height: 38px !important;
    color: rgba(227, 242, 253, 0.8) !important;

    &:hover {
      background: rgba(255, 255, 255, 0.08) !important;
      color: #fff !important;
    }
  }

  .ant-menu-item-selected {
    background: #2196f3 !important;
    color: #fff !important;
    font-weight: 600;
  }
}

/* stop the page behind the mobile drawer from scrolling */
body.nav-drawer-open {
  overflow: hidden;
}
</style>
