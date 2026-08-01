const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
const TOKEN_KEY = "corpus.jwt";

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) => localStorage.setItem(TOKEN_KEY, token);

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

function expireSession() {
  clearToken();
  window.dispatchEvent(new Event("corpus:unauthorized"));
  if (window.location.hash !== "#/login") window.location.hash = "#/login";
}

export async function request(path, { protectedRequest = true, headers, ...options } = {}) {
  const requestHeaders = new Headers(headers || {});
  const token = getToken();
  if (protectedRequest && token) requestHeaders.set("Authorization", `Bearer ${token}`);
  if (options.body && !(options.body instanceof FormData) && !requestHeaders.has("Content-Type")) {
    requestHeaders.set("Content-Type", "application/json");
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers: requestHeaders });
  } catch {
    throw new Error("Unable to reach the server. Check that the backend is running.");
  }

  if (response.status === 401 && protectedRequest) {
    expireSession();
    throw new Error("Your session has expired. Please log in again.");
  }
  if (response.ok) return response.status === 204 ? null : response.json();

  let message = `Request failed (${response.status}).`;
  try {
    const body = await response.json();
    message = typeof body.detail === "string" ? body.detail : body.message || message;
  } catch { /* retain the status fallback */ }
  const error = new Error(message);
  error.status = response.status;
  throw error;
}

export const apiRegister = ({ name, email, password }) => request("/api/auth/register", {
  method: "POST", protectedRequest: false,
  body: JSON.stringify({ full_name: name, email, password }),
});
export const apiLogin = ({ email, password }) => request("/api/auth/login", {
  method: "POST", protectedRequest: false, body: JSON.stringify({ email, password }),
});
export const apiMe = () => request("/api/auth/me");

export const apiFetchDocuments = () => request("/api/documents");
export function apiUploadDocument(file) {
  const body = new FormData();
  body.append("file", file);
  return request("/api/documents", { method: "POST", body });
}
export const apiRemoveDocument = (id) => request(`/api/documents/${encodeURIComponent(id)}`, { method: "DELETE" });

export const apiListChats = () => request("/api/chats");
export const apiGetChat = (id) => request(`/api/chats/${encodeURIComponent(id)}`);
export const apiCreateChat = (question, documentIds) => request("/api/chats", {
  method: "POST", body: JSON.stringify({ question, document_ids: documentIds }),
});
export const apiPatchChat = (id, patch) => request(`/api/chats/${encodeURIComponent(id)}`, {
  method: "PATCH", body: JSON.stringify(patch),
});
export const apiDeleteChat = (id) => request(`/api/chats/${encodeURIComponent(id)}`, { method: "DELETE" });
export const apiAttachDocuments = (id, documentIds) => request(`/api/chats/${encodeURIComponent(id)}/documents`, {
  method: "POST", body: JSON.stringify({ document_ids: documentIds }),
});
export const apiDetachDocument = (id, documentId) => request(
  `/api/chats/${encodeURIComponent(id)}/documents/${encodeURIComponent(documentId)}`,
  { method: "DELETE" },
);
export const apiAsk = (id, question) => request(`/api/chats/${encodeURIComponent(id)}/ask`, {
  method: "POST", body: JSON.stringify({ question }),
});
