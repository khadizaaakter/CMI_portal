import { h } from "vue";

/**
 * Light Markdown (bold, italic, code, links, lists) as Vue nodes. Answers quote
 * uploaded files, so nothing is ever inserted as raw HTML.
 */

const INLINE =
  /\*\*(.+?)\*\*|`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(?<![*\w])\*([^*\s][^*]*)\*(?![*\w])/g;

const inline = (text) => {
  const nodes = [];
  let cursor = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > cursor) nodes.push(text.slice(cursor, m.index));
    if (m[1]) nodes.push(h("strong", inline(m[1])));
    else if (m[2]) nodes.push(h("code", m[2]));
    else if (m[3])
      nodes.push(h("a", { href: m[4], target: "_blank", rel: "noreferrer" }, m[3]));
    else nodes.push(h("em", m[5]));
    cursor = m.index + m[0].length;
  }
  if (cursor < text.length) nodes.push(text.slice(cursor));
  return nodes;
};

const ITEM = /^\s*(?:[-*•]|(\d+)[.)])\s+(.*)$/;

const blocks = (text) => {
  const out = [];
  let list = null;
  let paragraph = null;
  for (const line of text.replace(/\r\n/g, "\n").split("\n")) {
    const item = line.match(ITEM);
    if (item) {
      const tag = item[1] ? "ol" : "ul";
      if (list?.tag !== tag) {
        list = { tag, start: Number(item[1]) || undefined, items: [] };
        out.push(list);
      }
      list.items.push(item[2]);
      paragraph = null;
    } else if (!line.trim()) {
      /* a blank line between items keeps the list going */
      paragraph = null;
    } else {
      list = null;
      if (!paragraph) {
        paragraph = { tag: "p", items: [] };
        out.push(paragraph);
      }
      paragraph.items.push(line.replace(/^#+\s*/, ""));
    }
  }
  return out;
};

const RichText = ({ text }) =>
  h(
    "div",
    { class: "rich-text" },
    blocks(text || "").map((b) =>
      b.tag === "p"
        ? h("p", b.items.flatMap((l, i) => (i ? [h("br"), ...inline(l)] : inline(l))))
        : h(b.tag, { start: b.start }, b.items.map((i) => h("li", inline(i))))
    )
  );
RichText.props = ["text"];

export default RichText;
