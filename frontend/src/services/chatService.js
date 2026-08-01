import * as api from "./api";
import { parseBackendTimestamp, subscribe, notify } from "./storageService";

export { subscribe };
let chats = [];

const timestamp = (value) => parseBackendTimestamp(value)?.getTime() ?? Date.now();
const normalizeSources = (sources = []) => sources.map((source) => ({
  ...source, page: source.page ?? source.pageNumber, snippet: source.snippet ?? source.excerpt,
}));
const normalizeChat = (chat) => ({
  ...chat,
  isStarred: chat.isStarred ?? chat.is_starred ?? false,
  attachedDocumentIds: chat.attachedDocumentIds ?? (chat.documents || []).map((doc) => doc.id),
  createdAt: chat.createdAt ?? timestamp(chat.created_at),
  updatedAt: chat.updatedAt ?? timestamp(chat.updated_at ?? chat.created_at),
  messages: (chat.messages || []).map((message) => ({
    ...message, createdAt: message.createdAt ?? message.created_at,
  })),
});
const replace = (chat) => {
  const normalized = normalizeChat(chat);
  chats = [normalized, ...chats.filter((item) => String(item.id) !== String(normalized.id))]
    .sort((a, b) => b.updatedAt - a.updatedAt);
  notify();
  return normalized;
};

export function listChats() { return chats; }
export function getCachedChat(id) { return chats.find((chat) => String(chat.id) === String(id)) || null; }
export function commitChat(chat) { return replace(chat); }
export async function refreshChats() {
  chats = (await api.apiListChats()).map(normalizeChat);
  notify();
  return chats;
}
export async function getChat(_userId, id) { return replace(await api.apiGetChat(id)); }
export async function createChat(_userId, { attachedDocumentIds = [], question }) {
  const result = await api.apiCreateChat(question, attachedDocumentIds);
  const chat = normalizeChat(result.chat);
  const last = chat.messages[chat.messages.length - 1];
  if (last?.role === "assistant") last.sources = normalizeSources(result.sources);
  return replace(chat);
}
export async function renameChat(_userId, id, title) {
  const clean = title.trim();
  if (!clean) throw new Error("Chat title cannot be empty.");
  return replace(await api.apiPatchChat(id, { title: clean }));
}
export async function toggleStar(_userId, id) {
  const chat = getCachedChat(id);
  if (!chat) throw new Error("Chat not found.");
  return replace(await api.apiPatchChat(id, { is_starred: !chat.isStarred }));
}
export async function deleteChat(_userId, id) {
  await api.apiDeleteChat(id);
  chats = chats.filter((chat) => String(chat.id) !== String(id));
  notify();
}
export async function attachDocuments(_userId, id, documentIds) {
  return replace(await api.apiAttachDocuments(id, documentIds));
}
export async function detachDocument(_userId, id, documentId) {
  await api.apiDetachDocument(id, documentId);
  return getChat(null, id);
}
export async function askQuestion(_userId, chat, question) {
  const result = await api.apiAsk(chat.id, question);
  const fresh = await api.apiGetChat(chat.id);
  const normalized = normalizeChat(fresh);
  const last = normalized.messages[normalized.messages.length - 1];
  if (last?.role === "assistant") last.sources = normalizeSources(result.sources);
  chats = [normalized, ...chats.filter((item) => String(item.id) !== String(normalized.id))];
  return { text: result.answer, sources: normalizeSources(result.sources), chat: normalized };
}
export function clearChats() { chats = []; notify(); }
