/**
 * Permission checks for templates and scripts.
 *
 * Names come from the backend (`<module>-<action>`, e.g. "study-edit") and
 * are whatever the signed-in user's role grants; see stores/login.js.
 *
 *   can("user-create")               // holds this permission
 *   can("user-edit", "user-delete")  // holds any of them
 */

import { useLoginStore } from "@/stores/login";

export const can = (...names) => useLoginStore().can(...names);

/**
 * Keeps only the businesses inside the user's Access Limit.
 * getId reads a row's business id (units have `id`, dropdown options `value`).
 */
export const accessibleBusinesses = (list, getId = (b) => b.id) => {
  const { canAccessBusiness } = useLoginStore();
  return list.filter((b) => canAccessBusiness(getId(b)));
};
