// ============================================
// Admin Layout (Protected)
// ============================================
// Route group for all admin pages at /admin/*
// Features admin sidebar + top bar with profile info.
//
// requireAdmin() runs server-side on every admin page render:
// not signed in  → redirect to /auth/login?redirect=/admin
// signed in, not ADMIN → redirect to /?error=unauthorized
//
// This is the second layer. Middleware blocks unauthenticated requests to
// /admin/*, and every /api/admin/* route independently re-checks isAdmin(),
// so data stays protected even if this layer is ever bypassed.
// ============================================

import Link from "next/link";

import AdminSidebar from "@/components/admin/AdminSidebar";
import { redirect } from "next/navigation";
import { signOut,requireAdmin } from "@/lib/auth";

// Auth state is per-request; never statically render this shell.
export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { profile } = await requireAdmin();

  return (
    <div className="min-h-screen bg-bg">
      {/* Sidebar */}
      <AdminSidebar />

      {/* Main content area — offset by sidebar width on desktop */}
      <div className="lg:pl-60">
        {/* Top bar */}
        <header className="sticky top-0 z-30 bg-surface/90 backdrop-blur-xl border-b border-line px-4 lg:px-6 py-3">
          <div className="flex items-center justify-between">
            {/* Spacer for mobile hamburger */}
            <div className="lg:hidden w-10" />

            {/* Left: quick links to the two pages she actually lives in.
                A global search box used to sit here, but it was a placeholder
                with no state, no handler and no target — it searched nothing.
                Real links beat a search field that silently does nothing. */}
            <div className="hidden flex-1 md:flex items-center gap-2">
              <Link
                href="/admin/orders"
                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-muted transition-colors hover:bg-surface-2 hover:text-paper"
              >
                Orders
              </Link>
              <Link
                href="/admin/products"
                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-muted transition-colors hover:bg-surface-2 hover:text-paper"
              >
                Products
              </Link>
            </div>

            {/* Right side */}
            <div className="flex items-center gap-3">
              {/* A notification bell used to sit here with a permanently-lit
                  unread dot, no click handler and nothing behind it. Removed:
                  a badge that always shows "you have something" trains the
                  owner to ignore it. */}
              <Link
                href="/"
                target="_blank"
                className="hidden rounded-lg px-3 py-1.5 text-xs font-semibold text-muted transition-colors hover:bg-surface-2 hover:text-paper sm:block"
              >
                View store ↗
              </Link>

              <form action={async()=>{
                "use server";
                const result=await signOut();
                if(result.success) redirect("/auth/login");
                throw new Error("Could not sign out. Please retry.");
              }}>
                <button className="text-sm text-volt">Sign out</button>
              </form>
              {/* Profile */}
              <div className="flex items-center gap-2 pl-3 border-l border-line">
                <div className="text-right hidden sm:block">
                  <p className="text-sm font-medium text-paper">
                    {profile.name || "Admin"}
                  </p>
                  <p className="text-[10px] text-faint">{profile.email}</p>
                </div>
                <div className="w-8 h-8 rounded-full bg-volt/20 flex items-center justify-center">
                  <span className="text-sm font-bold text-volt">
                    {(profile.name || profile.email).charAt(0).toUpperCase()}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
