"use client";

import React, { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useResq } from "@/context/ResqContext";
import { Card, PageHeader } from "@/components/ui/Primitives";

const PALETTE = ["#06b6d4", "#3b82f6", "#10b981", "#f59e0b", "#f43f5e", "#8b5cf6"];

export default function AnalyticsPage() {
  const { state } = useResq();

  const incidentByCategory = useMemo(() => {
    const map = new Map<string, number>();
    state.incidents.forEach((i) => map.set(i.category, (map.get(i.category) ?? 0) + 1));
    return Array.from(map.entries()).map(([name, count]) => ({ name, count }));
  }, [state.incidents]);

  const severityData = useMemo(() => {
    const map = new Map<string, number>();
    state.incidents.forEach((i) => map.set(i.severity, (map.get(i.severity) ?? 0) + 1));
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [state.incidents]);

  const orderStatusData = useMemo(() => {
    const map = new Map<string, number>();
    state.orders.forEach((o) => map.set(o.status, (map.get(o.status) ?? 0) + 1));
    return Array.from(map.entries()).map(([status, count]) => ({ status, count }));
  }, [state.orders]);

  const supplierContribution = useMemo(() => {
    const map = new Map<string, number>();
    state.orders.forEach((o) => {
      const label = o.supplierName ? o.supplierName.split(" ").slice(0, 2).join(" ") : "Central Hub";
      map.set(label, (map.get(label) ?? 0) + 1);
    });
    return Array.from(map.entries()).map(([supplier, orders]) => ({ supplier, orders }));
  }, [state.orders]);

  const inventoryUtil = useMemo(
    () =>
      state.inventory.map((i) => ({
        name: i.id,
        available: i.availableStock,
        reserved: i.reservedStock,
      })),
    [state.inventory]
  );

  const responseTrends = useMemo(() => {
    const delivered = state.orders.filter((o) => o.status === "Delivered").length;
    return [
      { window: "W1", avgDispatchMin: 58, allocatedUnits: 1120 },
      { window: "W2", avgDispatchMin: 49, allocatedUnits: 1480 },
      { window: "W3", avgDispatchMin: 44, allocatedUnits: 1790 },
      { window: "W4", avgDispatchMin: 39, allocatedUnits: 2150 },
      { window: "Current", avgDispatchMin: 34, allocatedUnits: delivered * 55 },
    ];
  }, [state.orders]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operational Analytics"
        subtitle="Live visualisations computed from current incidents, inventory, fleet, suppliers, and relief orders."
        badge="Dynamic Demo Analytics"
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5">
          <h3 className="text-sm font-semibold text-white mb-1">Incident Distribution by Category</h3>
          <p className="text-xs text-slate-400 mb-4">Total registered emergencies across sectors</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={incidentByCategory} margin={{ left: -15 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" tick={{ fill: "#94a3b8", fontSize: 10 }} />
                <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: "#0c1526", borderColor: "#334155" }} />
                <Bar dataKey="count" fill="#06b6d4" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="text-sm font-semibold text-white mb-1">Relief Order Pipeline</h3>
          <p className="text-xs text-slate-400 mb-4">Order counts by approval and delivery stage</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={orderStatusData} margin={{ left: -15 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="status" tick={{ fill: "#94a3b8", fontSize: 10 }} />
                <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: "#0c1526", borderColor: "#334155" }} />
                <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="text-sm font-semibold text-white mb-1">Inventory Utilisation (SKU Level)</h3>
          <p className="text-xs text-slate-400 mb-4">Available vs reserved stock across SKU IDs</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={inventoryUtil} margin={{ left: -15 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" tick={{ fill: "#94a3b8", fontSize: 10 }} />
                <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: "#0c1526", borderColor: "#334155" }} />
                <Bar dataKey="available" stackId="a" fill="#10b981" />
                <Bar dataKey="reserved" stackId="a" fill="#6366f1" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="text-sm font-semibold text-white mb-1">Supplier Contribution</h3>
          <p className="text-xs text-slate-400 mb-4">Relief orders fulfilled or staged per supplier</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={supplierContribution} margin={{ left: -15 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="supplier" tick={{ fill: "#94a3b8", fontSize: 10 }} />
                <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: "#0c1526", borderColor: "#334155" }} />
                <Bar dataKey="orders" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="text-sm font-semibold text-white mb-1">Severity Breakdown</h3>
          <p className="text-xs text-slate-400 mb-4">All recorded incidents by severity tier</p>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={severityData} dataKey="value" nameKey="name" outerRadius={85} label>
                  {severityData.map((entry, idx) => (
                    <Cell key={entry.name} fill={PALETTE[idx % PALETTE.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: "#0c1526", borderColor: "#334155" }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="text-sm font-semibold text-white mb-1">Response Performance & Allocation Trend</h3>
          <p className="text-xs text-slate-400 mb-4">Illustrative dispatch latency vs cumulative allocation</p>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={responseTrends} margin={{ left: -10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="window" tick={{ fill: "#94a3b8", fontSize: 11 }} />
                <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: "#0c1526", borderColor: "#334155" }} />
                <Line type="monotone" dataKey="avgDispatchMin" name="Avg Dispatch (min)" stroke="#06b6d4" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </div>
  );
}
