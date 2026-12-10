"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  Activity,
  AlertOctagon,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Cpu,
  Flame,
  Package,
  Plus,
  Truck,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useResq } from "@/context/ResqContext";
import { Card, PageHeader, StatusBadge } from "@/components/ui/Primitives";

const SEV_COLORS: Record<string, string> = {
  Critical: "#f43f5e",
  High: "#f59e0b",
  Medium: "#38bdf8",
  Low: "#64748b",
};

const FLEET_COLORS: Record<string, string> = {
  Available: "#10b981",
  Assigned: "#6366f1",
  "In Transit": "#06b6d4",
  Maintenance: "#f43f5e",
};

export default function CommandCentrePage() {
  const { state } = useResq();

  const metrics = useMemo(() => {
    const activeIncidents = state.incidents.filter((i) => i.status !== "Resolved");
    const criticalIncidents = activeIncidents.filter((i) => i.severity === "Critical");
    const availableUnits = state.inventory.reduce((sum, item) => sum + item.availableStock, 0);
    const activeVehicles = state.fleet.filter((v) => v.status !== "Maintenance");
    const pendingOrders = state.orders.filter(
      (o) => !["Delivered", "Rejected", "Cancelled"].includes(o.status)
    );
    const completedDeliveries = state.orders.filter((o) => o.status === "Delivered");
    return {
      activeCount: activeIncidents.length,
      criticalCount: criticalIncidents.length,
      availableUnits,
      activeVehiclesCount: activeVehicles.length,
      pendingOrdersCount: pendingOrders.length,
      completedDeliveriesCount: completedDeliveries.length,
    };
  }, [state]);

  const severityChartData = useMemo(() => {
    const counts: Record<string, number> = { Critical: 0, High: 0, Medium: 0, Low: 0 };
    state.incidents
      .filter((i) => i.status !== "Resolved")
      .forEach((i) => {
        counts[i.severity] = (counts[i.severity] ?? 0) + 1;
      });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [state.incidents]);

  const supplyChartData = useMemo(() => {
    const byCategory = new Map<string, { available: number; reserved: number }>();
    state.inventory.forEach((item) => {
      const cur = byCategory.get(item.category) ?? { available: 0, reserved: 0 };
      cur.available += item.availableStock;
      cur.reserved += item.reservedStock;
      byCategory.set(item.category, cur);
    });
    return Array.from(byCategory.entries()).map(([category, vals]) => ({
      category: category.replace(" Supplies", "").replace(" Equipment", ""),
      available: vals.available,
      reserved: vals.reserved,
    }));
  }, [state.inventory]);

  const fleetChartData = useMemo(() => {
    const counts: Record<string, number> = {
      Available: 0,
      Assigned: 0,
      "In Transit": 0,
      Maintenance: 0,
    };
    state.fleet.forEach((v) => {
      counts[v.status] = (counts[v.status] ?? 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [state.fleet]);

  const trendChartData = useMemo(() => {
    const base = [
      { day: "Dec 04", incidents: 3, deliveries: 4 },
      { day: "Dec 05", incidents: 4, deliveries: 6 },
      { day: "Dec 06", incidents: 5, deliveries: 7 },
      { day: "Dec 07", incidents: 7, deliveries: 8 },
      { day: "Dec 08", incidents: 8, deliveries: 9 },
      { day: "Dec 09", incidents: 10, deliveries: 11 },
      {
        day: "Dec 10",
        incidents: metrics.activeCount,
        deliveries: Math.max(1, metrics.completedDeliveriesCount - 35),
      },
    ];
    return base;
  }, [metrics.activeCount, metrics.completedDeliveriesCount]);

  const topIncidents = useMemo(
    () =>
      [...state.incidents]
        .filter((i) => i.status !== "Resolved")
        .sort((a, b) => b.priorityScore - a.priorityScore)
        .slice(0, 5),
    [state.incidents]
  );

  const lowStockItems = useMemo(
    () => state.inventory.filter((i) => i.availableStock < i.minThreshold),
    [state.inventory]
  );

  const kpiCards = [
    {
      label: "Active Emergencies",
      value: metrics.activeCount.toLocaleString(),
      sub: "Live count from incident log",
      icon: AlertOctagon,
      accent: "text-sky-400 bg-sky-500/10 border-sky-500/25",
      href: "/emergencies",
    },
    {
      label: "Critical Incidents",
      value: metrics.criticalCount.toLocaleString(),
      sub: "Highest urgency tier",
      icon: Flame,
      accent: "text-rose-400 bg-rose-500/10 border-rose-500/25",
      href: "/emergencies",
    },
    {
      label: "Available Supply Units",
      value: metrics.availableUnits.toLocaleString(),
      sub: `${lowStockItems.length} SKU(s) below threshold`,
      icon: Package,
      accent: "text-cyan-400 bg-cyan-500/10 border-cyan-500/25",
      href: "/inventory",
    },
    {
      label: "Active Vehicles",
      value: metrics.activeVehiclesCount.toLocaleString(),
      sub: `${state.fleet.filter((v) => v.status === "Available").length} ready for dispatch`,
      icon: Truck,
      accent: "text-emerald-400 bg-emerald-500/10 border-emerald-500/25",
      href: "/fleet",
    },
    {
      label: "Pending Relief Orders",
      value: metrics.pendingOrdersCount.toLocaleString(),
      sub: `${state.orders.filter((o) => o.status === "Awaiting Approval").length} awaiting approval`,
      icon: ClipboardList,
      accent: "text-amber-400 bg-amber-500/10 border-amber-500/25",
      href: "/orders",
    },
    {
      label: "Completed Deliveries",
      value: metrics.completedDeliveriesCount.toLocaleString(),
      sub: "Confirmed regional handoffs",
      icon: CheckCircle2,
      accent: "text-teal-400 bg-teal-500/10 border-teal-500/25",
      href: "/orders",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Command Centre"
        subtitle="Executive disaster response and relief logistics overview — metrics reflect current simulated records."
        badge="Seeded Demo Metrics"
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              href="/swarm"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-500 text-slate-950 font-semibold text-xs hover:brightness-110 transition-all shadow-md shadow-cyan-500/20"
            >
              <Cpu className="w-4 h-4" />
              Activate RESQ AI Swarm
            </Link>
            <Link
              href="/emergencies?new=1"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800/90 border border-slate-700 text-slate-200 text-xs font-medium hover:bg-slate-800"
            >
              <Plus className="w-3.5 h-3.5" />
              Report Emergency
            </Link>
          </div>
        }
      />

      {/* A. KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Link key={kpi.label} href={kpi.href} className="group">
              <Card className="p-4 h-full hover:border-cyan-500/40 transition-colors">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-medium text-slate-400">{kpi.label}</span>
                  <div className={`p-2 rounded-lg border ${kpi.accent}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-3 text-2xl font-bold tracking-tight text-white">
                  {kpi.value}
                </div>
                <div className="mt-1 text-[11px] text-slate-400 flex items-center justify-between">
                  <span className="truncate">{kpi.sub}</span>
                  <ArrowRight className="w-3 h-3 opacity-0 group-hover:opacity-100 text-cyan-400 transition-opacity shrink-0" />
                </div>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Quick Actions Bar */}
      <Card className="p-4 bg-gradient-to-r from-[#0d172c] to-[#0b1930]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
              Quick Operational Actions
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              One intelligent coordination system. Multiple specialised agents. Faster and better-organised relief operations.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/emergencies?new=1"
              className="px-3 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-100"
            >
              + Report Emergency
            </Link>
            <Link
              href="/inventory?new=1"
              className="px-3 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-100"
            >
              + Add Inventory
            </Link>
            <Link
              href="/fleet?new=1"
              className="px-3 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-100"
            >
              + Register Vehicle
            </Link>
            <Link
              href="/orders?new=1"
              className="px-3 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-100"
            >
              + Create Relief Order
            </Link>
            <Link
              href="/swarm"
              className="px-3 py-1.5 rounded-lg bg-blue-600/25 hover:bg-blue-600/35 border border-cyan-500/40 text-xs font-semibold text-cyan-300"
            >
              Run AI Swarm
            </Link>
          </div>
        </div>
      </Card>

      {/* B. Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">Supply Availability by Category</h3>
              <p className="text-xs text-slate-400">Available vs reserved relief units across depots</p>
            </div>
            <Link href="/inventory" className="text-xs text-cyan-400 hover:underline">
              Inventory →
            </Link>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={supplyChartData} margin={{ top: 5, right: 10, left: -15, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="category" tick={{ fill: "#94a3b8", fontSize: 11 }} />
                <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0c1526",
                    borderColor: "#334155",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="available" name="Available" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                <Bar dataKey="reserved" name="Reserved" fill="#6366f1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">Incident & Delivery Trends</h3>
              <p className="text-xs text-slate-400">7-day simulated operational trajectory</p>
            </div>
            <Link href="/analytics" className="text-xs text-cyan-400 hover:underline">
              Analytics →
            </Link>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendChartData} margin={{ top: 5, right: 10, left: -15, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="day" tick={{ fill: "#94a3b8", fontSize: 11 }} />
                <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0c1526",
                    borderColor: "#334155",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="incidents"
                  name="Active Incidents"
                  stroke="#f43f5e"
                  fill="#f43f5e"
                  fillOpacity={0.18}
                />
                <Area
                  type="monotone"
                  dataKey="deliveries"
                  name="Daily Deliveries"
                  stroke="#10b981"
                  fill="#10b981"
                  fillOpacity={0.18}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">Emergency Severity Distribution</h3>
              <p className="text-xs text-slate-400">Active emergencies grouped by severity</p>
            </div>
            <Link href="/emergencies" className="text-xs text-cyan-400 hover:underline">
              Incidents →
            </Link>
          </div>
          <div className="h-56 flex items-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={severityChartData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={82}
                  paddingAngle={3}
                >
                  {severityChartData.map((entry) => (
                    <Cell key={entry.name} fill={SEV_COLORS[entry.name] ?? "#64748b"} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0c1526",
                    borderColor: "#334155",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="space-y-2 pr-4 shrink-0">
              {severityChartData.map((d) => (
                <div key={d.name} className="flex items-center gap-2 text-xs">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: SEV_COLORS[d.name] }}
                  />
                  <span className="text-slate-300 w-16">{d.name}</span>
                  <span className="font-semibold text-white">{d.value}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">Fleet Utilisation</h3>
              <p className="text-xs text-slate-400">Status across {state.fleet.length} registered vehicles</p>
            </div>
            <Link href="/fleet" className="text-xs text-cyan-400 hover:underline">
              Fleet →
            </Link>
          </div>
          <div className="h-56 flex items-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={fleetChartData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={82}
                  paddingAngle={3}
                >
                  {fleetChartData.map((entry) => (
                    <Cell key={entry.name} fill={FLEET_COLORS[entry.name] ?? "#64748b"} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0c1526",
                    borderColor: "#334155",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="space-y-2 pr-4 shrink-0">
              {fleetChartData.map((d) => (
                <div key={d.name} className="flex items-center gap-2 text-xs">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: FLEET_COLORS[d.name] }}
                  />
                  <span className="text-slate-300 w-20">{d.name}</span>
                  <span className="font-semibold text-white">{d.value}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      {/* C. Priority Incidents & Live Operational Feed */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <Card className="p-5 xl:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">Priority Active Incidents</h3>
              <p className="text-xs text-slate-400">Sorted by calculated operational priority score</p>
            </div>
            <Link href="/emergencies" className="text-xs text-cyan-400 hover:underline">
              Manage all →
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="pb-2.5 font-medium">Incident</th>
                  <th className="pb-2.5 font-medium">Location</th>
                  <th className="pb-2.5 font-medium">Severity</th>
                  <th className="pb-2.5 font-medium">Affected</th>
                  <th className="pb-2.5 font-medium">Priority</th>
                  <th className="pb-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {topIncidents.map((inc) => (
                  <tr key={inc.id} className="hover:bg-slate-800/30">
                    <td className="py-2.5 pr-3">
                      <div className="font-medium text-slate-100">{inc.title}</div>
                      <div className="text-[11px] text-slate-500 font-mono">{inc.id}</div>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-300">{inc.location}</td>
                    <td className="py-2.5 pr-3">
                      <StatusBadge value={inc.severity} variant="low-sev" />
                    </td>
                    <td className="py-2.5 pr-3 text-slate-300">
                      {inc.peopleAffected.toLocaleString()}
                    </td>
                    <td className="py-2.5 pr-3 font-mono font-semibold text-cyan-300">
                      {inc.priorityScore}/100
                    </td>
                    <td className="py-2.5">
                      <StatusBadge value={inc.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-cyan-400" />
              <h3 className="text-sm font-semibold text-slate-100">Operational Feed</h3>
            </div>
            <Link href="/audit" className="text-xs text-cyan-400 hover:underline">
              Audit Logs →
            </Link>
          </div>
          <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
            {state.auditLogs.slice(0, 8).map((log) => (
              <div
                key={log.id}
                className="p-3 rounded-lg bg-slate-900/70 border border-slate-800/80"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-cyan-300">{log.category}</span>
                  <span className="text-[10px] text-slate-500">
                    {new Date(log.timestamp).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <p className="text-xs font-medium text-slate-200 mt-1">{log.action}</p>
                <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">{log.details}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
