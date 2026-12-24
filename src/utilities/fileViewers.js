/*
 * Viewers for the file preview. Everything runs in the browser: study files are
 * confidential, so they are never sent to an online viewer. The libraries are
 * loaded only when a file of that kind is opened.
 */

const KINDS = {
  pdf: "pdf",
  jpg: "image",
  jpeg: "image",
  png: "image",
  pptx: "slides",
  docx: "document",
  xlsx: "sheet",
  csv: "sheet",
};

const MIME = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
};

const MAX_ROWS = 500;

const extensionOf = (name = "") => name.split(".").pop().toLowerCase();

/* undefined for the types that cannot be previewed (doc, xls, ppt, zip) */
export const previewKind = (name) => KINDS[extensionOf(name)];

/* the type comes from the extension, so a mislabelled file can never run as a page */
export const typedUrl = (blob, name) =>
  URL.createObjectURL(new Blob([blob], { type: MIME[extensionOf(name)] }));

/* ---------- PowerPoint ---------- */
const CHART_MISSING = "Chart not found";

/*
 * The library draws some charts wrongly (percentages x100, reversed bars, cut
 * axes), so charts are taken out and each one is marked on its slide instead.
 */
export const renderSlides = async (blob, el, isCurrent) => {
  const { PptxViewer, RECOMMENDED_ZIP_LIMITS, buildPresentation, parseZipLazyMedia } =
    await import("@aiden0z/pptx-renderer");

  const files = await parseZipLazyMedia(await blob.arrayBuffer(), RECOMMENDED_ZIP_LIMITS);
  if (!isCurrent()) return null;

  const presentation = buildPresentation(files, { lazySlides: true });
  const hasCharts = presentation.charts.size > 0;
  presentation.charts.clear();

  const viewer = new PptxViewer(el, {
    pdfjs: false,
    scrollContainer: el,
    onSlideRendered: (_, slide) => {
      slide.querySelectorAll("div").forEach((node) => {
        if (!node.childElementCount && node.textContent === CHART_MISSING) {
          node.textContent = "Chart: download the file to see it";
          node.classList.add("chart-hidden");
        }
      });
    },
  });
  viewer.load(presentation);
  await viewer.renderList({ windowed: true, initialSlides: 4, batchSize: 4 });

  return { hasCharts, destroy: () => viewer.destroy() };
};

/* ---------- Word ---------- */
const secureLinks = (el) => {
  el.querySelectorAll("a[href]").forEach((link) => {
    const href = link.getAttribute("href");
    if (href.startsWith("#")) {
      link.addEventListener("click", (event) => {
        event.preventDefault();
        el.querySelector(`[id="${CSS.escape(href.slice(1))}"]`)?.scrollIntoView();
      });
    } else if (/^(https?:|mailto:)/i.test(href)) {
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    } else {
      link.removeAttribute("href");
    }
  });
};

export const renderDocument = async (blob, el) => {
  const { renderAsync } = await import("docx-preview");
  await renderAsync(blob, el, el, { renderAltChunks: false });
  secureLinks(el);
};

/* ---------- Excel, CSV ---------- */
const cellText = (value) => {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) {
    return value.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  }
  /* drops floating point noise such as 0.30000000000000004 */
  if (typeof value === "number") return String(Number(value.toPrecision(12)));
  return String(value);
};

export const parseCsv = (text) => {
  const rows = [[]];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char !== '"') cell += char;
      else if (text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else quoted = false;
    } else if (char === '"' && !cell) quoted = true;
    else if (char === ",") {
      rows.at(-1).push(cell);
      cell = "";
    } else if (char === "\n") {
      rows.at(-1).push(cell);
      cell = "";
      rows.push([]);
    } else if (char !== "\r") cell += char;
  }

  if (cell || rows.at(-1).length) rows.at(-1).push(cell);
  else rows.pop();
  return rows;
};

const toSheet = (name, data) => {
  const shown = data.slice(0, MAX_ROWS);
  const columns = shown.reduce((most, row) => Math.max(most, row.length), 0);
  return {
    name,
    total: data.length,
    rows: shown.map((row) => Array.from({ length: columns }, (_, i) => cellText(row[i]))),
  };
};

export const readSheets = async (blob, name) => {
  if (extensionOf(name) === "csv") return [toSheet("CSV", parseCsv(await blob.text()))];
  const { default: readExcelFile } = await import("read-excel-file/browser");
  return (await readExcelFile(blob)).map(({ sheet, data }) => toSheet(sheet, data));
};
