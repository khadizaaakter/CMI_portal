import { defineStore } from "pinia";

import * as cmi from "@/api/cmi";

export const useLoginStore = defineStore("loginStore", {
  state: () => ({
    token: "",
    user: null,
    userId: "",
    /* permission names of the signed-in user, e.g. ["study-list", "user-edit"] */
    permissions: [],
    isLoggedIn: false,
  }),

  getters: {
    displayName: (state) => state.user?.name || state.userId || "User",

    /* roles arrive as ["Admin"], [{ name: "Admin" }] or "Admin" */
    roleName: (state) => {
      const roles = [].concat(state.user?.roles ?? state.user?.role ?? []);
      const first = roles[0];
      return (typeof first === "string" ? first : first?.name) || "";
    },

    /** can("study-edit") — true when the user holds any of the given permissions. */
    can: (state) => (...names) => names.some((n) => state.permissions.includes(n)),

    /* Access Limit: every business, or only the ones linked to the user */
    allBusinessAccess: (state) => {
      const v = state.user?.all_business_access;
      return v === true || v === 1 || v === "1" || v === "true";
    },

    /** canAccessBusiness(id) — the business is inside the user's Access Limit. */
    canAccessBusiness() {
      const ids = (this.user?.businesses ?? []).map((b) => String(b.id ?? b));
      return (id) => this.allBusinessAccess || ids.includes(String(id));
    },
  },

  actions: {
    async login(email, password) {
      const { token, user, permissions, message } = await cmi.login(email, password);
      if (!token) throw new Error(message || "Login failed");

      this.token = token;
      this.user = user;
      this.permissions = permissions;
      this.userId = user?.email || email;
      this.isLoggedIn = true;

      if (!user || !permissions.length) await this.fetchUser();
      return { message };
    },

    /* reloads the user and their permissions, so role changes apply without re-login */
    async fetchUser() {
      try {
        const { user, permissions } = await cmi.loggedUser();
        if (user) this.user = user;
        this.permissions = permissions;
      } catch {
        /* a 401 here is handled by the API client */
      }
    },

    async logout() {
      try {
        if (this.token) await cmi.logout();
      } catch {
        /* the token may already be invalid; sign out locally regardless */
      }
      this.clearSession();
    },

    clearSession() {
      this.token = "";
      this.user = null;
      this.userId = "";
      this.permissions = [];
      this.isLoggedIn = false;
    },
  },

  persist: true,
});
