import { createRouter, createWebHistory } from "vue-router";

import { useLoginStore } from "@/stores/login";
import Login from "@/views/Login.vue";
import Home from "@/views/Home.vue";
import BusinessDetail from "@/views/BusinessDetail.vue";
import BusinessUnits from "@/views/BusinessUnits.vue";
import UserManager from "@/views/UserManager.vue";
import RoleManager from "@/views/RoleManager.vue";
import StudyDetail from "@/views/StudyDetail.vue";
import EditReport from "@/views/EditReport.vue";
import UploadNew from "@/views/UploadNew.vue";
import Settings from "@/views/Settings.vue";
import Permission from "@/views/Permission.vue";
import Chatbot from "@/views/Chatbot.vue";
import NoAccess from "@/views/NoAccess.vue";

/* meta.permission: the permission a signed-in user needs to open the page */
const routes = [
  {
    path: "/",
    name: "login",
    component: Login,
  },

  {
    path: "/home",
    name: "home",
    component: Home,
    meta: { permission: "dashboard-view" },
  },
  {
    path: "/business-units",
    name: "business-units",
    component: BusinessUnits,
    meta: { permission: "business-unit-list" },
  },
  {
    path: "/upload",
    name: "upload-new",
    component: UploadNew,
    meta: { permission: "study-create" },
  },
  {
    path: "/user-manager",
    name: "user-manager",
    component: UserManager,
    meta: { permission: "user-list" },
  },
  {
    path: "/roles",
    name: "roles",
    component: RoleManager,
    meta: { permission: "role-list" },
  },
  {
    path: "/permission",
    name: "permission",
    component: Permission,
    meta: { permission: "permission-list" },
  },
  /* one Settings screen; meta.section picks business / study types / brands / categories */
  {
    path: "/settings/business",
    name: "settings-business",
    component: Settings,
    meta: { section: "business", permission: "business-list" },
  },
  {
    path: "/settings/study-types",
    name: "settings-study-types",
    component: Settings,
    meta: { section: "study-types", permission: "study-type-list" },
  },
  {
    path: "/settings/brands",
    name: "settings-brands",
    component: Settings,
    meta: { section: "brands", permission: "brand-list" },
  },
  {
    path: "/settings/categories",
    name: "settings-categories",
    component: Settings,
    meta: { section: "categories", permission: "category-list" },
  },
  {
    path: "/business/:businessId",
    name: "business-detail",
    component: BusinessDetail,
    meta: { permission: "study-list" },
  },
  /* same form as /upload, but opened from a business — that business is fixed */
  {
    path: "/business/:businessId/upload",
    name: "upload-study",
    component: UploadNew,
    meta: { permission: "study-create" },
  },
  {
    path: "/business/:businessId/study/:id",
    name: "study-detail",
    component: StudyDetail,
    meta: { permission: "study-list" },
  },
  {
    path: "/business/:businessId/report/:id/edit",
    name: "edit-report",
    component: EditReport,
    meta: { permission: "study-edit" },
  },
  /* one screen, chat or admin; meta.chatbot hides the floating chat button */
  {
    path: "/chatbot",
    name: "chatbot",
    component: Chatbot,
    meta: { chatbot: true, permission: "chatbot-view" },
  },
  {
    path: "/chatbot/admin",
    name: "chatbot-admin",
    component: Chatbot,
    meta: { chatbot: true, permission: "chatbot-admin" },
  },
  /* signed in, but the role opens no page at all */
  {
    path: "/no-access",
    name: "no-access",
    component: NoAccess,
  },

  {
    path: "/:catchAll(.*)",
    redirect: "/",
  },
];

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
});

/* where a user lands, in sidebar order: the first page their role opens */
const LANDING_ROUTES = [
  "home",
  "business-units",
  "chatbot",
  "settings-business",
  "settings-brands",
  "settings-categories",
  "settings-study-types",
  "user-manager",
  "roles",
  "permission",
];

export const landingRoute = () => {
  const loginStore = useLoginStore();
  const name = LANDING_ROUTES.find((n) =>
    loginStore.can(router.resolve({ name: n }).meta.permission)
  );
  return { name: name || "no-access" };
};

/* permissions are reloaded once per page load, so role changes apply
   without signing out */
let permissionsRefreshed = false;

router.beforeEach(async (to) => {
  const loginStore = useLoginStore();

  /* every page except the login screen needs a signed-in user */
  if (to.name !== "login" && !loginStore.isLoggedIn) {
    return { name: "login" };
  }

  if (!loginStore.isLoggedIn) return;

  if (!permissionsRefreshed) {
    permissionsRefreshed = true;
    await loginStore.fetchUser();
    /* a 401 during the refresh signs the user out */
    if (!loginStore.isLoggedIn) return to.name === "login" || { name: "login" };
  }

  if (to.name === "login") return landingRoute();

  const needed = to.meta.permission;
  if (needed && !loginStore.can(needed)) return landingRoute();

  /* a business outside the user's Access Limit can't be opened by URL either */
  const { businessId } = to.params;
  if (businessId && !loginStore.canAccessBusiness(businessId)) return landingRoute();
});

export default router;
