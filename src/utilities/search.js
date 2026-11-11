/** Words of a search box, lowercased: "  Savlon  2026 " -> ["savlon", "2026"] */
export const searchTerms = (query = "") =>
  query.trim().toLowerCase().split(/\s+/).filter(Boolean);

/**
 * Global table search: every word typed must appear somewhere in the row.
 * Word order and case don't matter, and a word can match any column.
 *
 * matchesSearch(["Savlon", "Qualitative", "March 2026"], "savlon 2026") // true
 */
export const matchesSearch = (values, query) => {
  const terms = searchTerms(query);
  if (!terms.length) return true;

  const haystack = values
    .flat()
    .filter((v) => v !== null && v !== undefined)
    .join(" ")
    .toLowerCase();

  return terms.every((t) => haystack.includes(t));
};
