/**
 * Shared axios client for the CMI API.
 *
 * - Sends the signed-in user's Bearer token on every request.
 * - The backend reports validation errors as HTTP 200 with
 *   `status: "error"` (or "failed"); those are turned into rejections so
 *   callers only need one catch.
 * - A 401 clears the session and sends the user back to the login page.
 */

import axios from "axios";

import { apiBase } from "@/utilities/config";
import { useLoginStore } from "@/stores/login";

const api = axios.create({
  baseURL: apiBase,
  headers: { Accept: "application/json" },
});

api.interceptors.request.use((config) => {
  const { token } = useLoginStore();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

const FAILED = ["error", "failed", "fail"];

api.interceptors.response.use(
  (response) => {
    const body = response.data;
    if (body && typeof body === "object" && FAILED.includes(body.status)) {
      const error = new Error(firstMessage(body));
      error.response = response;
      return Promise.reject(error);
    }
    return response;
  },
  (error) => {
    if (error.response?.status === 401) {
      const store = useLoginStore();
      if (store.isLoggedIn) {
        store.clearSession();
        window.location.assign(import.meta.env.BASE_URL);
      }
    }
    return Promise.reject(error);
  }
);

/* field errors arrive as { errors: { field: [msg] } } or, from this backend,
   as { status: "error", message: { field: [msg] } } */
const errorsOf = (body) => {
  if (body?.errors && typeof body.errors === "object") return body.errors;
  if (body?.message && typeof body.message === "object") return body.message;
  return null;
};

/* Laravel-style bodies: { message } or field errors (see errorsOf) */
const firstMessage = (body) => {
  const errors = errorsOf(body);
  if (errors) {
    const first = Object.values(errors).flat()[0];
    if (first) return first;
  }
  if (typeof body?.message === "string" && body.message) return body.message;
  if (typeof body?.error === "string" && body.error) return body.error;
  return null;
};

/** Human-readable message for any failed API call. */
export const errorMessage = (error, fallback = "Something went wrong") =>
  firstMessage(error?.response?.data) || error?.message || fallback;

/** Field errors of a validation failure: { field: "message" }. */
export const fieldErrors = (error) => {
  const errors = errorsOf(error?.response?.data);
  if (!errors) return {};
  return Object.fromEntries(
    Object.entries(errors).map(([k, v]) => [k, [].concat(v)[0]])
  );
};

export default api;
