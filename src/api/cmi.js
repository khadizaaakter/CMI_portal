/**
 * CMI API endpoints (see api_collection_file/CMI_Study_API.postman_collection.json).
 *
 * Every response is normalised here into the camelCase shapes the views use,
 * so a change in the backend's field names only needs fixing in this file.
 */

import api from "@/utilities/api";

/* ---------- response helpers ---------- */

/* drop empty filters so the backend treats them as "all" */
const clean = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(
      ([, v]) => v !== undefined && v !== null && v !== ""
    )
  );

/**
 * List bodies come as a bare array, { data: [] }, or a Laravel paginator
 * ({ data: { data: [], total } } / { data: [], meta: { total } }).
 */
const toPage = (body) => {
  const d = body?.data ?? body;
  if (Array.isArray(d)) {
    return { items: d, total: body?.meta?.total ?? body?.total ?? d.length };
  }
  if (d && Array.isArray(d.data)) {
    return { items: d.data, total: d.total ?? d.meta?.total ?? d.data.length };
  }
  /* wrapped lists, e.g. { data: { study: {...}, attachments: [...] } } */
  const nested = d && typeof d === "object" && Object.values(d).find(Array.isArray);
  if (nested) return { items: nested, total: d.total ?? nested.length };
  return { items: [], total: 0 };
};

const toList = (body) => toPage(body).items;

const toItem = (body) => body?.data ?? body;

const page = (body, normalize) => {
  const { items, total } = toPage(body);
  return { items: items.map(normalize), total };
};

/* ids may arrive as 1 or "1"; one type keeps selects matching their options */
const toId = (v) =>
  v === null || v === undefined || v === "" ? null : isNaN(v) ? v : Number(v);

/* dropdown rows: { id, <x>_name } or { value, label } */
const toOption = (nameKey) => (o) => ({
  value: toId(o.id ?? o.value),
  label: o[nameKey] ?? o.name ?? o.label ?? o.text ?? "",
});

/* ---------- normalisers ---------- */

export const fileType = (name = "") => {
  const ext = name.split(".").pop().toLowerCase();
  if (ext === "pdf") return "pdf";
  if (["xls", "xlsx", "csv"].includes(ext)) return "excel";
  if (["doc", "docx"].includes(ext)) return "word";
  if (["ppt", "pptx"].includes(ext)) return "ppt";
  return "other";
};

const normalizeBusiness = (b) => ({
  id: b.id,
  name: b.business_name ?? b.name ?? "",
  /* Active / Inactive; treated as Active when the API leaves it out */
  active: b.status == null ? true : toBool(b.status),
  studyCount: b.studies_count != null ? Number(b.studies_count) : null,
  brandCount: b.brands_count ?? null,
  lastCompletion: b.last_completion_date ?? null,
});

const normalizeStudyType = (t) => ({
  id: t.id,
  name: t.study_type_name ?? t.name ?? "",
  active: t.status == null ? true : toBool(t.status),
});

const normalizeBrand = (b) => ({
  id: b.id,
  name: b.brand_name ?? b.name ?? "",
  /* numeric, so it matches the dropdown option values (SQL Server sends "1") */
  businessId: toId(b.business_id ?? b.business?.id),
  business: b.business?.business_name ?? b.business_name ?? "",
  active: b.status == null ? true : toBool(b.status),
  categoryCount: b.categories_count ?? null,
});

const normalizeCategory = (c) => ({
  id: c.id,
  name: c.category_name ?? c.name ?? "",
  /* the API may only nest the business under the category's brand */
  businessId: toId(
    c.business_id ?? c.business?.id ?? c.brand?.business_id ?? c.brand?.business?.id
  ),
  brandId: toId(c.brand_id ?? c.brand?.id),
  active: c.status == null ? true : toBool(c.status),
  business:
    c.business?.business_name ??
    c.business_name ??
    c.brand?.business?.business_name ??
    c.brand?.business_name ??
    "",
  brand: c.brand?.brand_name ?? c.brand_name ?? "",
});

const normalizeAttachment = (a) => {
  const name = a.original_name ?? a.file_name ?? a.name ?? a.file ?? "file";
  return {
    id: a.id,
    name,
    date: a.uploaded_date ?? a.created_at ?? a.uploaded_at ?? a.date ?? null,
    type: fileType(name),
  };
};

/* file types the backend accepts for every attachment slot */
export const ALLOWED_EXTENSIONS = [
  "pdf", "doc", "docx", "xls", "xlsx", "csv",
  "ppt", "pptx", "jpg", "jpeg", "png", "zip",
];

export const ACCEPT = ALLOWED_EXTENSIONS.map((e) => `.${e}`).join(",");

export const isAllowedFile = (name = "") =>
  ALLOWED_EXTENSIONS.includes(name.split(".").pop().toLowerCase());

/* document slots: API type -> upload field + the keys it may arrive under */
export const ATTACHMENT_TYPES = {
  brief: {
    label: "Study Brief",
    field: "study_brief",
    keys: [
      "study_brief_attachments",
      "brief_attachments",
      "brief",
      "study_brief",
      "study_briefs",
      "briefs",
    ],
  },
  proposal: {
    label: "Study Proposal",
    field: "study_proposal",
    keys: [
      "study_proposal_attachments",
      "proposal_attachments",
      "proposal",
      "study_proposal",
      "study_proposals",
      "proposals",
    ],
  },
  reports: {
    label: "Final Report",
    field: "study_reports",
    keys: [
      "study_reports_attachments",
      "reports_attachments",
      "report_attachments",
      "reports",
      "study_reports",
      "study_report",
      "report",
    ],
  },
};

const attachmentsOf = (s, type) => {
  const { keys } = ATTACHMENT_TYPES[type];
  for (const key of keys) {
    const list = s.attachments?.[key] ?? s[key];
    if (Array.isArray(list)) return list.map(normalizeAttachment);
  }
  return null;
};

const attachmentCount = (s, type, files) => {
  const { keys } = ATTACHMENT_TYPES[type];
  for (const key of keys) {
    const n = s[`${key}_count`] ?? s.attachment_counts?.[key] ?? s.counts?.[key];
    if (n !== undefined && n !== null) return Number(n);
  }
  return files ? files.length : 0;
};

const normalizeStudy = (s) => {
  const files = {};
  const counts = {};
  for (const type of Object.keys(ATTACHMENT_TYPES)) {
    files[type] = attachmentsOf(s, type) || [];
    counts[type] = attachmentCount(s, type, files[type]);
  }

  return {
    id: s.id,
    businessId: toId(s.business_id ?? s.business?.id),
    business: s.business?.business_name ?? s.business_name ?? "",
    topic: s.study_topic ?? s.topic ?? "",
    studyTypeId: toId(s.study_type_id ?? s.study_type?.id),
    studyType: s.study_type?.study_type_name ?? s.study_type_name ?? "",
    brandId: toId(s.brand_id ?? s.brand?.id),
    brand: s.brand?.brand_name ?? s.brand_name ?? "",
    categoryId: toId(s.category_id ?? s.category?.id),
    category: s.category?.category_name ?? s.category_name ?? "",
    completionDate: s.completion_date ?? null,
    createdAt: s.created_at ?? null,
    updatedAt: s.updated_at ?? null,
    files,
    counts,
  };
};

/* ---------- auth ---------- */

/* permission names of a user, from whichever of these the body carries:
   a name list, all_permissions / permissions, or each role's permissions */
const permissionNames = (user, list) => {
  const sources = [
    list,
    user?.all_permissions,
    user?.permissions,
    ...[].concat(user?.roles ?? []).map((r) => r?.permissions),
  ];
  const names = sources
    .filter(Array.isArray)
    .flat()
    .map((p) => (typeof p === "string" ? p : p?.name))
    .filter(Boolean);
  return [...new Set(names)];
};

/** POST /login → { token, user, permissions: [names] } */
export const login = async (email, password) => {
  const { data } = await api.post("/login", { email, password });
  const user = data.user ?? data.data?.user ?? null;
  return {
    token: data.token ?? data.data?.token,
    user,
    permissions: permissionNames(user),
    message: data.message,
  };
};

/** GET /loggeduser → { user, permissions: [names] } */
export const loggedUser = async () => {
  const { data } = await api.get("/loggeduser");
  const user = data.user ?? data.data?.user ?? data.data ?? null;
  return {
    user,
    permissions: permissionNames(
      user,
      data["Permissions List"] ?? data.permissions_list ?? data.data?.["Permissions List"]
    ),
  };
};

export const logout = () => api.post("/logout");

/* ---------- business units ---------- */

/** Business Unit cards, each with studyCount + lastCompletion. */
export const getBusinessUnits = async () =>
  toList((await api.get("/business_units")).data).map(normalizeBusiness);

/** Dashboard cards, counted by the API within the user's Access Limit. */
export const dashboardSummary = async () => {
  const d = toItem((await api.get("/dashboard/summary")).data) ?? {};
  return {
    businessUnits: Number(d.business_units ?? 0),
    brands: Number(d.brands ?? 0),
    categories: Number(d.categories ?? 0),
    studies: Number(d.studies ?? 0),
    lastCompletion: d.last_completion_date ?? null,
    studyTypes: Number(d.study_types ?? 0),
  };
};

/**
 * Rows behind the dashboard cards + chart series, within the user's Access Limit.
 * → { units, studies, brands, types }
 */
export const dashboardDetails = async () => {
  const d = toItem((await api.get("/dashboard/details")).data) ?? {};
  return {
    units: (d.units ?? []).map((u) => ({
      id: toId(u.id),
      name: u.business_name ?? "",
      brands: Number(u.brands_count ?? 0),
      categories: Number(u.categories_count ?? 0),
      studies: Number(u.studies_count ?? 0),
      lastCompletion: u.last_completion_date ?? null,
    })),
    studies: (d.studies ?? []).map((s) => ({
      id: toId(s.id),
      businessId: toId(s.business_id),
      brandId: toId(s.brand_id),
      categoryId: toId(s.category_id),
      studyTypeId: toId(s.study_type_id),
      topic: s.study_topic ?? "",
      business: s.business_name ?? "",
      brand: s.brand_name ?? "",
      category: s.category_name ?? "",
      studyType: s.study_type_name ?? "",
      completionDate: s.completion_date ?? null,
    })),
    brands: (d.brands ?? []).map((b) => ({
      id: toId(b.id),
      name: b.brand_name ?? "",
      business: b.business_name ?? "",
      active: b.status == null ? true : toBool(b.status),
      categories: Number(b.categories_count ?? 0),
      studies: Number(b.studies_count ?? 0),
      lastCompletion: b.last_completion_date ?? null,
    })),
    types: (d.types ?? []).map((t) => ({
      id: toId(t.id),
      name: t.study_type_name ?? "",
      studies: Number(t.studies_count ?? 0),
      lastCompletion: t.last_completion_date ?? null,
    })),
  };
};

/* ---------- dropdowns ---------- */

export const businessDropdown = async () =>
  toList((await api.get("/businesses/dropdown")).data).map(
    toOption("business_name")
  );

export const studyTypeDropdown = async () =>
  toList((await api.get("/study_types/dropdown")).data).map(
    toOption("study_type_name")
  );

export const brandDropdown = async (businessId) =>
  businessId
    ? toList(
        (await api.get("/brands/dropdown", { params: { business_id: businessId } }))
          .data
      ).map(toOption("brand_name"))
    : [];

export const categoryDropdown = async (brandId) =>
  brandId
    ? toList(
        (await api.get("/categories/dropdown", { params: { brand_id: brandId } }))
          .data
      ).map(toOption("category_name"))
    : [];

/* ---------- settings: business / study types / brands / categories ---------- */

/**
 * CRUD helpers for one settings resource.
 * list(params) → { items, total }; create/update take the API payload.
 */
const resource = (path, normalize) => ({
  list: async (params) =>
    page((await api.get(path, { params: clean(params) })).data, normalize),
  show: async (id) => normalize(toItem((await api.get(`${path}/${id}`)).data)),
  create: async (payload) => toItem((await api.post(path, payload)).data),
  update: async (id, payload) =>
    toItem((await api.put(`${path}/${id}`, payload)).data),
  remove: (id) => api.delete(`${path}/${id}`),
});

export const businesses = resource("/businesses", normalizeBusiness);
export const studyTypes = resource("/study_types", normalizeStudyType);
export const brands = resource("/brands", normalizeBrand);
export const categories = resource("/categories", normalizeCategory);

/* ---------- user management (see CMI_User_Management_API collection) ---------- */

const toBool = (v) => v === true || v === 1 || v === "1" || v === "true";

const normalizeNamed = (x) => ({ id: toId(x.id), name: x.name ?? "" });

const normalizeUser = (u) => {
  const roles = [].concat(u.roles ?? u.role ?? []).filter(Boolean).map((r) =>
    typeof r === "string" ? { id: null, name: r } : normalizeNamed(r)
  );
  return {
    id: toId(u.id),
    name: u.name ?? "",
    username: u.username ?? "",
    email: u.email ?? "",
    roleId: toId(u.role_id) ?? roles[0]?.id ?? null,
    role: roles[0]?.name ?? u.role_name ?? "",
    allAccess: toBool(u.all_business_access),
    businesses: (u.businesses ?? []).map((b) => ({
      id: toId(b.id),
      name: b.business_name ?? b.name ?? "",
    })),
    /* optional narrowing: brands inside a business, categories inside a brand */
    brands: (u.brands ?? []).map((b) => ({
      id: toId(b.id),
      businessId: toId(b.business_id),
      name: b.brand_name ?? b.name ?? "",
    })),
    categories: (u.categories ?? []).map((c) => ({
      id: toId(c.id),
      brandId: toId(c.brand_id),
      name: c.category_name ?? c.name ?? "",
    })),
  };
};

/**
 * Access Limit pickers: every business, brand and category an admin can assign.
 * → { businesses: [{ value, label }], brands: [{ value, label, businessId, active }],
 *     categories: [{ value, label, brandId, active }] }
 */
export const userAccessOptions = async () => {
  const d = toItem((await api.get("/users/access_options")).data) ?? {};
  return {
    businesses: (d.businesses ?? []).map(toOption("business_name")),
    brands: (d.brands ?? []).map((b) => ({
      ...toOption("brand_name")(b),
      businessId: toId(b.business_id),
      active: b.status == null ? true : toBool(b.status),
    })),
    categories: (d.categories ?? []).map((c) => ({
      ...toOption("category_name")(c),
      brandId: toId(c.brand_id),
      active: c.status == null ? true : toBool(c.status),
    })),
  };
};

const normalizeRole = (r) => ({
  id: toId(r.id),
  name: r.name ?? "",
  permissions: (r.permissions ?? []).map(normalizeNamed),
  usersCount: r.users_count != null ? Number(r.users_count) : null,
});

/* "study-type-create" belongs to the "study-type" module */
export const permissionModule = (name = "") => {
  const i = name.lastIndexOf("-");
  return i > 0 ? name.slice(0, i) : name;
};

const normalizePermission = (p) => ({
  id: toId(p.id),
  name: p.name ?? "",
  module: permissionModule(p.name ?? ""),
  rolesCount:
    p.roles_count != null ? Number(p.roles_count) : p.roles ? p.roles.length : null,
  roles: (p.roles ?? []).map(normalizeNamed),
});

/**
 * users.list({ search, role_id, page, per_page })
 * create/update: { name, username, email, password, role_id,
 *                  all_business_access, business_ids, brand_ids, category_ids }
 */
export const users = resource("/users", normalizeUser);

/** roles.list({ search, page, per_page }); create/update: { name, permissions: [ids] } */
export const roles = resource("/roles", normalizeRole);

/** permissions.list({ search, page, per_page }); create/update: { name } */
export const permissions = resource("/permissions", normalizePermission);

export const roleDropdown = async () =>
  toList((await api.get("/roles/dropdown")).data).map(toOption("name"));

/** Every permission as { value, label }; group them with permissionModule(). */
export const permissionDropdown = async () =>
  toList((await api.get("/permissions/dropdown")).data).map(toOption("name"));

/* ---------- studies ---------- */

/**
 * Study table of one business.
 * params: { business_id, search, completion_month (YYYY-MM), page, per_page }
 */
export const listStudies = async (params) =>
  page((await api.get("/studies", { params: clean(params) })).data, normalizeStudy);

export const getStudy = async (id) =>
  normalizeStudy(toItem((await api.get(`/studies/${id}`)).data));

/*
 * fields: { business_id?, study_topic, study_type_id, brand_id, category_id,
 *           completion_date (YYYY-MM) }
 * files:  { brief: File[], proposal: File[], reports: File[] }
 * modes:  { brief: "add" | "replace", ... } — update only
 */
const studyForm = (fields, files = {}, modes = null) => {
  const form = new FormData();
  Object.entries(clean(fields)).forEach(([k, v]) => form.append(k, v));

  Object.entries(ATTACHMENT_TYPES).forEach(([type, { field }]) => {
    (files[type] || []).forEach((file) => form.append(`${field}[]`, file));
    if (modes?.[type]) form.append(`${field}_mode`, modes[type]);
  });

  return form;
};

export const createStudy = async (fields, files) =>
  toItem((await api.post("/studies", studyForm(fields, files))).data);

/* sent as POST + _method=PUT so the files can travel with it */
export const updateStudy = async (id, fields, files, modes) => {
  const form = studyForm(fields, files, modes);
  form.append("_method", "PUT");
  return toItem((await api.post(`/studies/${id}`, form)).data);
};

export const deleteStudy = (id) => api.delete(`/studies/${id}`);

/* ---------- attachments (type = brief | proposal | reports) ---------- */

export const listAttachments = async (studyId, type) => {
  const body = (await api.get(`/studies/${studyId}/attachments/${type}`)).data;
  const d = body?.data ?? body;

  /* a list keyed by its type (e.g. { study_brief_attachments: [] }) wins */
  if (d && !Array.isArray(d)) {
    const keyed = attachmentsOf(d, type) ?? attachmentsOf(d.study || {}, type);
    if (keyed) return keyed;
  }
  return toList(body).map(normalizeAttachment);
};

const filenameFrom = (disposition) => {
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition || "");
  return match ? decodeURIComponent(match[1]) : null;
};

/** Downloads through the API (it needs the Bearer token) and saves the file. */
/* the file itself; `config` takes axios options such as signal */
export const fetchAttachment = async (type, attachment, config = {}) => {
  let res;
  try {
    res = await api.get(
      `/study_attachments/${type}/${attachment.id}/download`,
      { ...config, responseType: "blob" }
    );
  } catch (error) {
    /* the API's error message arrives as a blob too */
    const { response } = error;
    if (response?.data instanceof Blob) {
      try {
        response.data = JSON.parse(await response.data.text());
      } catch {
        /* not JSON: the caller shows its own message */
      }
    }
    throw error;
  }

  return {
    blob: res.data,
    name: filenameFrom(res.headers["content-disposition"]) || attachment.name,
  };
};

export const saveFile = ({ blob, name }) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export const downloadAttachment = async (type, attachment) =>
  saveFile(await fetchAttachment(type, attachment));

export const deleteAttachment = (type, id) =>
  api.delete(`/study_attachments/${type}/${id}`);
