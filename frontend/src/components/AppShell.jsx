import { useEffect, useState } from "react";
import { Link, Outlet } from "react-router-dom";
import { FileStack, Menu } from "lucide-react";
import Sidebar from "./Sidebar";
import * as authService from "../services/authService";
import * as documentService from "../services/documentService";
import * as chatService from "../services/chatService";

/**
 * Authenticated layout: persistent sidebar on desktop, drawer + top
 * bar on mobile. Pages render inside <main> via <Outlet />.
 */
export default function AppShell() {
  const [navOpen, setNavOpen] = useState(false);

  useEffect(() => {
    const user = authService.getCurrentUser();
    if (user) {
      Promise.all([documentService.refreshDocuments(user.id), chatService.refreshChats(user.id)])
        .catch((error) => console.error("Unable to load workspace data:", error));
    }
  }, []);

  return (
    <div className="flex h-dvh flex-col">
      <Sidebar mobileOpen={navOpen} onMobileClose={() => setNavOpen(false)} />

      <header className="z-40 flex shrink-0 items-center gap-3 border-b border-line bg-surface/85 px-4 py-2.5 backdrop-blur-md lg:hidden">
        <button type="button" className="icon-btn" onClick={() => setNavOpen(true)} aria-label="Open navigation menu">
          <Menu className="h-5 w-5" />
        </button>
        <Link to="/chat" className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent text-accent-ink">
            <FileStack className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="font-display text-[15px] font-bold text-ink">Corpus</span>
        </Link>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto lg:pl-72">
        <Outlet />
      </main>
    </div>
  );
}
