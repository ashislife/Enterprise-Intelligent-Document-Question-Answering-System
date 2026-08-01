import { useEffect, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Check,
  FileStack,
  FolderOpen,
  LogOut,
  MessagesSquare,
  Pencil,
  Plus,
  Settings,
  Star,
  Trash2,
  X,
} from "lucide-react";
import * as chatService from "../services/chatService";
import * as documentService from "../services/documentService";
import * as authService from "../services/authService";
import { useToast } from "./ToastNotification";
import SearchChats from "./SearchChats";
import StorageProgress from "./StorageProgress";
import ConfirmDeleteModal from "./ConfirmDeleteModal";
import { formatRelativeTime } from "../services/storageService";

const initialsOf = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("") || "U";

export default function Sidebar({ mobileOpen = false, onMobileClose }) {
  const user = authService.getCurrentUser();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const [, setTick] = useState(0);
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState("all"); // "all" | "starred"
  const [renameTarget, setRenameTarget] = useState(null);
  const [renameValue, setRenameValue] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  /* Re-render whenever chats or documents change anywhere in the app. */
  useEffect(() => {
    const unsub = chatService.subscribe(() => setTick((t) => t + 1));
    return unsub;
  }, []);

  /* Close the mobile drawer on navigation. */
  useEffect(() => {
    onMobileClose?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  if (!user) return null;

  const chats = chatService.listChats(user.id);
  const q = query.trim().toLowerCase();
  const filtered = chats.filter((c) => c.title.toLowerCase().includes(q));
  const visible = mode === "starred" ? filtered.filter((c) => c.isStarred) : filtered;
  const starredCount = chats.filter((c) => c.isStarred).length;
  const docs = documentService.listDocuments(user.id);
  const usage = documentService.getStorageUsage(user.id);

  const handleNewChat = () => {
    /* Intentionally creates nothing — the chat record is saved only
       after the first question is sent. Repeated clicks are harmless. */
    navigate("/chat");
  };

  const handleStar = async (e, chat) => {
    e.stopPropagation();
    try {
      await chatService.toggleStar(user.id, chat.id);
      toast("info", chat.isStarred ? `Removed “${chat.title}” from starred` : `Starred “${chat.title}”`);
    } catch (err) { toast("error", err.message); }
  };

  const openRename = (e, chat) => {
    e.stopPropagation();
    setRenameTarget(chat);
    setRenameValue(chat.title);
  };

  const submitRename = async () => {
    if (!renameTarget) return;
    try {
      await chatService.renameChat(user.id, renameTarget.id, renameValue);
      toast("success", "Chat renamed");
      setRenameTarget(null);
    } catch (err) {
      toast("error", err.message);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await chatService.deleteChat(user.id, deleteTarget.id);
      toast("success", `Deleted “${deleteTarget.title}”`);
      if (location.pathname === `/chat/${deleteTarget.id}`) navigate("/chat");
      setDeleteTarget(null);
    } catch (error) {
      toast("error", error.message || "Unable to delete the chat.");
    } finally {
      setDeleting(false);
    }
  };

  const handleLogout = () => {
    authService.logout();
    toast("info", "Signed out — session cleared");
    navigate("/login");
  };

  const content = (
    <div className="flex h-full min-h-0 flex-col">
      {/* brand */}
      <div className="flex items-center justify-between px-4 pb-3 pt-4">
        <button type="button" onClick={() => navigate("/chat")} className="flex items-center gap-2.5 text-left">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-accent-ink shadow-[0_5px_16px_rgba(229,168,59,0.25)]">
            <FileStack className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
          <span>
            <span className="block font-display text-[15px] font-bold leading-tight text-ink">Corpus</span>
            <span className="block font-mono text-[9.5px] uppercase tracking-[0.14em] text-faint">
              Document QA
            </span>
          </span>
        </button>
        <button type="button" className="icon-btn lg:hidden" onClick={onMobileClose} aria-label="Close menu">
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* profile */}
      <button
        type="button"
        onClick={() => navigate("/settings")}
        className="group mx-3 flex items-center gap-2.5 rounded-xl border border-line bg-raised/60 px-3 py-2.5 text-left transition-colors hover:border-line-strong"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft font-display text-xs font-bold text-accent ring-1 ring-inset ring-accent/25">
          {initialsOf(user.name)}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[13px] font-semibold text-ink">{user.name}</span>
          <span className="block truncate font-mono text-[10.5px] text-faint">{user.email}</span>
        </span>
      </button>

      {/* search + new chat */}
      <div className="space-y-2.5 px-3 pt-3">
        <SearchChats value={query} onChange={setQuery} />
        <button type="button" onClick={handleNewChat} className="btn btn-accent w-full">
          <Plus className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
          New Chat
        </button>
      </div>

      {/* navigation */}
      <nav className="mt-3 space-y-0.5 px-3" aria-label="Main navigation">
        <NavLink
          to="/documents"
          className={({ isActive }) =>
            `flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13.5px] font-medium transition-colors ${
              isActive ? "bg-raised text-ink ring-1 ring-inset ring-line-strong" : "text-soft hover:bg-raised/70 hover:text-ink"
            }`
          }
        >
          <FolderOpen className="h-4 w-4" aria-hidden="true" />
          My Documents
          <span className="ml-auto rounded bg-inset px-1.5 py-px font-mono text-[10px] text-faint ring-1 ring-inset ring-line">
            {docs.length}
          </span>
        </NavLink>
        <button
          type="button"
          onClick={() => setMode((m) => (m === "starred" ? "all" : "starred"))}
          aria-pressed={mode === "starred"}
          className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13.5px] font-medium transition-colors ${
            mode === "starred" ? "bg-raised text-ink ring-1 ring-inset ring-line-strong" : "text-soft hover:bg-raised/70 hover:text-ink"
          }`}
        >
          <Star className={`h-4 w-4 ${mode === "starred" ? "fill-accent text-accent" : ""}`} aria-hidden="true" />
          Starred Chats
          {starredCount > 0 && (
            <span className="ml-auto rounded bg-inset px-1.5 py-px font-mono text-[10px] text-faint ring-1 ring-inset ring-line">
              {starredCount}
            </span>
          )}
        </button>
      </nav>

      {/* chat history */}
      <div className="mt-4 flex min-h-0 flex-1 flex-col">
        <div className="flex items-center justify-between px-4 pb-1.5">
          <span className="kicker">{mode === "starred" ? "Starred chats" : "Chats"}</span>
          {mode === "starred" && (
            <button type="button" className="font-mono text-[10px] text-accent hover:underline" onClick={() => setMode("all")}>
              show all
            </button>
          )}
        </div>
        <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-3 pb-3">
          {visible.length === 0 && (
            <p className="px-3 py-3 text-xs leading-relaxed text-faint">
              {q
                ? `No chats match “${query.trim()}”.`
                : mode === "starred"
                  ? "Star a chat and it will be pinned here."
                  : "No conversations yet — your chats appear here after the first question."}
            </p>
          )}
          {visible.map((chat) => {
            const active = location.pathname === `/chat/${chat.id}`;
            return (
              <div
                key={chat.id}
                role="button"
                tabIndex={0}
                onClick={() => navigate(`/chat/${chat.id}`)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") navigate(`/chat/${chat.id}`);
                }}
                className={`group flex w-full cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-all ${
                  active
                    ? "border-line-strong bg-raised shadow-[var(--shadow-soft)]"
                    : "border-transparent hover:border-line hover:bg-raised/70"
                }`}
              >
                <MessagesSquare
                  className={`h-3.5 w-3.5 shrink-0 ${active ? "text-accent" : "text-faint"}`}
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1">
                  <span className={`block truncate text-[13px] ${active ? "font-semibold text-ink" : "font-medium text-soft group-hover:text-ink"}`}>
                    {chat.title}
                  </span>
                  <span className="block font-mono text-[9.5px] text-faint">
                    {chat.isStarred ? "★ " : ""}
                    {formatRelativeTime(chat.updatedAt)} · {chat.attachedDocumentIds.length} doc
                    {chat.attachedDocumentIds.length === 1 ? "" : "s"}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
                  <button
                    type="button"
                    className="icon-btn !h-6 !w-6"
                    onClick={(e) => handleStar(e, chat)}
                    aria-label={chat.isStarred ? "Unstar chat" : "Star chat"}
                    title={chat.isStarred ? "Unstar" : "Star"}
                  >
                    <Star className={`h-3.5 w-3.5 ${chat.isStarred ? "fill-accent text-accent" : ""}`} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn !h-6 !w-6"
                    onClick={(e) => openRename(e, chat)}
                    aria-label="Rename chat"
                    title="Rename"
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    className="icon-btn !h-6 !w-6 hover:!bg-danger-soft hover:!text-danger"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeleteTarget(chat);
                    }}
                    aria-label="Delete chat"
                    title="Delete"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* document info */}
      <button
        type="button"
        onClick={() => navigate("/documents")}
        className="mx-3 mb-2 rounded-xl border border-line bg-raised/60 px-3.5 py-3 text-left transition-colors hover:border-line-strong"
      >
        <span className="flex items-center gap-2">
          <FolderOpen className="h-4 w-4 text-accent" aria-hidden="true" />
          <span className="text-[13px] font-semibold text-ink">
            {docs.length} Document{docs.length === 1 ? "" : "s"}
          </span>
          <span className="ml-auto font-mono text-[10px] text-faint">
            {docs.filter((d) => d.status === "ready").length} indexed
          </span>
        </span>
        <span className="mt-2.5 block">
          <StorageProgress used={usage.used} quota={usage.quota} />
        </span>
      </button>

      {/* footer */}
      <div className="border-t border-line px-3 py-2.5">
        <NavLink
          to="/settings"
          className={({ isActive }) =>
            `flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13.5px] font-medium transition-colors ${
              isActive ? "bg-raised text-ink ring-1 ring-inset ring-line-strong" : "text-soft hover:bg-raised/70 hover:text-ink"
            }`
          }
        >
          <Settings className="h-4 w-4" aria-hidden="true" />
          Settings
        </NavLink>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13.5px] font-medium text-soft transition-colors hover:bg-danger-soft hover:text-danger"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* desktop */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 border-r border-line bg-surface/80 backdrop-blur-md lg:block">
        {content}
      </aside>

      {/* mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            className="anim-fade-in absolute inset-0 bg-black/55 backdrop-blur-[2px]"
            onClick={onMobileClose}
          />
          <aside className="anim-drawer-in absolute inset-y-0 left-0 w-72 max-w-[86vw] border-r border-line bg-surface shadow-2xl">
            {content}
          </aside>
        </div>
      )}

      {/* rename dialog */}
      {renameTarget && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center p-4 sm:items-center" role="dialog" aria-modal="true" aria-label="Rename chat">
          <button type="button" aria-label="Close dialog" className="anim-fade-in absolute inset-0 bg-black/55 backdrop-blur-[2px]" onClick={() => setRenameTarget(null)} />
          <div className="panel anim-scale-in relative w-full max-w-sm p-5">
            <h2 className="font-display text-base font-semibold text-ink">Rename chat</h2>
            <label className="label mt-3" htmlFor="rename-input">
              Chat title
            </label>
            <input
              id="rename-input"
              className="input"
              value={renameValue}
              autoFocus
              maxLength={80}
              onChange={(e) => setRenameValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") submitRename();
                if (e.key === "Escape") setRenameTarget(null);
              }}
            />
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className="btn btn-ghost" onClick={() => setRenameTarget(null)}>
                Cancel
              </button>
              <button type="button" className="btn btn-accent" onClick={submitRename} disabled={!renameValue.trim()}>
                <Check className="h-4 w-4" aria-hidden="true" /> Save
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        open={!!deleteTarget}
        title={`Delete “${deleteTarget?.title}”?`}
        message="The conversation and its messages will be permanently removed. Documents attached to it stay in your library."
        confirmLabel="Delete chat"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </>
  );
}
