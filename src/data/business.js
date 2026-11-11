/**
 * Mock CMI data source.
 * Swap the two exported getters for API calls when the backend is ready —
 * the shape returned here is what the views expect.
 */

import { reactive } from "vue";

import { ALL_BUSINESSES, getUserAccess } from "@/data/users";

/* file: { name, date (ISO), type: pdf | excel | word | ppt } */
const f = (name, date, type) => ({ name, date, type });

export const BUSINESSES = reactive([
  {
    slug: "toiletries-home-solution-salt",
    name: "Toiletries, Home Solution & Salt",
    short: "Toiletries & Home Solution",
    icon: "skin",
    accent: "blue",
  },
  {
    slug: "food-beverage",
    name: "Food & Beverage",
    short: "Food & Beverage",
    icon: "coffee",
    accent: "amber",
  },
  {
    slug: "hygiene",
    name: "Hygiene Business",
    short: "Hygiene",
    icon: "medicine",
    accent: "teal",
  },
  {
    slug: "paints",
    name: "Paints Business",
    short: "Paints",
    icon: "paint",
    accent: "violet",
  },
]);

/* Placeholders for business units that are not on-boarded yet. */
export const UPCOMING_BUSINESSES = [
  { slug: "upcoming-1", name: "Coming soon" },
  { slug: "upcoming-2", name: "Coming soon" },
];

/* ---------- brands (business-wise) + categories (brand-wise) ---------- */

/* business slug -> brand name -> category names */
const SEED_CATALOGUE = {
  "toiletries-home-solution-salt": {
    Savlon: ["Handwash", "Antiseptic"],
    Neem: ["Bar Soap"],
    Aromatic: ["Bar Soap"],
    Vim: ["Dishwash", "Laundry"],
    "ACI Pure Salt": ["Salt"],
  },
  "food-beverage": {
    "ACI Pure": ["Beverage"],
    Foodie: ["Snacks"],
    Shefa: ["Staples"],
  },
  hygiene: {
    Savlon: ["Sanitizer"],
    Freedom: ["Feminine Care"],
    "Pure Care": ["Baby Care"],
  },
  paints: {
    "ACI Paints": ["Decorative"],
    "Premium Emulsion": ["Emulsion"],
  },
};

/* brand: { id, businessSlug, name } — category: { id, brandId, name } */
const BRANDS = reactive([]);
const CATEGORIES = reactive([]);

Object.entries(SEED_CATALOGUE).forEach(([businessSlug, brands]) =>
  Object.entries(brands).forEach(([name, categories]) => {
    const brandId = BRANDS.length + 1;
    BRANDS.push({ id: brandId, businessSlug, name });
    categories.forEach((c) =>
      CATEGORIES.push({ id: CATEGORIES.length + 1, brandId, name: c })
    );
  })
);

/* ---------- studies (master table) ---------- */

/* seed rows grouped by business; flattened into STUDIES below */
const SEED_STUDIES = {
  "toiletries-home-solution-salt": [
    {
      id: 7,
      topic: "Market Feedback on Neem New Variant Launch",
      studyType: "Qualitative",
      brand: "Neem",
      category: "Bar Soap",
      completionTime: "2026-08-31",
      studyBrief: [f("Neem Variant Study Brief.pdf", "2026-06-02", "pdf")],
      studyProposal: [f("Neem Variant Proposal.docx", "2026-06-14", "word")],
      finalReport: [
        f("Market Survey Result.pdf", "2026-08-01", "pdf"),
        f("Analysis Neem.xlsx", "2026-08-01", "excel"),
        f("Neem Presentation Report.pptx", "2026-08-08", "ppt"),
      ],
    },
    {
      id: 6,
      topic: "Consumer Feedback on Savlon New Handwash",
      studyType: "Quantitative",
      brand: "Savlon",
      category: "Handwash",
      completionTime: "2026-07-22",
      studyBrief: [f("Savlon Handwash Brief.pdf", "2026-05-10", "pdf")],
      studyProposal: [f("Savlon Handwash Proposal.pdf", "2026-05-25", "pdf")],
      finalReport: [
        f("Handwash Usage & Attitude.pdf", "2026-07-20", "pdf"),
        f("Savlon Quant Data.xlsx", "2026-07-22", "excel"),
      ],
    },
    {
      id: 5,
      topic: "Price Perception Study on ACI Pure Salt",
      studyType: "Quantitative",
      brand: "ACI Pure Salt",
      category: "Salt",
      completionTime: "2026-06-18",
      studyBrief: [f("Pure Salt Pricing Brief.docx", "2026-04-02", "word")],
      studyProposal: [f("Pure Salt Pricing Proposal.pdf", "2026-04-19", "pdf")],
      finalReport: [
        f("Price Sensitivity Meter.pdf", "2026-06-18", "pdf"),
        f("Pricing Model.xlsx", "2026-06-18", "excel"),
      ],
    },
    {
      id: 4,
      topic: "Packaging Concept Test — Aromatic Beauty Soap",
      studyType: "Qualitative",
      brand: "Aromatic",
      category: "Bar Soap",
      completionTime: "2026-05-09",
      studyBrief: [f("Aromatic Pack Brief.pdf", "2026-03-11", "pdf")],
      studyProposal: [f("Aromatic Pack Proposal.pptx", "2026-03-28", "ppt")],
      finalReport: [f("Pack Concept Findings.pptx", "2026-05-09", "ppt")],
    },
    {
      id: 3,
      topic: "Category Growth Drivers — Home Cleaning",
      studyType: "Quantitative",
      brand: "Vim",
      category: "Dishwash",
      completionTime: "2026-03-27",
      studyBrief: [f("Home Cleaning Brief.pdf", "2026-01-15", "pdf")],
      studyProposal: [f("Home Cleaning Proposal.docx", "2026-02-01", "word")],
      finalReport: [
        f("Category Growth Report.pdf", "2026-03-27", "pdf"),
        f("Tracking Dashboard.xlsx", "2026-03-27", "excel"),
      ],
    },
    {
      id: 2,
      topic: "Brand Health Tracker — Savlon (Wave 4)",
      studyType: "Quantitative",
      brand: "Savlon",
      category: "Antiseptic",
      completionTime: "2026-02-14",
      studyBrief: [f("BHT Wave 4 Brief.pdf", "2025-12-01", "pdf")],
      studyProposal: [f("BHT Wave 4 Proposal.pdf", "2025-12-20", "pdf")],
      finalReport: [f("Brand Health Wave 4.pptx", "2026-02-14", "ppt")],
    },
    {
      id: 1,
      topic: "Rural Consumer Habit Study — Laundry",
      studyType: "Qualitative",
      brand: "Vim",
      category: "Laundry",
      completionTime: "2026-01-08",
      studyBrief: [f("Rural Laundry Brief.docx", "2025-10-22", "word")],
      studyProposal: [f("Rural Laundry Proposal.pdf", "2025-11-05", "pdf")],
      finalReport: [f("Rural Habit Findings.pdf", "2026-01-08", "pdf")],
    },
  ],

  "food-beverage": [
    {
      id: 3,
      topic: "Taste Preference Test — New Juice Range",
      studyType: "Qualitative",
      brand: "ACI Pure",
      category: "Beverage",
      completionTime: "2026-08-12",
      studyBrief: [f("Juice Range Brief.pdf", "2026-06-01", "pdf")],
      studyProposal: [f("Juice Range Proposal.docx", "2026-06-18", "word")],
      finalReport: [
        f("Taste Test Report.pdf", "2026-08-12", "pdf"),
        f("Sensory Scores.xlsx", "2026-08-12", "excel"),
      ],
    },
    {
      id: 2,
      topic: "Shopper Behaviour in Modern Trade — Snacks",
      studyType: "Quantitative",
      brand: "Foodie",
      category: "Snacks",
      completionTime: "2026-05-30",
      studyBrief: [f("Shopper Study Brief.pdf", "2026-03-09", "pdf")],
      studyProposal: [f("Shopper Study Proposal.pdf", "2026-03-24", "pdf")],
      finalReport: [f("Modern Trade Shopper.pptx", "2026-05-30", "ppt")],
    },
    {
      id: 1,
      topic: "Usage & Attitude — Packaged Flour",
      studyType: "Quantitative",
      brand: "Shefa",
      category: "Staples",
      completionTime: "2026-02-26",
      studyBrief: [f("Flour U&A Brief.docx", "2025-12-08", "word")],
      studyProposal: [f("Flour U&A Proposal.pdf", "2025-12-27", "pdf")],
      finalReport: [f("Flour U&A Report.pdf", "2026-02-26", "pdf")],
    },
  ],

  hygiene: [
    {
      id: 2,
      topic: "Post-Pandemic Hygiene Habit Tracker",
      studyType: "Quantitative",
      brand: "Savlon",
      category: "Sanitizer",
      completionTime: "2026-07-05",
      studyBrief: [f("Hygiene Tracker Brief.pdf", "2026-04-14", "pdf")],
      studyProposal: [f("Hygiene Tracker Proposal.pdf", "2026-04-30", "pdf")],
      finalReport: [
        f("Hygiene Habit Tracker.pdf", "2026-07-05", "pdf"),
        f("Tracker Data Tables.xlsx", "2026-07-05", "excel"),
      ],
    },
    {
      id: 1,
      topic: "Feminine Care Category Landscape",
      studyType: "Qualitative",
      brand: "Freedom",
      category: "Feminine Care",
      completionTime: "2026-04-17",
      studyBrief: [f("Feminine Care Brief.pdf", "2026-02-02", "pdf")],
      studyProposal: [f("Feminine Care Proposal.docx", "2026-02-20", "word")],
      finalReport: [f("Category Landscape.pptx", "2026-04-17", "ppt")],
    },
  ],

  paints: [
    {
      id: 2,
      topic: "Painter Influence on Brand Choice",
      studyType: "Qualitative",
      brand: "ACI Paints",
      category: "Decorative",
      completionTime: "2026-06-29",
      studyBrief: [f("Painter Influence Brief.pdf", "2026-04-08", "pdf")],
      studyProposal: [f("Painter Influence Proposal.pdf", "2026-04-25", "pdf")],
      finalReport: [f("Painter Influence Report.pdf", "2026-06-29", "pdf")],
    },
    {
      id: 1,
      topic: "Colour Trend Study — Urban Households",
      studyType: "Quantitative",
      brand: "Premium Emulsion",
      category: "Emulsion",
      completionTime: "2026-03-11",
      studyBrief: [f("Colour Trend Brief.docx", "2026-01-06", "word")],
      studyProposal: [f("Colour Trend Proposal.pdf", "2026-01-22", "pdf")],
      finalReport: [
        f("Colour Trend Report.pdf", "2026-03-11", "pdf"),
        f("Colour Palette Data.xlsx", "2026-03-11", "excel"),
      ],
    },
  ],
};

/* row: { id, businessSlug, topic, studyType, brand, category, completionTime,
   studyBrief[], studyProposal[], finalReport[] } — ids are unique table-wide */
const STUDIES = reactive(
  Object.entries(SEED_STUDIES).flatMap(([businessSlug, list]) =>
    [...list].reverse().map((s) => ({ ...s, businessSlug }))
  )
);
STUDIES.forEach((s, i) => (s.id = i + 1));

const nextId = (list) => list.reduce((max, row) => Math.max(max, row.id), 0) + 1;

const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

/* ---------- businesses ---------- */

/** Every business unit, for the Settings and access pickers. */
export const getBusinesses = () => BUSINESSES;

/** Business units the signed-in user may open, from their role / access. */
export const getAccessibleBusinesses = () => {
  const access = getUserAccess();
  return access.includes(ALL_BUSINESSES)
    ? BUSINESSES
    : BUSINESSES.filter((b) => access.includes(b.slug));
};

export const canAccessBusiness = (slug) =>
  getAccessibleBusinesses().some((b) => b.slug === slug);

export const getBusinessBySlug = (slug) =>
  BUSINESSES.find((b) => b.slug === slug) || null;

const ACCENTS = ["blue", "amber", "teal", "violet"];

const slugify = (name) =>
  name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

const businessNameTaken = (name, exceptSlug = null) =>
  BUSINESSES.some((b) => sameName(b.name, name) && b.slug !== exceptSlug);

/**
 * Adds a business unit to the in-memory list.
 * Swap for a POST once the backend is ready; returns null on a duplicate name.
 */
export const addBusiness = ({ name }) => {
  const label = name.trim();
  const slug = slugify(label);
  if (!slug || businessNameTaken(label) || getBusinessBySlug(slug)) return null;

  const business = {
    slug,
    name: label,
    short: label,
    icon: "skin",
    accent: ACCENTS[BUSINESSES.length % ACCENTS.length],
  };

  BUSINESSES.push(business);
  return business;
};

/**
 * Renames a business. The slug stays, so links, roles and studies keep working.
 * Returns null when the slug is unknown or the name belongs to another business.
 */
export const updateBusiness = (slug, { name }) => {
  const business = getBusinessBySlug(slug);
  if (!business || businessNameTaken(name, slug)) return null;

  business.name = name.trim();
  business.short = business.name;
  return business;
};

/** Removes a business. Returns false while it still has brands or studies. */
export const removeBusiness = (slug) => {
  const index = BUSINESSES.findIndex((b) => b.slug === slug);
  if (index === -1 || getBrands(slug).length || getStudies(slug).length) {
    return false;
  }

  BUSINESSES.splice(index, 1);
  return true;
};

/* ---------- brands ---------- */

/** Brands of one business, or every brand when no slug is given. */
export const getBrands = (businessSlug = null) =>
  businessSlug ? BRANDS.filter((b) => b.businessSlug === businessSlug) : BRANDS;

export const getBrand = (id) =>
  BRANDS.find((b) => String(b.id) === String(id)) || null;

const brandNameTaken = (businessSlug, name, exceptId = null) =>
  getBrands(businessSlug).some(
    (b) => sameName(b.name, name) && String(b.id) !== String(exceptId)
  );

/** Adds a brand to a business. Returns null on a duplicate name there. */
export const addBrand = ({ businessSlug, name }) => {
  if (!getBusinessBySlug(businessSlug)) return null;
  if (brandNameTaken(businessSlug, name)) return null;

  const brand = { id: nextId(BRANDS), businessSlug, name: name.trim() };
  BRANDS.push(brand);
  return brand;
};

const brandStudies = (brand) =>
  STUDIES.filter(
    (s) => s.businessSlug === brand.businessSlug && s.brand === brand.name
  );

/**
 * Renames a brand; the studies of its business follow the new name.
 * Returns null when the id is unknown or the name is taken in the business.
 */
export const updateBrand = (id, { name }) => {
  const brand = getBrand(id);
  if (!brand || brandNameTaken(brand.businessSlug, name, id)) return null;

  const studies = brandStudies(brand);
  brand.name = name.trim();
  studies.forEach((s) => (s.brand = brand.name));

  return brand;
};

/** Removes a brand. Returns false while it still has categories or studies. */
export const removeBrand = (id) => {
  const index = BRANDS.findIndex((b) => String(b.id) === String(id));
  if (index === -1) return false;

  const brand = BRANDS[index];
  if (getCategories(brand.id).length || brandStudies(brand).length) return false;

  BRANDS.splice(index, 1);
  return true;
};

/* ---------- categories ---------- */

/** Categories of one brand, or every category when no brand is given. */
export const getCategories = (brandId = null) =>
  brandId === null
    ? CATEGORIES
    : CATEGORIES.filter((c) => String(c.brandId) === String(brandId));

/** Categories of a brand looked up by business + brand name (the study form). */
export const getCategoriesOf = (businessSlug, brandName) => {
  const brand = getBrands(businessSlug).find((b) => b.name === brandName);
  return brand ? getCategories(brand.id) : [];
};

export const getCategory = (id) =>
  CATEGORIES.find((c) => String(c.id) === String(id)) || null;

const categoryNameTaken = (brandId, name, exceptId = null) =>
  getCategories(brandId).some(
    (c) => sameName(c.name, name) && String(c.id) !== String(exceptId)
  );

const categoryStudies = (category) =>
  brandStudies(getBrand(category.brandId)).filter(
    (s) => s.category === category.name
  );

/** Adds a category to a brand. Returns null on a duplicate name there. */
export const addCategory = ({ brandId, name }) => {
  if (!getBrand(brandId) || categoryNameTaken(brandId, name)) return null;

  const category = { id: nextId(CATEGORIES), brandId, name: name.trim() };
  CATEGORIES.push(category);
  return category;
};

/**
 * Renames a category; the studies of its brand follow the new name.
 * Returns null when the id is unknown or the name is taken under the brand.
 */
export const updateCategory = (id, { name }) => {
  const category = getCategory(id);
  if (!category || categoryNameTaken(category.brandId, name, id)) return null;

  const studies = categoryStudies(category);
  category.name = name.trim();
  studies.forEach((s) => (s.category = category.name));

  return category;
};

/** Removes a category. Returns false while studies still use it. */
export const removeCategory = (id) => {
  const index = CATEGORIES.findIndex((c) => String(c.id) === String(id));
  if (index === -1 || categoryStudies(CATEGORIES[index]).length) return false;

  CATEGORIES.splice(index, 1);
  return true;
};

/* ---------- studies ---------- */

/** Every file attached to a study, across the three document slots. */
export const studyFiles = (study) => [
  ...(study.studyBrief || []),
  ...(study.studyProposal || []),
  ...(study.finalReport || []),
];

/**
 * Studies of every business the user may open, each tagged with its unit's
 * name. Swap for a single API call when the backend is ready.
 */
export const getAllStudies = () =>
  getAccessibleBusinesses().flatMap((b) =>
    getStudies(b.slug).map((s) => ({ ...s, businessName: b.name }))
  );

/** Headline numbers of one business, for the dashboard cards. */
export const getBusinessSummary = (slug) => {
  const list = getStudies(slug);

  return {
    studyCount: list.length,
    fileCount: list.reduce((n, s) => n + studyFiles(s).length, 0),
    latestCompletion: list[0]?.completionTime || null,
  };
};

/** Studies for one business, most recently completed first. */
export const getStudies = (slug) =>
  STUDIES.filter((s) => s.businessSlug === slug).sort(
    (a, b) => new Date(b.completionTime) - new Date(a.completionTime)
  );

/** One study of a business, or null when the id is unknown. */
export const getStudy = (slug, id) =>
  STUDIES.find(
    (s) => s.businessSlug === slug && String(s.id) === String(id)
  ) || null;

/** Study types offered by the editor. */
export const STUDY_TYPES = ["Qualitative", "Quantitative", "Mixed Method"];

/**
 * Applies edited fields to a study in place.
 * Swap for a PUT once the backend is ready; returns null when not found.
 */
export const updateStudy = (slug, id, patch) => {
  const study = getStudy(slug, id);
  if (!study) return null;

  Object.assign(study, patch);
  return study;
};

/**
 * Adds a study to the master table under a business.
 * Swap for a POST once the backend is ready; returns null on an unknown slug.
 */
export const addStudy = (slug, study) => {
  if (!getBusinessBySlug(slug)) return null;

  const created = { ...study, id: nextId(STUDIES), businessSlug: slug };
  STUDIES.push(created);
  return created;
};
