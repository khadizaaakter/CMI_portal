import { h } from "vue";

/* the chatbot's own icons; they take the size and colour of the text around them */
const icon = (d) => () =>
  h("svg", { viewBox: "0 0 24 24", class: "cb-icon", "aria-hidden": "true" }, [
    h("path", { d, fill: "currentColor" }),
  ]);

export const ChatIcon = icon(
  "M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-4.5 3.2A.8.8 0 0 1 3 19.5V6a2 2 0 0 1 2-2zm2 4v2h10V8H7zm0 4v2h7v-2H7z"
);
export const GearIcon = icon(
  "M19.1 12.9a7.5 7.5 0 0 0 .1-1 7.5 7.5 0 0 0-.1-1l2-1.6a.5.5 0 0 0 .1-.6l-1.9-3.3a.5.5 0 0 0-.6-.2l-2.4 1a7 7 0 0 0-1.7-1l-.4-2.5a.5.5 0 0 0-.5-.4h-3.8a.5.5 0 0 0-.5.4l-.4 2.5a7 7 0 0 0-1.7 1l-2.4-1a.5.5 0 0 0-.6.2L2.7 8.7a.5.5 0 0 0 .1.6l2 1.6a7.5 7.5 0 0 0-.1 1 7.5 7.5 0 0 0 .1 1l-2 1.6a.5.5 0 0 0-.1.6l1.9 3.3a.5.5 0 0 0 .6.2l2.4-1a7 7 0 0 0 1.7 1l.4 2.5a.5.5 0 0 0 .5.4h3.8a.5.5 0 0 0 .5-.4l.4-2.5a7 7 0 0 0 1.7-1l2.4 1a.5.5 0 0 0 .6-.2l1.9-3.3a.5.5 0 0 0-.1-.6l-2-1.6zM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7z"
);
export const SpeakerIcon = icon(
  "M4 9v6h3.2L12 19.2V4.8L7.2 9H4zm11.1.2a3.4 3.4 0 0 1 0 5.6l1.2 1.3a5.2 5.2 0 0 0 0-8.2l-1.2 1.3zm2.5-3.1a7.4 7.4 0 0 1 0 11.8l1.3 1.3a9.4 9.4 0 0 0 0-14.4l-1.3 1.3z"
);
export const SendIcon = icon("M3.4 20.6 21 12 3.4 3.4l-.1 6.6L14 12 3.3 14z");
