"use client";

import React, { useMemo, useState } from "react";
import { FileClock, Search } from "lucide-react";
import { useResq } from "@/context/ResqContext";
import { Card, EmptyState, PageHeader } from "@/components/ui/Primitives";

export default function AuditLogsPage() {
  const { state } = useResq();
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("All");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.auditLogs.filter((log) => {
      if (catFilter !== "All" && log.category !== catFilter) return false;
      if (
        q &&
        !log.action.toLowerCase().includes(q) &&
        !log.details.toLowerCase().includes(q) &&
        !log.actor.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [catFilter, search, state.auditLogs]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit Logs"
        subtitle="Chronological operational ledger of incidents, inventory changes, approvals, dispatches, and AI swarm runs."
        badge="Local Demo Audit Records"
      />

      <Card className="p-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search action, actor, or details..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100"
            />
          </div>
          <select
            aria-label="Filter audit category"
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200"
          >
            <option value="All">All Categories</option>
            <option value="Incident">Incident</option>
            <option value="Inventory">Inventory</option>
            <option value="Order">Order</option>
            <option value="Fleet">Fleet</option>
            <option value="Supplier">Supplier</option>
            <option value="Swarm">Swarm</option>
            <option value="System">System</option>
          </select>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={FileClock}
          title="No audit events match"
          description="Try clearing filters or perform an operational action."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="divide-y divide-slate-800/70">
            {filtered.map((log) => (
              <div key={log.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs hover:bg-slate-800/30">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/25 text-cyan-300 text-[10px] font-semibold">
                      {log.category}
                    </span>
                    <span className="font-semibold text-slate-100">{log.action}</span>
                  </div>
                  <p className="text-slate-400 mt-1">{log.details}</p>
                </div>
                <div className="text-left sm:text-right shrink-0">
                  <div className="text-slate-300 font-medium">{log.actor}</div>
                  <div className="text-[11px] font-mono text-slate-500">
                    {new Date(log.timestamp).toLocaleString()}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
