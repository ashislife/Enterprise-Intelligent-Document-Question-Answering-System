/**
 * storageService.js
 * ------------------------------------------------------------------
 * Low-level persistence for the frontend demo mode (localStorage).
 * All data is namespaced per user so accounts are fully isolated:
 *
 *   corpus.users            -> [ { id, name, email, passwordHash, ... } ]
 *   corpus.session          -> { token, userId, expiresAt }
 *   corpus.docs.<userId>    -> [ document records ]
 *   corpus.chats.<userId>   -> [ chat records ]
 *
 * When the FastAPI + SQLite backend arrives, this module is replaced
 * by real HTTP storage — nothing above `api.js` needs to change.
 */

const PREFIX = "corpus.";

export const KEYS = {
  users: "users",
  session: "session",
  theme: "theme",
};

export const docsKey = (userId) => `docs.${userId}`;
export const chatsKey = (userId) => `chats.${userId}`;

/* ------------------------------- read/write ------------------------------ */

export function read(key, fallback = null) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function write(key, value) {
  localStorage.setItem(PREFIX + key, JSON.stringify(value));
}

export function readRaw(key, fallback = null) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw === null ? fallback : raw;
  } catch {
    return fallback;
  }
}

export function writeRaw(key, value) {
  localStorage.setItem(PREFIX + key, value);
}

export function remove(key) {
  localStorage.removeItem(PREFIX + key);
}

export const readList = (key) => read(key, []);

export function saveList(key, value) {
  write(key, value);
  notify();
}

/* ------------------------------ change events ---------------------------- */
/* Services mutate through saveList(), which notifies subscribers.
   Components (Sidebar, pages) subscribe to re-render on any change. */

const listeners = new Set();

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function notify() {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      /* listener errors must never break persistence */
    }
  });
}

/* --------------------------------- utils --------------------------------- */

export const uid = (prefix = "id") =>
  `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 9)}`;

export const clone = (value) => JSON.parse(JSON.stringify(value));

/** Per-user storage quota for the demo: 5 GB. */
export const STORAGE_QUOTA = 5 * 1024 * 1024 * 1024;

export function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return "0 MB";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** i;
  return `${value >= 100 || i === 0 ? Math.round(value) : value.toFixed(1)} ${units[i]}`;
}

export function parseBackendTimestamp(timestamp) {
  if (!timestamp) return null;

  const normalized =
    typeof timestamp === "string" && !/Z$|[+-]\d{2}:\d{2}$/.test(timestamp)
      ? `${timestamp}Z`
      : timestamp;
  const date = new Date(normalized);

  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatRelativeTime(timestamp) {
  const date = parseBackendTimestamp(timestamp);
  if (!date) return "";

  const diffMs = Date.now() - date.getTime();
  const diffMinutes = Math.max(0, Math.floor(diffMs / 60000));

  if (diffMinutes < 1) return "just now";
  if (diffMinutes < 60) return `${diffMinutes}m ago`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;

  return date.toLocaleDateString();
}

export function formatDate(ts) {
  return new Date(ts).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function formatTime(ts) {
  return new Date(ts).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

/** Format API message timestamps in the browser's local timezone. */
export function formatMessageTime(timestamp) {
  if (!timestamp) return "";

  const normalizedTimestamp =
    typeof timestamp === "string" && !/Z$|[+-]\d{2}:\d{2}$/.test(timestamp)
      ? `${timestamp}Z`
      : timestamp;
  const date = new Date(normalizedTimestamp);

  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}
