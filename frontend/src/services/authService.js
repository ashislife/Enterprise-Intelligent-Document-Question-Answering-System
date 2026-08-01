import * as api from "./api";
import { KEYS, readRaw, writeRaw } from "./storageService";

let currentUser = null;

const normalizeUser = (user) => user ? { ...user, name: user.full_name || user.name } : null;

export function getTheme() { return readRaw(KEYS.theme, "dark") === "light" ? "light" : "dark"; }
export function applyTheme(theme) { document.documentElement.dataset.theme = theme; }
export function persistTheme(theme) { writeRaw(KEYS.theme, theme); applyTheme(theme); }
export function isAuthenticated() { return !!api.getToken() && !!currentUser; }
export function getCurrentUser() { return currentUser; }

export async function initializeSession() {
  if (!api.getToken()) { currentUser = null; return null; }
  try {
    currentUser = normalizeUser(await api.apiMe());
    return currentUser;
  } catch {
    api.clearToken();
    currentUser = null;
    return null;
  }
}

async function startSession(tokenResponse) {
  api.setToken(tokenResponse.access_token);
  currentUser = normalizeUser(await api.apiMe());
  return currentUser;
}

export async function register(credentials) {
  try { return await startSession(await api.apiRegister(credentials)); }
  catch (error) { if (/already registered/i.test(error.message)) error.code = "EMAIL_TAKEN"; throw error; }
}
export async function login(credentials) { return startSession(await api.apiLogin(credentials)); }
export function logout() { api.clearToken(); currentUser = null; }

export async function updateProfile() { throw new Error("Profile updates are not supported by the backend."); }
export async function changePassword() { throw new Error("Password changes are not supported by the backend."); }
export function setTheme(_userId, theme) { persistTheme(theme); }
