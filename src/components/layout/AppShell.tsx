"use client";

import React, { Component, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertOctagon,
  BarChart3,
  Bell,
  Bot,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  CloudRain,
  Cpu,
  Factory,
  FileClock,
  LayoutDashboard,
  Map as MapIcon,
  Menu,
  Package,
  Search,
  Settings,
  ShieldAlert,
  Sliders,
  Truck,
  UserCircle2,
  X,
} from "lucide-react";
import { useResq } from "@/context/ResqContext";
import { ToastViewport } from "@/components/ui/Primitives";

export const NAV_ITEMS = [
  { label: "Command Centre", href: "/", icon: LayoutDashboard },
  { label: "Emergency Intelligence", href: "/emergencies", icon: AlertOctagon },
  { label: "Weather Intelligence", href: "/weather", icon: CloudRain },
  { label: "Supply Inventory", href: "/inventory", icon: Package },
  { label: "Suppliers", href: "/suppliers", icon: Factory },
  { label: "Fleet Management", href: "/fleet", icon: Truck },
  { label: "Route Intelligence", href: "/routes", icon: MapIcon },
  { label: "Relief Orders", href: "/orders", icon: ClipboardCheck },
  { label: "AI Agent Swarm", href: "/swarm", icon: Cpu },
  { label: "Resource Optimisation", href: "/optimisation", icon: Sliders },
  { label: "RESQ Copilot", href: "/copilot", icon: Bot },
  { label: "Analytics", href: "/analytics", icon: BarChart3 },
  { label: "Audit Logs", href: "/audit", icon: FileClock },
  { label: "Settings", href: "/settings", icon: Settings },
];

class WorkspaceErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 rounded-xl bg-rose-950/30 border border-rose-500/40 text-rose-200">
          <h2 className="text-base font-semibold">Workspace Render Error</h2>
          <p className="text-xs text-rose-300 mt-1">{this.state.message}</p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: "" })}
            className="mt-3 px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium"
          >
            Recover View
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    state,
    loading,
    syncError,
    dataMode,
    tableStatuses,
    clearSyncError,
    refreshFromSupabase,
    toasts,
    dismissToast,
    markNotificationRead,
    markAllNotificationsRead,
  } = useResq();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);

  const unreadCount = useMemo(
    () => state.notifications.filter((n) => !n.read).length,
    [state.notifications]
  );

  const currentNav = NAV_ITEMS.find((item) => item.href === pathname) ?? NAV_ITEMS[0];

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{ label: string; category: string; href: string }> = [];

    for (const nav of NAV_ITEMS) {
      if (nav.label.toLowerCase().includes(q)) {
        results.push({ label: nav.label, category: "Module", href: nav.href });
      }
    }
    for (const inc of state.incidents) {
      if (
        inc.id.toLowerCase().includes(q) ||
        inc.title.toLowerCase().includes(q) ||
        inc.location.toLowerCase().includes(q)
      ) {
        results.push({ label: `${inc.id} — ${inc.title}`, category: "Incident", href: "/emergencies" });
      }
    }
    for (const ord of state.orders) {
      if (ord.id.toLowerCase().includes(q) || ord.destination.toLowerCase().includes(q)) {
        results.push({ label: `${ord.id} (${ord.destination})`, category: "Relief Order", href: "/orders" });
      }
    }
    for (const item of state.inventory) {
      if (item.name.toLowerCase().includes(q) || item.category.toLowerCase().includes(q)) {
        results.push({ label: item.name, category: "Inventory", href: "/inventory" });
      }
    }
    for (const veh of state.fleet) {
      if (veh.callSign.toLowerCase().includes(q) || veh.currentLocation.toLowerCase().includes(q)) {
        results.push({ label: `${veh.callSign} — ${veh.type}`, category: "Fleet", href: "/fleet" });
      }
    }
    return results.slice(0, 8);
  }, [searchQuery, state.fleet, state.incidents, state.inventory, state.orders]);

  return (
    <div className="min-h-screen bg-[#060b14] text-slate-200 flex">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex flex-col border-r border-slate-800/80 bg-[#08101e] transition-all duration-200 shrink-0 ${
          collapsed ? "w-[72px]" : "w-64"
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-slate-800/80">
          <Link href="/" className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-400 flex items-center justify-center shadow-md shadow-cyan-500/20 shrink-0">
              <ShieldAlert className="w-5 h-5 text-slate-950" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="text-sm font-bold tracking-wider text-white">RESQ AI</div>
                <div className="text-[10px] text-cyan-400 truncate">Logistics Swarm EOC</div>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800/70"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-1" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                className={`flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  active
                    ? "bg-gradient-to-r from-blue-600/25 to-cyan-500/15 text-cyan-300 border border-cyan-500/30"
                    : "text-slate-400 hover:text-slate-100 hover:bg-slate-800/50 border border-transparent"
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? "text-cyan-400" : "text-slate-400"}`} />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        {!collapsed && (
          <div className="p-3 border-t border-slate-800/80 text-[11px] text-slate-400 bg-[#070d19]">
            <div className="font-semibold text-slate-300">RESQ AI v1.0 Demo</div>
            <p className="text-[10px] text-slate-500 mt-0.5">
              Intelligent Coordination. Faster Relief. Better Outcomes.
            </p>
          </div>
        )}
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex bg-black/70 backdrop-blur-xs">
          <div className="w-72 bg-[#08101e] border-r border-slate-800 h-full flex flex-col">
            <div className="h-16 px-4 flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-400 flex items-center justify-center">
                  <ShieldAlert className="w-4 h-4 text-slate-950" />
                </div>
                <span className="font-bold text-white tracking-wider text-sm">RESQ AI</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation menu"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileNavOpen(false)}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                      active
                        ? "bg-blue-600/20 text-cyan-300 border border-cyan-500/30"
                        : "text-slate-400 hover:text-white hover:bg-slate-800/50"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
          <div className="flex-1" onClick={() => setMobileNavOpen(false)} />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Persistent Environment Banner */}
        <div className="bg-gradient-to-r from-blue-950/90 via-[#0d1c36] to-cyan-950/80 border-b border-cyan-500/25 px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-2 font-semibold tracking-wider text-cyan-300">
            <span
              className={`inline-block w-2 h-2 rounded-full ${
                dataMode === "supabase" ? "bg-emerald-400" : "bg-cyan-400"
              }`}
            />
            {dataMode === "supabase"
              ? `SUPABASE INTEGRATED (${tableStatuses.filter((t) => t.status === "connected").length}/5 TABLES LIVE${
                  tableStatuses.some((t) => t.status !== "connected") ? " — FALLBACK ACTIVE" : ""
                })`
              : "DEMO ENVIRONMENT — SIMULATED OPERATIONAL DATA"}
          </div>
          <div className="flex items-center gap-3 text-slate-400">
            {loading && <span className="text-cyan-300">Syncing database...</span>}
            <span className="hidden sm:inline">
              Intelligent Coordination. Faster Relief. Better Outcomes.
            </span>
          </div>
        </div>

        {syncError && (
          <div className="bg-rose-950/70 border-b border-rose-500/40 px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-200">
            <div className="flex-1 min-w-0">
              <strong className="text-rose-100">Database Sync Notice:</strong> {syncError}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void refreshFromSupabase()}
                className="px-2.5 py-1 rounded bg-rose-800/70 hover:bg-rose-700 text-white text-[11px] font-medium"
              >
                Retry Sync
              </button>
              <button
                type="button"
                onClick={clearSyncError}
                aria-label="Dismiss error"
                className="p-1 rounded hover:bg-rose-900/60 text-rose-300"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Top Bar */}
        <header className="h-16 border-b border-slate-800/80 bg-[#091222]/90 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg text-slate-300 hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Breadcrumbs */}
            <div className="hidden md:flex items-center gap-2 text-xs text-slate-400">
              <Link href="/" className="hover:text-cyan-300 transition-colors">
                RESQ AI
              </Link>
              <span>/</span>
              <span className="text-slate-100 font-medium">{currentNav.label}</span>
            </div>
          </div>

          {/* Search & Actions */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="relative w-44 sm:w-64 md:w-72">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                placeholder="Search incidents, orders, fleet..."
                aria-label="Global workspace search"
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-900/90 border border-slate-700/80 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
              />
              {searchFocused && searchResults.length > 0 && (
                <div className="absolute left-0 right-0 mt-1.5 rounded-xl bg-[#0c1629] border border-slate-700 shadow-2xl overflow-hidden z-50">
                  {searchResults.map((res, idx) => (
                    <button
                      key={`${res.href}-${idx}`}
                      type="button"
                      onMouseDown={() => {
                        router.push(res.href);
                        setSearchQuery("");
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-slate-800/80 flex items-center justify-between gap-2 border-b border-slate-800/60 last:border-0"
                    >
                      <span className="text-xs text-slate-200 truncate">{res.label}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300 shrink-0">
                        {res.category}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Notification Centre */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setProfileOpen(false);
                }}
                aria-label="Open notifications"
                className="relative p-2 rounded-lg bg-slate-900/80 border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl bg-[#0c1526] border border-slate-700 shadow-2xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-100">
                      Notifications ({unreadCount} unread)
                    </span>
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="text-[11px] text-cyan-400 hover:text-cyan-300"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-800/70">
                    {state.notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          markNotificationRead(n.id);
                          setNotifOpen(false);
                          router.push(n.linkPath);
                        }}
                        className={`w-full text-left px-4 py-3 hover:bg-slate-800/60 transition-colors ${
                          !n.read ? "bg-blue-950/25" : ""
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-slate-100">{n.title}</span>
                          {!n.read && <span className="w-2 h-2 rounded-full bg-cyan-400 shrink-0" />}
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">{n.message}</p>
                        <p className="text-[10px] text-slate-500 mt-1">
                          {new Date(n.timestamp).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((p) => !p);
                  setNotifOpen(false);
                }}
                aria-label="Open operator menu"
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900/80 border border-slate-800 hover:border-slate-700"
              >
                <UserCircle2 className="w-4 h-4 text-cyan-400" />
                <span className="hidden md:inline text-xs font-medium text-slate-200">
                  {state.settings.operatorName}
                </span>
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-xl bg-[#0c1526] border border-slate-700 shadow-2xl z-50 p-3">
                  <div className="pb-2.5 border-b border-slate-800">
                    <div className="text-xs font-semibold text-white">{state.settings.operatorName}</div>
                    <div className="text-[11px] text-cyan-400">{state.settings.operatorRole}</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">{state.settings.organization}</div>
                  </div>
                  <div className="pt-2 space-y-1">
                    <Link
                      href="/audit"
                      onClick={() => setProfileOpen(false)}
                      className="block px-2.5 py-1.5 rounded-lg text-xs text-slate-300 hover:bg-slate-800"
                    >
                      View Demo Audit Logs
                    </Link>
                    <Link
                      href="/settings"
                      onClick={() => setProfileOpen(false)}
                      className="block px-2.5 py-1.5 rounded-lg text-xs text-slate-300 hover:bg-slate-800"
                    >
                      Settings & Reset Demo Data
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Workspace Main */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
          <WorkspaceErrorBoundary>{children}</WorkspaceErrorBoundary>
        </main>
      </div>

      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
