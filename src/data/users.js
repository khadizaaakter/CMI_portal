/**
 * Mock portal-user and role source for the User Manager and Role pages.
 * Swap the exported getters/mutators for API calls when the backend is ready —
 * the shape returned here is what the views expect.
 */

import { reactive } from "vue";

import { useLoginStore } from "@/stores/login";

/* ---------- roles ---------- */

/** Access value meaning "every business", including ones added later. */
export const ALL_BUSINESSES = "*";

/* ---------- permissions ---------- */

/* what a role may do, grouped for the Permission screen */
export const PERMISSIONS = [
  { key: "study.view", group: "Studies", label: "View studies & reports" },
  { key: "study.add", group: "Studies", label: "Add studies" },
  { key: "study.edit", group: "Studies", label: "Edit studies" },
  { key: "settings.manage", group: "Settings", label: "Manage business, brands & categories" },
  { key: "users.manage", group: "User Management", label: "Manage users" },
  { key: "roles.manage", group: "User Management", label: "Manage roles & permissions" },
];

const ALL_PERMISSIONS = PERMISSIONS.map((p) => p.key);

/* access: business slugs this role can open, or [ALL_BUSINESSES]
   permissions: PERMISSIONS keys; full-access roles always hold every one */
const ROLES = reactive([
  { id: 1, name: "admin", access: [ALL_BUSINESSES], permissions: ALL_PERMISSIONS },
  {
    id: 2,
    name: "CMI",
    access: ["hygiene", "paints"],
    permissions: ["study.view", "study.add"],
  },
  { id: 3, name: "user", access: ["hygiene"], permissions: ["study.view"] },
]);

export const getRoles = () => ROLES;

const findRole = (name) => ROLES.find((r) => r.name === name) || null;

export const hasFullAccess = (role) =>
  !!findRole(role)?.access.includes(ALL_BUSINESSES);

/* "All" wins over any individual business picked alongside it */
const normalizeAccess = (access) =>
  access.includes(ALL_BUSINESSES) ? [ALL_BUSINESSES] : [...access];

/** Number of users currently holding this role. */
export const roleUserCount = (name) =>
  USERS.filter((u) => u.role === name).length;

/** True when another role already uses this name. */
const roleNameTaken = (name, exceptId = null) =>
  ROLES.some(
    (r) =>
      r.name.toLowerCase() === name.trim().toLowerCase() &&
      String(r.id) !== String(exceptId)
  );

/** Adds a role. Returns null on a duplicate name. */
export const addRole = ({ name, access = [] }) => {
  if (roleNameTaken(name)) return null;

  const nextId = ROLES.reduce((max, r) => Math.max(max, r.id), 0) + 1;
  const role = {
    id: nextId,
    name: name.trim(),
    access: normalizeAccess(access),
    permissions: ["study.view"],
  };

  ROLES.push(role);
  return role;
};

/**
 * Applies edited fields to a role in place; users holding it follow a rename.
 * Returns null when the id is unknown or the name belongs to another role.
 */
export const updateRole = (id, { name, access }) => {
  const role = ROLES.find((r) => String(r.id) === String(id));
  if (!role) return null;
  if (name && roleNameTaken(name, id)) return null;

  const oldName = role.name;
  if (name) role.name = name.trim();
  if (access) role.access = normalizeAccess(access);

  USERS.forEach((u) => {
    if (u.role === oldName) u.role = role.name;
    if (hasFullAccess(role.name) && u.role === role.name) u.access = [];
  });

  return role;
};

/** Permission keys a role holds; full-access roles hold every one. */
export const rolePermissions = (role) =>
  role.access.includes(ALL_BUSINESSES) ? ALL_PERMISSIONS : role.permissions || [];

/**
 * Replaces the permissions of several roles at once: { roleId: [keys] }.
 * Full-access roles are skipped so nobody can lock the admin out.
 */
export const saveRolePermissions = (byRoleId) => {
  ROLES.forEach((role) => {
    const keys = byRoleId[role.id];
    if (!keys || role.access.includes(ALL_BUSINESSES)) return;
    role.permissions = ALL_PERMISSIONS.filter((k) => keys.includes(k));
  });
};

/** Removes a role. Returns false when the id is unknown or users still hold it. */
export const removeRole = (id) => {
  const index = ROLES.findIndex((r) => String(r.id) === String(id));
  if (index === -1 || roleUserCount(ROLES[index].name)) return false;

  ROLES.splice(index, 1);
  return true;
};

/* ---------- users ---------- */

/* access: array of business slugs; ignored for full-access roles */
const USERS = reactive([
  {
    id: 1,
    name: "ACI CB Admin",
    userId: "admin123",
    password: "admin123",
    role: "admin",
    access: [],
  },
  {
    id: 2,
    name: "ACI CB CMI",
    userId: "Hygiene1",
    password: "Rahul123",
    role: "CMI",
    access: ["hygiene", "paints"],
  },
  {
    id: 3,
    name: "ACI CB Hygiene",
    userId: "userHygiene",
    password: "userHygiene",
    role: "user",
    access: ["hygiene"],
  },
]);

/** Every portal user, newest first. */
export const getUsers = () => [...USERS].reverse();

export const getUser = (id) =>
  USERS.find((u) => String(u.id) === String(id)) || null;

/** True when another user already holds this login id. */
const userIdTaken = (userId, exceptId = null) =>
  USERS.some(
    (u) =>
      u.userId.toLowerCase() === userId.trim().toLowerCase() &&
      String(u.id) !== String(exceptId)
  );

/**
 * Adds a portal user.
 * Swap for a POST once the backend is ready; returns null on a duplicate User ID.
 */
export const addUser = ({ name, userId, password, role, access = [] }) => {
  if (userIdTaken(userId)) return null;

  const nextId = USERS.reduce((max, u) => Math.max(max, u.id), 0) + 1;
  const user = {
    id: nextId,
    name: name.trim(),
    userId: userId.trim(),
    password,
    role,
    access: hasFullAccess(role) ? [] : [...access],
  };

  USERS.push(user);
  return user;
};

/**
 * Applies edited fields to a user in place.
 * Returns null when the id is unknown or the User ID belongs to someone else.
 */
export const updateUser = (id, patch) => {
  const user = getUser(id);
  if (!user) return null;
  if (patch.userId && userIdTaken(patch.userId, id)) return null;

  Object.assign(user, patch, {
    name: (patch.name ?? user.name).trim(),
    userId: (patch.userId ?? user.userId).trim(),
    access: hasFullAccess(patch.role ?? user.role)
      ? []
      : [...(patch.access ?? user.access)],
  });

  return user;
};

/* ---------- signed-in user ---------- */

/** The signed-in portal user, or null. */
export const getCurrentUser = () => {
  const { userId } = useLoginStore();
  return userId
    ? USERS.find((u) => u.userId.toLowerCase() === userId.toLowerCase()) || null
    : null;
};

/* Login is not wired yet: with nobody signed in, can() allows everything so
   the design stays browsable. Tighten once real auth lands. */
/** True when the signed-in user's role grants this permission key. */
export const can = (permission) => {
  const user = getCurrentUser();
  if (!user) return true;

  const role = findRole(user.role);
  return !!role && rolePermissions(role).includes(permission);
};

/** Business slugs the signed-in user may open, or [ALL_BUSINESSES]. */
export const getUserAccess = () => {
  const user = getCurrentUser();
  if (!user || hasFullAccess(user.role)) return [ALL_BUSINESSES];
  return user.access;
};

/** Removes a user. Returns false when the id is unknown. */
export const removeUser = (id) => {
  const index = USERS.findIndex((u) => String(u.id) === String(id));
  if (index === -1) return false;

  USERS.splice(index, 1);
  return true;
};
