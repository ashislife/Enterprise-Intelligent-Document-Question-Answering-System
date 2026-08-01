import * as api from "./api";
import { subscribe, STORAGE_QUOTA, notify } from "./storageService";

export { subscribe };
export const STORAGE_QUOTA_BYTES = STORAGE_QUOTA;
export const MAX_FILE_SIZE = 50 * 1024 * 1024;
export const ACCEPTED_EXTENSIONS = [".pdf", ".docx", ".txt"];
export const PROCESSING_STAGES = ["Uploading", "Extracting text", "Cleaning text", "Creating chunks", "Generating embeddings", "Saving FAISS index", "Ready"];

let documents = [];
const normalize = (doc) => ({
  ...doc,
  size: doc.sizeBytes ?? (typeof doc.size === "number" ? doc.size : 0),
  uploadedAt: doc.uploadedAt ?? (doc.uploadDate ? new Date(doc.uploadDate).getTime() : Date.now()),
  stageIndex: PROCESSING_STAGES.length - 1,
});

export function fileExtension(name) {
  const i = name.lastIndexOf(".");
  return i === -1 ? "" : name.slice(i).toLowerCase();
}
export function validateFile(file) {
  const ext = fileExtension(file.name);
  if (!ACCEPTED_EXTENSIONS.includes(ext)) return `Unsupported type "${ext || "none"}" — only PDF, DOCX and TXT are accepted.`;
  if (file.size > MAX_FILE_SIZE) return "File is larger than the 50 MB limit.";
  if (file.size === 0) return "File is empty.";
  return null;
}

export function listDocuments() { return documents; }
export function getDocument(_userId, id) { return documents.find((doc) => doc.id === id) || null; }
export function getStorageUsage() {
  return { used: documents.reduce((sum, doc) => sum + (doc.size || 0), 0), quota: STORAGE_QUOTA, count: documents.length };
}
export async function refreshDocuments() {
  documents = (await api.apiFetchDocuments()).map(normalize);
  notify();
  return documents;
}
export async function processDocument(_userId, file, onProgress) {
  onProgress?.(0, 5);
  const uploaded = normalize(await api.apiUploadDocument(file));
  documents = [uploaded, ...documents.filter((doc) => doc.id !== uploaded.id)];
  onProgress?.(PROCESSING_STAGES.length - 1, 100);
  notify();
  return uploaded;
}
export async function retryDocument() {
  throw new Error("Retry is not available because failed uploads are not persisted by the backend.");
}
export async function deleteDocument(_userId, id) {
  await api.apiRemoveDocument(id);
  documents = documents.filter((doc) => doc.id !== id);
  notify();
}
export function clearDocuments() { documents = []; notify(); }
