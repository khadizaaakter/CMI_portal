/**
 * AI Chatbot endpoints. As in cmi.js, responses are normalised here into the
 * camelCase shapes the components use.
 */

import api from "@/utilities/api";

const data = (res) => res.data?.data ?? res.data;

/* ---------- normalisers ---------- */

const normalizeSource = (s) => ({
  studyId: s.study_id,
  businessId: s.business_id,
  title: s.title || "Study",
  detail: s.detail || "",
  snippet: s.snippet || "",
});

const normalizeRelated = (r) => ({
  kind: r.kind,
  label: r.label || "",
  query: r.query || "",
  studyId: r.study_id,
  businessId: r.business_id,
});

const normalizePipeline = (p) => ({
  job: p.job,
  documents: Number(p.documents),
  indexedDocuments: Number(p.indexed_documents),
  waitingDocuments: Number(p.waiting_documents),
  chunks: Number(p.chunks),
  staleChunks: Number(p.stale_chunks),
  problems: (p.problems || []).map((d) => ({
    id: d.id,
    name: d.file_name,
    status: d.status,
    error: d.error || "",
  })),
});

const normalizeOverview = (o) => ({
  pipeline: normalizePipeline(o.pipeline),
  settings: o.settings,
  cache: o.cache,
});

const normalizeSession = (s) => ({
  id: s.id,
  preview: s.preview || "(empty)",
  user: s.user?.name || "Deleted user",
  messageCount: Number(s.message_count),
  createdAt: s.created_at,
  updatedAt: s.updated_at,
});

/* ---------- chat ---------- */

export const chatbotStatus = async () => {
  const s = data(await api.get("/chatbot/status"));
  return {
    studies: Number(s.studies),
    chunks: Number(s.chunks),
    lastIngestAt: s.last_ingest_at,
    feedbackEnabled: Boolean(s.feedback_enabled),
  };
};

export const askChatbot = async (message, sessionId) => {
  const a = data(
    await api.post("/chatbot/ask", { message, session_id: sessionId || null })
  );
  return {
    sessionId: a.session_id,
    messageId: a.message_id,
    answer: a.answer,
    sources: (a.sources || []).map(normalizeSource),
    related: (a.related || []).map(normalizeRelated),
    cached: Boolean(a.cached),
    feedbackEnabled: Boolean(a.feedback_enabled),
  };
};

export const rateAnswer = (messageId, rating, comment) =>
  api.post("/chatbot/feedback", { message_id: messageId, rating, comment });

/* ---------- admin ---------- */

export const chatbotOverview = async () =>
  normalizeOverview(data(await api.get("/chatbot/admin/overview")));

export const saveChatbotSettings = async (settings) =>
  normalizeOverview(data(await api.put("/chatbot/admin/settings", settings)));

/* mode: new | full | reindex | study */
export const startIngest = async (mode, { max, studyId } = {}) =>
  normalizePipeline(
    data(
      await api.post("/chatbot/admin/ingest", {
        mode,
        max: max || null,
        study_id: studyId || null,
      })
    )
  );

/* works on the queue for some seconds; repeat while job.running */
export const stepIngest = async () =>
  normalizePipeline(data(await api.post("/chatbot/admin/ingest/step")));

export const stopIngest = async () =>
  normalizePipeline(data(await api.post("/chatbot/admin/ingest/stop")));

export const clearChatbotCache = async () =>
  data(await api.post("/chatbot/admin/cache/clear"));

export const chatSessions = async (page = 1, perPage = 50) => {
  const list = data(
    await api.get("/chatbot/admin/sessions", { params: { page, per_page: perPage } })
  );
  return { items: list.data.map(normalizeSession), total: Number(list.total) };
};

export const chatSession = async (id) => {
  const s = data(await api.get(`/chatbot/admin/sessions/${id}`));
  return {
    ...normalizeSession(s),
    messages: s.messages.map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      sources: (m.sources || []).map(normalizeSource),
      related: (m.related || []).map(normalizeRelated),
      rating: m.rating,
      ratingComment: m.rating_comment || "",
    })),
  };
};
